/**
 * Verificação do Cloudflare Turnstile no servidor. SOMENTE servidor.
 * Sem TURNSTILE_SECRET_KEY, a verificação é ignorada (modo de desenvolvimento).
 */
import { env } from './server';

export type TurnstileResult = { ok: true; skipped: boolean } | { ok: false; reason: string };

export async function verifyTurnstile(token: string, ip: string): Promise<TurnstileResult> {
  const secret = env('TURNSTILE_SECRET_KEY');
  if (!secret) return { ok: true, skipped: true };
  if (!token) return { ok: false, reason: 'missing-token' };

  const body = new URLSearchParams({ secret, response: token });
  if (ip && ip !== 'desconhecido') body.set('remoteip', ip);
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(8000),
    });
    const data = (await res.json()) as { success?: boolean; 'error-codes'?: string[] };
    return data.success ? { ok: true, skipped: false } : { ok: false, reason: (data['error-codes'] ?? []).join(',') || 'invalid' };
  } catch {
    return { ok: false, reason: 'network' };
  }
}
