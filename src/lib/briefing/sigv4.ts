/**
 * AWS Signature Version 4, assinatura por query string (URL pré-assinada).
 * Implementação própria com Web Crypto (sem SDK), usada para o Cloudflare R2 (API S3).
 * Referência: "Authenticating Requests: Using Query Parameters (AWS Signature Version 4)".
 * Somente servidor: recebe a chave secreta.
 *
 * Sem imports e sem sintaxe exclusiva de TypeScript que não seja apagável,
 * para poder ser testado direto com `node` (type stripping).
 */

const encoder = new TextEncoder();

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hmac(key: ArrayBuffer | Uint8Array, data: string): Promise<ArrayBuffer> {
  const k = await crypto.subtle.importKey('raw', key as BufferSource, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, encoder.encode(data));
}

async function sha256Hex(data: string): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', encoder.encode(data)));
}

/** Codificação URI do SigV4 (RFC 3986: só A-Z a-z 0-9 - _ . ~ ficam literais). */
export function uriEncode(value: string, encodeSlash = true): string {
  const out = encodeURIComponent(value).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return encodeSlash ? out : out.replace(/%2F/g, '/');
}

/** 20130524T000000Z */
export function amzDate(date: Date): string {
  return date.toISOString().replace(/[:-]|\.\d{3}/g, '');
}

export interface PresignInput {
  method: 'GET' | 'PUT' | 'HEAD' | 'DELETE';
  host: string;
  /** Caminho sem codificação, começando com "/" (ex.: "/bucket/briefings/id/arquivo.step") */
  path: string;
  region: string;
  service: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** Validade em segundos (1 a 604800) */
  expiresIn: number;
  date?: Date;
  /** Cabeçalhos extras que entram na assinatura (host é incluído automaticamente) */
  headers?: Record<string, string>;
  /** Parâmetros extras da query (entram na assinatura) */
  query?: Record<string, string>;
  /** Protocolo da URL final; padrão https */
  protocol?: 'https' | 'http';
}

export async function presignUrl(input: PresignInput): Promise<string> {
  const date = input.date ?? new Date();
  const stamp = amzDate(date);
  const day = stamp.slice(0, 8);
  const scope = `${day}/${input.region}/${input.service}/aws4_request`;
  const expires = Math.max(1, Math.min(604800, Math.floor(input.expiresIn)));

  const headers: Record<string, string> = { host: input.host };
  for (const [k, v] of Object.entries(input.headers ?? {})) headers[k.toLowerCase()] = String(v);
  const headerNames = Object.keys(headers).sort();
  const signedHeaders = headerNames.join(';');
  const canonicalHeaders = headerNames.map((k) => `${k}:${headers[k].trim().replace(/\s+/g, ' ')}\n`).join('');

  const params: [string, string][] = [
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', `${input.accessKeyId}/${scope}`],
    ['X-Amz-Date', stamp],
    ['X-Amz-Expires', String(expires)],
    ['X-Amz-SignedHeaders', signedHeaders],
    ...Object.entries(input.query ?? {}),
  ];
  const canonicalQuery = params
    .map(([k, v]) => [uriEncode(k), uriEncode(v)] as const)
    .sort(([ak, av], [bk, bv]) => (ak < bk ? -1 : ak > bk ? 1 : av < bv ? -1 : av > bv ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');

  const canonicalUri = input.path
    .split('/')
    .map((seg) => uriEncode(seg))
    .join('/');

  const canonicalRequest = [
    input.method,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = ['AWS4-HMAC-SHA256', stamp, scope, await sha256Hex(canonicalRequest)].join('\n');

  const kDate = await hmac(encoder.encode(`AWS4${input.secretAccessKey}`), day);
  const kRegion = await hmac(kDate, input.region);
  const kService = await hmac(kRegion, input.service);
  const kSigning = await hmac(kService, 'aws4_request');
  const signature = toHex(await hmac(kSigning, stringToSign));

  return `${input.protocol ?? 'https'}://${input.host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}
