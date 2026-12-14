/**
 * Cloudflare R2 (API compatível com S3): URLs pré-assinadas para PUT (envio direto do
 * navegador), GET (link de download que expira, no e-mail) e HEAD (conferência do envio).
 * SOMENTE servidor. Bucket privado: nada aqui torna objetos públicos.
 */
import { presignUrl } from './sigv4';
import { env } from './server';
import { sanitizeFilename } from './schema';

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
}

/** Configuração do R2, ou null quando faltam variáveis (modo de desenvolvimento). */
export function r2Config(): R2Config | null {
  const accountId = env('R2_ACCOUNT_ID');
  const accessKeyId = env('R2_ACCESS_KEY_ID');
  const secretAccessKey = env('R2_SECRET_ACCESS_KEY');
  const bucket = env('R2_BUCKET');
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) return null;
  return { accountId, accessKeyId, secretAccessKey, bucket };
}

export const UPLOAD_URL_TTL = 10 * 60; // 10 min
export const DOWNLOAD_URL_TTL = 7 * 24 * 60 * 60; // 7 dias (máximo do SigV4)

/** briefings/{briefingId}/{8 hex aleatórios}-{nome-sanitizado} */
export function objectKey(briefingId: string, fileName: string): string {
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('');
  return `briefings/${briefingId}/${rand}-${sanitizeFilename(fileName)}`;
}

export function keyBelongsTo(key: string, briefingId: string): boolean {
  const prefix = `briefings/${briefingId}/`;
  return key.startsWith(prefix) && /^[0-9a-f]{8}-[A-Za-z0-9._-]{1,120}$/.test(key.slice(prefix.length));
}

function base(cfg: R2Config, key: string) {
  return {
    host: `${cfg.accountId}.r2.cloudflarestorage.com`,
    path: `/${cfg.bucket}/${key}`,
    region: 'auto',
    service: 's3',
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
  };
}

/**
 * PUT pré-assinado. Content-Type e Content-Length entram na assinatura: o navegador
 * precisa enviar exatamente esse tipo e esse tamanho, senão o R2 recusa (403).
 */
export function presignPut(cfg: R2Config, key: string, contentType: string, contentLength: number): Promise<string> {
  return presignUrl({
    ...base(cfg, key),
    method: 'PUT',
    expiresIn: UPLOAD_URL_TTL,
    headers: { 'content-type': contentType, 'content-length': String(contentLength) },
  });
}

/** GET pré-assinado para o e-mail interno, com nome original no download. */
export function presignGet(cfg: R2Config, key: string, downloadName: string): Promise<string> {
  const safe = sanitizeFilename(downloadName);
  return presignUrl({
    ...base(cfg, key),
    method: 'GET',
    expiresIn: DOWNLOAD_URL_TTL,
    query: { 'response-content-disposition': `attachment; filename="${safe}"` },
  });
}

/** Confere se o objeto existe e devolve o tamanho real. null = não encontrado ou erro. */
export async function headObject(cfg: R2Config, key: string): Promise<{ size: number } | null> {
  try {
    const url = await presignUrl({ ...base(cfg, key), method: 'HEAD', expiresIn: 60 });
    const res = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    return { size: Number(res.headers.get('content-length') ?? '0') };
  } catch {
    return null;
  }
}
