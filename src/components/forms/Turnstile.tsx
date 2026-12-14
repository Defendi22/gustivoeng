/**
 * Cloudflare Turnstile (anti-spam). Só é montado quando PUBLIC_TURNSTILE_SITE_KEY existe;
 * o script da Cloudflare só carrega nesse caso, e somente na última etapa.
 */
import { useEffect, useRef } from 'react';

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loading: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      s.remove();
      reject(new Error('turnstile'));
    };
    document.head.appendChild(s);
  });
  return loading;
}

interface Props {
  siteKey: string;
  onToken: (token: string) => void;
  /** Incrementar força um novo desafio (ex.: após falha no envio) */
  resetSignal: number;
  onLoadError: () => void;
}

export default function Turnstile({ siteKey, onToken, resetSignal, onLoadError }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const cb = useRef({ onToken, onLoadError });
  cb.current = { onToken, onLoadError };

  useEffect(() => {
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !box.current || !window.turnstile) return;
        widget.current = window.turnstile.render(box.current, {
          sitekey: siteKey,
          language: 'pt-br',
          theme: 'light',
          callback: (t: string) => cb.current.onToken(t),
          'expired-callback': () => cb.current.onToken(''),
          'error-callback': () => cb.current.onToken(''),
        });
      })
      .catch(() => !cancelled && cb.current.onLoadError());
    return () => {
      cancelled = true;
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, [siteKey]);

  useEffect(() => {
    if (resetSignal > 0 && widget.current && window.turnstile) {
      window.turnstile.reset(widget.current);
      cb.current.onToken('');
    }
  }, [resetSignal]);

  return <div ref={box} className="min-h-[65px]" />;
}
