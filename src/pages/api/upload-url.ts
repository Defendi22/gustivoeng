/**
 * POST /api/upload-url: devolve uma URL PUT pré-assinada (R2, 10 min) para o navegador
 * enviar UM arquivo direto ao bucket privado, sem passar pela função do servidor.
 *
 * Entrada: { briefingId?: string, name: string, size: number }
 * Saída:   { ok: true, briefingId, key, uploadUrl?, headers?, expiresIn?, devMode }
 *          { ok: false, error, errors?: { arquivos } }
 * Sem as variáveis R2_*, responde devMode: true e o navegador pula o envio real.
 */
import type { APIRoute } from 'astro';
import { checkFile, contentTypeFor, isBriefingId } from '@/lib/briefing/schema';
import { HttpError, clientIp, json, rateLimited, readJson } from '@/lib/briefing/server';
import { UPLOAD_URL_TTL, objectKey, presignPut, r2Config } from '@/lib/briefing/r2';
import { site } from '@/lib/site';

export const prerender = false;

export const POST: APIRoute = async (context) => {
  const { request } = context;
  const ip = clientIp(request, () => context.clientAddress);
  if (rateLimited('upload', ip, 40, 10 * 60 * 1000)) {
    return json(429, {
      ok: false,
      error: `Muitos envios em pouco tempo. Aguarde 10 minutos ou compartilhe um link para os arquivos (${site.email}).`,
    });
  }

  let body: Record<string, unknown>;
  try {
    const raw = await readJson(request, 4 * 1024);
    body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  } catch (err) {
    const e = err instanceof HttpError ? err : new HttpError(400, 'Requisição inválida.');
    return json(e.status, { ok: false, error: e.message });
  }

  const name = typeof body.name === 'string' ? body.name.replace(/[\u0000-\u001F\u007F]/g, '').trim() : '';
  const size = typeof body.size === 'number' && Number.isFinite(body.size) ? Math.floor(body.size) : -1;
  if (!name) return json(400, { ok: false, error: 'Nome do arquivo ausente.', errors: { arquivos: 'Nome do arquivo ausente.' } });

  const fileError = checkFile(name, size);
  if (fileError) return json(400, { ok: false, error: fileError, errors: { arquivos: fileError } });

  const given = typeof body.briefingId === 'string' ? body.briefingId : '';
  const briefingId = isBriefingId(given) ? given : crypto.randomUUID();
  const key = objectKey(briefingId, name);
  const contentType = contentTypeFor(name);

  const cfg = r2Config();
  if (!cfg) {
    console.info(`[upload-url] modo de desenvolvimento (R2_* ausente): "${name}" (${size} bytes) registrado como ${key}, sem envio real.`);
    return json(200, { ok: true, devMode: true, briefingId, key });
  }

  try {
    const uploadUrl = await presignPut(cfg, key, contentType, size);
    return json(200, {
      ok: true,
      devMode: false,
      briefingId,
      key,
      uploadUrl,
      method: 'PUT',
      headers: { 'Content-Type': contentType },
      expiresIn: UPLOAD_URL_TTL,
    });
  } catch (err) {
    console.error('[upload-url] falha ao assinar URL', err);
    return json(500, {
      ok: false,
      error: `Não conseguimos preparar o envio agora. Compartilhe um link para os arquivos ou escreva para ${site.email}.`,
    });
  }
};

export const ALL: APIRoute = () => json(405, { ok: false, error: 'Use POST.' });
