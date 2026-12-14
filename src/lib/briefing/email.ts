/**
 * E-mail interno do briefing via API REST do Resend (fetch, sem SDK). SOMENTE servidor.
 * Todo conteúdo do usuário é escapado antes de entrar no HTML.
 */
import { env } from './server';
import { PRAZOS, formatMB, type BriefingFields } from './schema';

export interface EmailFile {
  name: string;
  size: number;
  key: string;
  /** Link GET pré-assinado (expira); ausente em modo de desenvolvimento */
  url?: string;
  /** Resultado da conferência no bucket */
  status: 'confirmado' | 'nao-encontrado' | 'nao-armazenado';
}

export interface EmailInput {
  ref: string;
  fields: BriefingFields;
  sectorTitle: string;
  serviceTitles: string[];
  files: EmailFile[];
  receivedAt: Date;
  linkTtlDays: number;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const prazoLabel = (v: string) => PRAZOS.find((p) => p.value === v)?.label ?? v;

export function emailConfig() {
  const apiKey = env('RESEND_API_KEY');
  const to = env('BRIEFING_TO_EMAIL');
  const from = env('BRIEFING_FROM_EMAIL');
  if (!apiKey || !to || !from) return null;
  return { apiKey, to: to.split(',').map((s) => s.trim()).filter(Boolean), from };
}

export function buildEmail(input: EmailInput): { subject: string; html: string; text: string } {
  const f = input.fields;
  const when = input.receivedAt.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  const subject = `Briefing técnico ${input.ref}: ${input.sectorTitle} · ${f.empresa}`.slice(0, 200);

  const rows: [string, string][] = [
    ['Referência', input.ref],
    ['Recebido em', `${when} (horário de Brasília)`],
    ['Setor', input.sectorTitle],
    ['Serviços', input.serviceTitles.join(', ')],
    ['Prazo', prazoLabel(f.prazo)],
    ['NDA antes dos arquivos', f.nda ? 'Sim: enviar NDA antes de receber arquivos' : 'Não'],
    ['Link para arquivos', f.link || '—'],
    ['Nome', f.nome],
    ['Empresa', f.empresa],
    ['Cargo', f.cargo],
    ['E-mail', f.email],
    ['Telefone', f.telefone || '—'],
    ['Consentimento LGPD', f.consentimento ? 'Sim (política de privacidade aceita no envio)' : 'Não'],
  ];

  const fileLine = (file: EmailFile) => {
    const status =
      file.status === 'confirmado'
        ? `${formatMB(file.size)}, conferido no bucket`
        : file.status === 'nao-encontrado'
          ? 'NÃO encontrado no bucket: o envio pode ter falhado, peça o arquivo ao cliente'
          : `${formatMB(file.size)}, não armazenado: modo de desenvolvimento`;
    return { status, url: file.url };
  };

  const td = 'padding:6px 12px 6px 0;vertical-align:top;border-bottom:1px solid #d5d8db;';
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;padding:24px;background:#f2f3f4;color:#1c2126;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5">
<h1 style="font-size:20px;font-weight:600;margin:0 0 16px">Novo briefing técnico ${escapeHtml(input.ref)}</h1>
<table role="presentation" style="border-collapse:collapse;width:100%;max-width:680px">
${rows.map(([k, v]) => `<tr><th align="left" style="${td}font-weight:600;width:200px">${escapeHtml(k)}</th><td style="${td}">${escapeHtml(v)}</td></tr>`).join('\n')}
</table>
<h2 style="font-size:17px;font-weight:600;margin:24px 0 8px">Descrição do problema</h2>
<div style="max-width:680px;white-space:pre-wrap;background:#ffffff;border:1px solid #d5d8db;padding:12px">${escapeHtml(f.descricao)}</div>
<h2 style="font-size:17px;font-weight:600;margin:24px 0 8px">Arquivos (${input.files.length})</h2>
${
  input.files.length === 0
    ? `<p style="margin:0">${f.nda ? 'Nenhum: o cliente pediu NDA antes de enviar arquivos.' : 'Nenhum arquivo anexado.'}</p>`
    : `<ul style="padding-left:20px;margin:0">${input.files
        .map((file) => {
          const l = fileLine(file);
          const name = escapeHtml(file.name);
          return `<li style="margin-bottom:8px">${l.url ? `<a href="${escapeHtml(l.url)}">${name}</a>` : name} (${escapeHtml(l.status)})<br><span style="color:#59616a;font-size:13px">Chave privada: ${escapeHtml(file.key)}</span></li>`;
        })
        .join('')}</ul>
<p style="color:#59616a;font-size:13px">Os links de download expiram em ${input.linkTtlDays} dias. Depois disso, gere um novo link a partir da chave privada no painel do R2. Apague os arquivos ao fim do projeto ou a pedido do cliente (política de privacidade).</p>`
}
<p style="color:#59616a;font-size:13px;margin-top:24px">Responder a este e-mail envia a resposta para ${escapeHtml(f.email)}. Prazo de resposta prometido: 2 dias úteis.</p>
</body></html>`;

  const text = [
    `Novo briefing técnico ${input.ref}`,
    '',
    ...rows.map(([k, v]) => `${k}: ${v}`),
    '',
    'Descrição do problema:',
    f.descricao,
    '',
    `Arquivos (${input.files.length}):`,
    ...(input.files.length === 0
      ? [f.nda ? 'Nenhum: o cliente pediu NDA antes de enviar arquivos.' : 'Nenhum arquivo anexado.']
      : input.files.map((file) => {
          const l = fileLine(file);
          return `- ${file.name} (${l.status})\n  Chave: ${file.key}${l.url ? `\n  Link (expira em ${input.linkTtlDays} dias): ${l.url}` : ''}`;
        })),
  ].join('\n');

  return { subject, html, text };
}

export async function sendEmail(
  cfg: NonNullable<ReturnType<typeof emailConfig>>,
  mail: { subject: string; html: string; text: string; replyTo: string },
): Promise<{ ok: true; id?: string } | { ok: false; status: number; detail: string }> {
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: cfg.from,
        to: cfg.to,
        reply_to: mail.replyTo,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return { ok: false, status: res.status, detail: (await res.text()).slice(0, 500) };
    const data = (await res.json().catch(() => ({}))) as { id?: string };
    return { ok: true, id: data.id };
  } catch (err) {
    return { ok: false, status: 0, detail: err instanceof Error ? err.message : 'erro de rede' };
  }
}

