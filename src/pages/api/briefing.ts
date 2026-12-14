/**
 * POST /api/briefing: recebe o briefing técnico (PLAN.md §4.6), valida com o mesmo esquema
 * do formulário, verifica Turnstile e honeypot e envia o e-mail interno pelo Resend.
 *
 * Saída: { ok: true, ref, devMode } | { ok: false, error, errors?: { campo: mensagem } }
 * Sem RESEND_API_KEY/BRIEFING_TO_EMAIL/BRIEFING_FROM_EMAIL, registra no console e responde
 * sucesso com devMode: true (nunca quebra por falta de variável).
 */
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import {
  MAX_FILES,
  checkFile,
  isBriefingId,
  normalizePayload,
  validateFields,
  type FieldErrors,
  UNKNOWN_SERVICE,
} from '@/lib/briefing/schema';
import { HttpError, clientIp, json, rateLimited, readJson } from '@/lib/briefing/server';
import { DOWNLOAD_URL_TTL, headObject, keyBelongsTo, presignGet, r2Config } from '@/lib/briefing/r2';
import { verifyTurnstile } from '@/lib/briefing/turnstile';
import { buildEmail, emailConfig, sendEmail, type EmailFile } from '@/lib/briefing/email';
import { site } from '@/lib/site';

export const prerender = false;

const fallback = `Se o problema continuar, escreva para ${site.email} com a descrição e os arquivos.`;

export const POST: APIRoute = async (context) => {
  const { request } = context;
  const ip = clientIp(request, () => context.clientAddress);

  if (rateLimited('briefing', ip, 10, 10 * 60 * 1000)) {
    return json(429, { ok: false, error: `Muitos envios em pouco tempo. Aguarde 10 minutos e tente de novo. ${fallback}` });
  }

  let raw: unknown;
  try {
    raw = await readJson(request, 64 * 1024);
  } catch (err) {
    const e = err instanceof HttpError ? err : new HttpError(400, 'Requisição inválida.');
    return json(e.status, { ok: false, error: `${e.message} ${fallback}` });
  }

  const payload = normalizePayload(raw);

  // Honeypot: campo invisível para pessoas. Preenchido = robô (ou preenchimento automático indevido).
  if (payload.website.trim() !== '') {
    console.warn(`[briefing] honeypot preenchido, envio recusado (ip ${ip}).`);
    return json(400, { ok: false, error: `Não foi possível aceitar o envio. ${fallback}` });
  }

  const [sectors, services] = await Promise.all([getCollection('sectors'), getCollection('services')]);
  const errors: FieldErrors = validateFields(
    payload,
    { sectorIds: sectors.map((s) => s.id), serviceIds: services.map((s) => s.id) },
  );

  // Arquivos: mesmas regras do navegador, mais posse da chave pelo briefing.
  const files = payload.nda ? [] : payload.arquivos;
  if (files.length > 0) {
    if (!isBriefingId(payload.briefingId)) {
      errors.arquivos = 'A identificação do envio expirou. Volte à etapa de arquivos e anexe de novo.';
    } else if (files.length > MAX_FILES) {
      errors.arquivos = `Envie no máximo ${MAX_FILES} arquivos por briefing. Para mais, compartilhe um link.`;
    } else {
      for (const f of files) {
        const problem = checkFile(f.name, f.size) ?? (keyBelongsTo(f.key, payload.briefingId) ? null : `“${f.name}” não pertence a este envio. Anexe de novo.`);
        if (problem) {
          errors.arquivos = problem;
          break;
        }
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    return json(422, { ok: false, error: 'Alguns campos precisam de correção.', errors });
  }

  const captcha = await verifyTurnstile(payload.turnstileToken, ip);
  if (!captcha.ok) {
    const msg =
      captcha.reason === 'missing-token'
        ? 'Conclua a verificação anti-spam antes de enviar.'
        : 'A verificação anti-spam expirou ou falhou. Faça a verificação de novo e envie.';
    return json(422, { ok: false, error: msg, errors: { turnstile: msg } });
  }

  const briefingId = isBriefingId(payload.briefingId) ? payload.briefingId : crypto.randomUUID();
  const ref = briefingId.slice(0, 8).toUpperCase();
  const sectorTitle = sectors.find((s) => s.id === payload.setor)?.data.title ?? payload.setor;
  const serviceTitles = payload.servicos.map((id) =>
    id === UNKNOWN_SERVICE ? 'Ainda não sei: quer orientação' : (services.find((s) => s.id === id)?.data.title ?? id),
  );

  // Links de download privados que expiram (7 dias) e conferência do envio no bucket.
  const r2 = r2Config();
  const emailFiles: EmailFile[] = await Promise.all(
    files.map(async (f): Promise<EmailFile> => {
      if (!r2) return { ...f, status: 'nao-armazenado' };
      const head = await headObject(r2, f.key);
      if (!head) return { ...f, status: 'nao-encontrado' };
      return { ...f, size: head.size || f.size, status: 'confirmado', url: await presignGet(r2, f.key, f.name) };
    }),
  );

  const mail = buildEmail({
    ref,
    fields: payload,
    sectorTitle,
    serviceTitles,
    files: emailFiles,
    receivedAt: new Date(),
    linkTtlDays: Math.round(DOWNLOAD_URL_TTL / 86400),
  });

  const cfg = emailConfig();
  if (!cfg) {
    // Em produção, sem e-mail configurado o briefing seria perdido: falha explícita em vez de falso sucesso.
    // Para testar o build localmente sem chaves, defina BRIEFING_DEV_MODE=1.
    const allowDev = import.meta.env.DEV || process.env.BRIEFING_DEV_MODE === '1';
    if (!allowDev) {
      console.error('[briefing] RESEND_API_KEY/BRIEFING_TO_EMAIL/BRIEFING_FROM_EMAIL ausentes em produção: briefing recusado.');
      return json(503, {
        ok: false,
        error: `O envio pelo formulário está indisponível no momento. ${fallback}`,
      });
    }
    console.info(
      `[briefing] modo de desenvolvimento (RESEND_API_KEY/BRIEFING_TO_EMAIL/BRIEFING_FROM_EMAIL ausentes): nenhum e-mail enviado.\n` +
        `Assunto: ${mail.subject}\n${mail.text}`,
    );
    return json(200, { ok: true, ref, devMode: true });
  }

  const sent = await sendEmail(cfg, { ...mail, replyTo: payload.email });
  if (!sent.ok) {
    console.error(`[briefing] falha no Resend (${sent.status}): ${sent.detail}`);
    return json(502, {
      ok: false,
      error: `Não conseguimos entregar o briefing agora (falha no serviço de e-mail). Seus dados continuam no formulário: tente de novo em alguns minutos. ${fallback}`,
    });
  }

  console.info(`[briefing] ${ref} entregue (Resend ${sent.id ?? 's/ id'}).`);
  return json(200, { ok: true, ref, devMode: false });
};

export const ALL: APIRoute = () => json(405, { ok: false, error: 'Use POST.' });
