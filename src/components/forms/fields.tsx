/**
 * Peças de formulário do briefing (PLAN.md §2: campos em alumínio polido, raio 2px, borda 1px).
 * Erros nunca dependem só da cor: ícone + texto, borda mais grossa e aria-invalid.
 */
import type { ReactNode } from 'react';
import type { FieldKey } from '@/lib/briefing/schema';

/** Vermelho-óxido para erros (contraste 7.7:1 sobre alumínio polido). Sempre com ícone e texto. */
export const ERR_TEXT = 'text-[#8a2b17]';

export const fieldId = (k: FieldKey) => `bf-${k}`;
export const errorId = (k: FieldKey) => `bf-${k}-erro`;
export const hintId = (k: FieldKey) => `bf-${k}-dica`;

/** Junta ids para aria-describedby, ignorando os vazios */
export const describedBy = (...ids: (string | false | null | undefined | 0)[]) => ids.filter(Boolean).join(' ') || undefined;

export const inputCls =
  'block w-full scroll-mt-32 rounded-[2px] border border-ferramenta bg-aluminio-claro px-3.5 py-3 text-body text-grafite ' +
  'placeholder:text-ferramenta-escuro hover:border-grafite aria-[invalid=true]:border-2 aria-[invalid=true]:border-[#8a2b17] aria-[invalid=true]:px-[13px] aria-[invalid=true]:py-[11px]';

export const labelCls = 'mb-2 block font-medium';
export const hintCls = 'mb-2 block text-caption text-ferramenta-escuro';

export const optionCls =
  'flex cursor-pointer items-start gap-3 rounded-[2px] border border-ferramenta/70 bg-aluminio-claro px-4 py-3.5 transition-colors ' +
  'hover:border-grafite has-checked:border-grafite has-checked:shadow-[inset_0_0_0_1px_var(--color-grafite)]';

export const controlCls = 'mt-[0.3rem] size-[1.05rem] shrink-0 scroll-mt-32 accent-grafite';

const btnBase =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-[2px] px-5 py-3 text-[0.9375rem] font-medium leading-none transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60';
export const btnPrimary = `${btnBase} bg-grafite text-aluminio-claro hover:bg-anodizado`;
export const btnSecondary = `${btnBase} border border-grafite text-grafite hover:bg-grafite/5`;
export const btnQuiet =
  'inline-flex min-h-11 items-center rounded-[2px] px-1 text-caption font-medium underline decoration-1 underline-offset-4 hover:text-anodizado';

export function FieldError({ k, msg }: { k: FieldKey; msg?: string }) {
  if (!msg) return null;
  return (
    <p id={errorId(k)} className={`mt-2 flex items-start gap-2 text-caption font-medium ${ERR_TEXT}`}>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="mt-[0.1rem] shrink-0">
        <path d="M8 1.5 15 14H1z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        <path d="M8 6v4M8 11.5v1.2" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      <span>
        <span className="sr-only">Erro: </span>
        {msg}
      </span>
    </p>
  );
}

interface TextFieldProps {
  k: FieldKey;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  hint?: ReactNode;
  type?: 'text' | 'email' | 'tel' | 'url';
  autoComplete?: string;
  inputMode?: 'text' | 'email' | 'tel' | 'url';
  optional?: boolean;
  maxLength?: number;
  placeholder?: string;
}

export function TextField(p: TextFieldProps) {
  return (
    <div>
      <label htmlFor={fieldId(p.k)} className={labelCls}>
        {p.label}
        {p.optional && <span className="font-normal text-ferramenta-escuro"> (opcional)</span>}
      </label>
      {p.hint && (
        <span id={hintId(p.k)} className={hintCls}>
          {p.hint}
        </span>
      )}
      <input
        id={fieldId(p.k)}
        name={p.k}
        type={p.type ?? 'text'}
        value={p.value}
        onChange={(e) => p.onChange(e.target.value)}
        autoComplete={p.autoComplete}
        inputMode={p.inputMode}
        maxLength={p.maxLength}
        placeholder={p.placeholder}
        required={!p.optional}
        aria-required={!p.optional || undefined}
        aria-invalid={p.error ? true : undefined}
        aria-describedby={describedBy(Boolean(p.hint) && hintId(p.k), Boolean(p.error) && errorId(p.k))}
        className={inputCls}
      />
      <FieldError k={p.k} msg={p.error} />
    </div>
  );
}

/** Título da etapa, dentro da legenda do fieldset. Recebe o foco ao trocar de etapa. */
export function StepHeading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} tabIndex={-1} className="scroll-mt-32 text-h4 font-normal wdth-125 outline-offset-4">
      {children}
    </h2>
  );
}
