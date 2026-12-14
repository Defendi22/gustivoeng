/**
 * Utilitários de servidor do briefing: variáveis de ambiente, respostas JSON,
 * leitura de corpo com limite e limitação de taxa simples. SOMENTE servidor.
 */

/**
 * Lê uma variável de ambiente. `process.env` vem primeiro (valor em tempo de execução no
 * adaptador Node); `import.meta.env` cobre o `.env` local durante `astro dev`.
 */
const NAMES = [
  'RESEND_API_KEY',
  'BRIEFING_TO_EMAIL',
  'BRIEFING_FROM_EMAIL',
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET',
  'TURNSTILE_SECRET_KEY',
] as const;

export type EnvName = (typeof NAMES)[number];

const metaEnv = import.meta.env as unknown as Record<string, string | undefined>;

export function env(name: EnvName): string | undefined {
  const runtime = typeof process !== 'undefined' && process.env ? process.env[name] : undefined;
  const value = runtime ?? metaEnv[name];
  return value && value.trim() ? value.trim() : undefined;
}

export function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Lê JSON com limite de tamanho. Lança HttpError com mensagem para o usuário. */
export async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  const type = request.headers.get('content-type') ?? '';
  if (!type.toLowerCase().includes('application/json')) {
    throw new HttpError(415, 'Formato não suportado. Envie o briefing pelo formulário da página de contato.');
  }
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > maxBytes) throw new HttpError(413, 'Os dados enviados passam do limite. Resuma a descrição e tente de novo.');
  const text = await request.text();
  if (new TextEncoder().encode(text).length > maxBytes) {
    throw new HttpError(413, 'Os dados enviados passam do limite. Resuma a descrição e tente de novo.');
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, 'Não foi possível ler os dados enviados. Recarregue a página e tente de novo.');
  }
}

/**
 * Limitação de taxa em memória por IP (janela fixa). Melhor esforço: em ambiente serverless
 * cada instância tem a sua contagem. Para produção com várias instâncias, usar o WAF/Rate Limiting
 * da plataforma de hospedagem.
 */
const buckets = new Map<string, { count: number; reset: number }>();

export function rateLimited(bucket: string, ip: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
  }
  const key = `${bucket}:${ip}`;
  const entry = buckets.get(key);
  if (!entry || entry.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return false;
  }
  entry.count += 1;
  return entry.count > limit;
}

export function clientIp(request: Request, clientAddress: () => string): string {
  const fwd = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0];
  if (fwd?.trim()) return fwd.trim();
  try {
    return clientAddress() || 'desconhecido';
  } catch {
    return 'desconhecido';
  }
}
