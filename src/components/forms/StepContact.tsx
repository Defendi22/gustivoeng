import { useState } from 'react';
import { LIMITS } from '@/lib/briefing/schema';
import { FieldError, StepHeading, TextField, controlCls, describedBy, errorId, fieldId } from './fields';
import Turnstile from './Turnstile';
import type { StepProps } from './types';

interface Props extends StepProps {
  turnstileSiteKey?: string;
  onToken: (t: string) => void;
  turnstileReset: number;
  summary: { label: string; value: string; step: number }[];
  onEdit: (step: number) => void;
  contactEmail: string;
}

export default function StepContact(p: Props) {
  const { fields, errors, set, headingId } = p;
  const [captchaFailed, setCaptchaFailed] = useState(false);

  return (
    <div>
      <StepHeading id={headingId}>Seus dados</StepHeading>
      <p className="mt-2 max-w-[60ch] text-ferramenta-escuro">
        Usamos estes dados só para responder ao briefing. Um engenheiro entra em contato por e-mail.
      </p>

      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <TextField k="nome" label="Nome" autoComplete="name" maxLength={LIMITS.nome} value={fields.nome} onChange={(v) => set('nome', v)} error={errors.nome} />
        <TextField k="empresa" label="Empresa" autoComplete="organization" maxLength={LIMITS.empresa} value={fields.empresa} onChange={(v) => set('empresa', v)} error={errors.empresa} />
        <TextField k="cargo" label="Cargo" autoComplete="organization-title" maxLength={LIMITS.cargo} value={fields.cargo} onChange={(v) => set('cargo', v)} error={errors.cargo} />
        <TextField
          k="email"
          label="E-mail corporativo"
          type="email"
          inputMode="email"
          autoComplete="email"
          maxLength={LIMITS.email}
          value={fields.email}
          onChange={(v) => set('email', v)}
          error={errors.email}
          hint="Use o e-mail da empresa."
        />
        <TextField
          k="telefone"
          label="Telefone"
          optional
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={LIMITS.telefone}
          value={fields.telefone}
          onChange={(v) => set('telefone', v)}
          error={errors.telefone}
          hint="Com DDD. Ex.: +55 11 91234-5678."
        />
      </div>

      <section aria-labelledby="bf-resumo" className="mt-10 border-t border-linha pt-6">
        <h3 id="bf-resumo" className="text-lead font-semibold">
          Resumo do briefing
        </h3>
        <dl className="mt-3 grid gap-x-6 gap-y-2 text-caption sm:grid-cols-[10rem_1fr]">
          {p.summary.map(({ label: k, value: v, step }) => (
            <div key={k} className="contents">
              <dt className="text-ferramenta-escuro">{k}</dt>
              <dd className="flex flex-wrap items-baseline gap-x-3">
                <span className="break-words">{v}</span>
                <button type="button" className="text-caption underline decoration-1 underline-offset-4 hover:text-anodizado" onClick={() => p.onEdit(step)} aria-label={`Alterar ${k.toLowerCase()}`}>
                  Alterar
                </button>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="mt-8">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            id={fieldId('consentimento')}
            checked={fields.consentimento}
            onChange={(e) => set('consentimento', e.target.checked)}
            required
            aria-required
            aria-invalid={errors.consentimento ? true : undefined}
            aria-describedby={describedBy(errors.consentimento && errorId('consentimento'))}
            className={controlCls}
          />
          <span className="max-w-[64ch]">
            Autorizo a Gustivo Engenharia a usar estes dados e arquivos para analisar e responder a este briefing, conforme a{' '}
            <a href="/privacidade" target="_blank" rel="noopener" className="underline">
              política de privacidade (abre em nova aba)
            </a>
            .
          </span>
        </label>
        <FieldError k="consentimento" msg={errors.consentimento} />
      </div>

      {p.turnstileSiteKey && (
        <div className="mt-8">
          <div id={fieldId('turnstile')} tabIndex={-1} aria-describedby={describedBy(errors.turnstile && errorId('turnstile'))} className="scroll-mt-32">
            <span className="mb-2 block text-caption text-ferramenta-escuro">Verificação anti-spam</span>
            <Turnstile
              siteKey={p.turnstileSiteKey}
              onToken={p.onToken}
              resetSignal={p.turnstileReset}
              onLoadError={() => setCaptchaFailed(true)}
            />
          </div>
          {captchaFailed && (
            <p className="mt-2 text-caption">
              A verificação anti-spam não carregou (bloqueador de conteúdo ou rede). Libere challenges.cloudflare.com ou
              envie o briefing para <a href={`mailto:${p.contactEmail}`} className="underline">{p.contactEmail}</a>.
            </p>
          )}
          <FieldError k="turnstile" msg={errors.turnstile} />
        </div>
      )}
    </div>
  );
}
