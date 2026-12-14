/**
 * Envio de arquivos do briefing: pede a URL pré-assinada ao servidor e envia o arquivo
 * direto ao armazenamento privado (R2) com progresso via XMLHttpRequest.
 */

export type UploadTicket =
  | { devMode: true; briefingId: string; key: string }
  | { devMode: false; briefingId: string; key: string; uploadUrl: string; headers: Record<string, string> };

export class UploadError extends Error {}

export async function requestUploadUrl(briefingId: string, file: File): Promise<UploadTicket> {
  let res: Response;
  try {
    res = await fetch('/api/upload-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ briefingId, name: file.name, size: file.size }),
    });
  } catch {
    throw new UploadError('Sem conexão com o servidor. Confira a internet e tente de novo.');
  }
  const data = (await res.json().catch(() => null)) as
    | ({ ok: true } & UploadTicket)
    | { ok: false; error?: string }
    | null;
  if (!res.ok || !data || !data.ok) {
    throw new UploadError((data && !data.ok && data.error) || `O servidor recusou o envio (${res.status}). Tente de novo ou compartilhe um link.`);
  }
  return data;
}

export interface PutHandle {
  promise: Promise<void>;
  abort: () => void;
}

/** PUT direto ao bucket, com progresso de 0 a 1. */
export function putWithProgress(
  url: string,
  file: File,
  headers: Record<string, string>,
  onProgress: (fraction: number) => void,
): PutHandle {
  const xhr = new XMLHttpRequest();
  const promise = new Promise<void>((resolve, reject) => {
    xhr.open('PUT', url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(1);
        resolve();
      } else if (xhr.status === 403) {
        reject(new UploadError('O link de envio expirou ou foi recusado pelo armazenamento. Tente de novo.'));
      } else {
        reject(new UploadError(`O armazenamento recusou o arquivo (${xhr.status}). Tente de novo ou compartilhe um link.`));
      }
    };
    xhr.onerror = () => reject(new UploadError('A conexão caiu durante o envio. Tente de novo ou compartilhe um link.'));
    xhr.onabort = () => reject(new UploadError('Envio cancelado.'));
    xhr.send(file);
  });
  return { promise, abort: () => xhr.abort() };
}
