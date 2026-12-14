/**
 * Briefing técnico em 5 etapas (PLAN.md §4.6). Ilha React principal da página /contato.
 * - Validação compartilhada com o servidor (src/lib/briefing/schema.ts), sem bibliotecas.
 * - Dados sobrevivem a recarregar (sessionStorage), exceto arquivos.
 * - Arquivos vão direto ao armazenamento privado por URL pré-assinada, com progresso.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  MAX_FILES,
  PRAZOS,
  STEPS,
  UNKNOWN_SERVICE,
  checkFile,
  emptyFields,
  firstStepWithError,
  isBriefingId,
  normalizeFields,
  validateFields,
  type BriefingFields,
  type FieldErrors,
  type FieldKey,
} from '@/lib/briefing/schema';
import { btnPrimary, btnSecondary, fieldId } from './fields';
import { putWithProgress, requestUploadUrl, UploadError } from './upload';
import StepSector from './StepSector';
import StepService from './StepService';
import StepProblem from './StepProblem';
import StepFiles from './StepFiles';
import StepContact from './StepContact';
import type { FileItem, SectorOption, ServiceOption } from './types';

interface Props {
  sectors: SectorOption[];
  services: ServiceOption[];
  turnstileSiteKey?: string;
  contactEmail: string;
}

const STORAGE_KEY = 'gustivo:briefing:v1';
const TOTAL = STEPS.length;

interface Saved {
  step: number;
  fields: BriefingFields;
  briefingId: string;
  fileCount: number;
}

function readSaved(): Partial<Saved> | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Partial<Saved>) : null;
  } catch {
    return null;
  }
}

function newBriefingId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return ''; // o servidor gera um no primeiro envio
  }
}

export default function BriefingWizard({ sectors, services, turnstileSiteKey, contactEmail }: Props) {
  const [step, setStep] = useState(0);
  const [fields, setFields] = useState<BriefingFields>(emptyFields);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [files, setFiles] = useState<FileItem[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);
  const [filesLost, setFilesLost] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [restored, setRestored] = useState(false);
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [submitError, setSubmitError] = useState('');
  const [result, setResult] = useState<{ ref: string; devMode: boolean } | null>(null);
  const [token, setToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [website, setWebsite] = useState(''); // honeypot

  const briefingId = useRef('');
  const nextFileId = useRef(1);
  const xhrs = useRef(new Map<number, () => void>());
  const ticketQueue = useRef<Promise<unknown>>(Promise.resolve());
  const focusTarget = useRef<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const errorBoxRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLHeadingElement>(null);

  const opts = useMemo(
    () => ({ sectorIds: sectors.map((s) => s.id), serviceIds: services.map((s) => s.id) }),
    [sectors, services],
  );

  /* ---------- Restauração (sessionStorage) e pré-seleção pela URL ---------- */
  useEffect(() => {
    const saved = readSaved();
    let f = saved?.fields ? { ...emptyFields(), ...normalizeFields(saved.fields) } : emptyFields();
    let s = typeof saved?.step === 'number' ? Math.min(Math.max(0, Math.floor(saved.step)), TOTAL - 1) : 0;
    briefingId.current = saved?.briefingId && isBriefingId(saved.briefingId) ? saved.briefingId : newBriefingId();
    if (saved?.fileCount && saved.fileCount > 0) setFilesLost(true);

    const q = new URLSearchParams(window.location.search);
    const setor = q.get('setor');
    const servico = q.get('servico');
    if (setor && opts.sectorIds.includes(setor) && setor !== f.setor) {
      f = { ...f, setor, servicos: f.servicos.filter((id) => id === UNKNOWN_SERVICE || services.find((x) => x.id === id)?.sectors.includes(setor)) };
    }
    if (servico && opts.serviceIds.includes(servico) && !f.servicos.includes(servico)) {
      const svc = services.find((x) => x.id === servico);
      if (!f.setor || svc?.sectors.includes(f.setor)) f = { ...f, servicos: [...f.servicos, servico] };
    }
    // Etapa salva não pode estar à frente do que já é válido
    for (let i = 0; i < s; i++) {
      if (Object.keys(validateFields(f, opts, [i])).length) {
        s = i;
        break;
      }
    }
    setFields(f);
    setStep(s);
    setRestored(true);
  }, [opts, services]);

  const uploadedCount = files.filter((f) => f.status === 'done' || f.status === 'dev').length;

  useEffect(() => {
    if (!restored || status === 'sent') return;
    try {
      const data: Saved = { step, fields, briefingId: briefingId.current, fileCount: uploadedCount };
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      /* armazenamento indisponível (modo privado): segue sem persistir */
    }
  }, [restored, step, fields, uploadedCount, status]);

  /* ---------- Foco ---------- */
  useEffect(() => {
    const id = focusTarget.current;
    if (!id) return;
    focusTarget.current = null;
    const el = document.getElementById(id);
    if (el) {
      el.focus({ preventScroll: true });
      if (id.startsWith('bf-etapa')) {
        // Troca de etapa: mostra a barra de progresso se o topo do formulário saiu da tela
        const top = rootRef.current?.getBoundingClientRect().top ?? 0;
        if (top < 0 || top > window.innerHeight * 0.6) rootRef.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
      } else {
        el.scrollIntoView({ block: 'center', behavior: 'auto' });
      }
    }
  });

  const headingId = `bf-etapa-${STEPS[step].id}`;

  const goTo = useCallback((i: number) => {
    setStep(i);
    setSubmitError('');
    focusTarget.current = `bf-etapa-${STEPS[i].id}`;
  }, []);

  const showErrors = (errs: FieldErrors) => {
    setErrors(errs);
    const target = firstStepWithError(errs);
    const order: FieldKey[] = [...STEPS[target].fields, 'turnstile'];
    const first = order.find((k) => errs[k]);
    if (target !== step) setStep(target);
    focusTarget.current = first ? fieldId(first) : `bf-etapa-${STEPS[target].id}`;
  };

  /* ---------- Campos ---------- */
  const set = useCallback(<K extends keyof BriefingFields>(key: K, value: BriefingFields[K]) => {
    setFields((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'setor') {
        next.servicos = prev.servicos.filter(
          (id) => id === UNKNOWN_SERVICE || services.find((s) => s.id === id)?.sectors.includes(value as string),
        );
      }
      return next;
    });
    // O erro do campo some assim que a pessoa corrige
    setErrors((prev) => (prev[key as FieldKey] ? { ...prev, [key]: undefined } : prev));
  }, [services]);

  const visibleServices = useMemo(
    () => (fields.setor ? services.filter((s) => s.sectors.includes(fields.setor)) : services),
    [services, fields.setor],
  );

  /* ---------- Arquivos ---------- */
  const patchFile = (id: number, patch: Partial<FileItem>) =>
    setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));

  const startUpload = (item: FileItem) => {
    // Pedidos de URL em fila: garante um único briefingId mesmo com vários arquivos de uma vez
    ticketQueue.current = ticketQueue.current
      .then(async () => {
        if (!xhrs.current.has(item.id)) return; // removido antes de começar
        const ticket = await requestUploadUrl(briefingId.current, item.file);
        briefingId.current = ticket.briefingId;
        if (ticket.devMode) {
          patchFile(item.id, { status: 'dev', progress: 1, key: ticket.key });
          setAnnouncement(`${item.name} registrado.`);
          xhrs.current.delete(item.id);
          return;
        }
        const handle = putWithProgress(ticket.uploadUrl, item.file, ticket.headers, (p) => patchFile(item.id, { progress: p }));
        xhrs.current.set(item.id, handle.abort);
        handle.promise
          .then(() => {
            patchFile(item.id, { status: 'done', progress: 1, key: ticket.key });
            setAnnouncement(`${item.name} enviado.`);
          })
          .catch((err) => {
            if (!xhrs.current.has(item.id)) return;
            const msg = err instanceof UploadError ? err.message : 'O envio falhou. Tente de novo.';
            patchFile(item.id, { status: 'error', error: msg });
            setAnnouncement(`Falha ao enviar ${item.name}.`);
          })
          .finally(() => xhrs.current.delete(item.id));
      })
      .catch((err) => {
        const msg = err instanceof UploadError ? err.message : 'O envio falhou. Tente de novo.';
        patchFile(item.id, { status: 'error', error: msg });
        setAnnouncement(`Falha ao enviar ${item.name}.`);
        xhrs.current.delete(item.id);
      });
  };

  const addFiles = (list: File[]) => {
    const msgs: string[] = [];
    const accepted: FileItem[] = [];
    let room = MAX_FILES - files.length;
    for (const file of list) {
      const problem = checkFile(file.name, file.size);
      if (problem) {
        msgs.push(problem);
        continue;
      }
      if (files.some((f) => f.name === file.name && f.size === file.size)) {
        msgs.push(`“${file.name}” já está na lista.`);
        continue;
      }
      if (room <= 0) {
        msgs.push(`“${file.name}” ficou de fora: o limite é ${MAX_FILES} arquivos por briefing. Para mais, compartilhe um link.`);
        continue;
      }
      room--;
      const item: FileItem = { id: nextFileId.current++, file, name: file.name, size: file.size, status: 'uploading', progress: 0 };
      xhrs.current.set(item.id, () => {});
      accepted.push(item);
    }
    setRejected(msgs);
    setErrors((e) => ({ ...e, arquivos: undefined }));
    setFilesLost(false);
    if (accepted.length) {
      setFiles((prev) => [...prev, ...accepted]);
      accepted.forEach(startUpload);
    }
    if (msgs.length) focusTarget.current = fieldId('arquivos');
  };

  const removeFile = (id: number) => {
    const abort = xhrs.current.get(id);
    xhrs.current.delete(id);
    abort?.();
    const name = files.find((f) => f.id === id)?.name;
    setFiles((prev) => prev.filter((f) => f.id !== id));
    setAnnouncement(name ? `${name} removido.` : '');
    focusTarget.current = fieldId('arquivos');
  };

  const retryFile = (id: number) => {
    const item = files.find((f) => f.id === id);
    if (!item) return;
    const fresh = { ...item, status: 'uploading' as const, progress: 0, error: undefined };
    xhrs.current.set(id, () => {});
    patchFile(id, fresh);
    startUpload(fresh);
  };

  /** Regras da etapa de arquivos que só existem no navegador */
  const fileStepErrors = (): FieldErrors => {
    if (fields.nda) return {};
    const sending = files.filter((f) => f.status === 'uploading').length;
    if (sending) return { arquivos: `Aguarde o fim do envio (${sending} ${sending === 1 ? 'arquivo' : 'arquivos'} em andamento).` };
    const failed = files.find((f) => f.status === 'error');
    if (failed) return { arquivos: `O envio de “${failed.name}” falhou. Envie de novo ou remova o arquivo antes de continuar.` };
    return {};
  };

  /* ---------- Navegação ---------- */
  const next = () => {
    const errs = { ...validateFields(fields, opts, [step]), ...(step === 3 ? fileStepErrors() : {}) };
    if (Object.values(errs).some(Boolean)) {
      showErrors(errs);
      return;
    }
    setErrors({});
    setRejected([]);
    goTo(step + 1);
  };

  const back = () => {
    setErrors({});
    goTo(Math.max(0, step - 1));
  };

  /* ---------- Envio ---------- */
  const submit = async () => {
    const errs: FieldErrors = { ...validateFields(fields, opts), ...fileStepErrors() };
    if (turnstileSiteKey && !token) errs.turnstile = 'Conclua a verificação anti-spam antes de enviar.';
    if (Object.values(errs).some(Boolean)) {
      showErrors(errs);
      return;
    }

    setStatus('sending');
    setSubmitError('');
    const arquivos = fields.nda
      ? []
      : files.filter((f) => f.key && (f.status === 'done' || f.status === 'dev')).map((f) => ({ key: f.key!, name: f.name, size: f.size }));

    try {
      const res = await fetch('/api/briefing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...fields,
          link: fields.nda ? '' : fields.link,
          briefingId: briefingId.current,
          arquivos,
          turnstileToken: token,
          website,
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok: true; ref: string; devMode: boolean }
        | { ok: false; error?: string; errors?: FieldErrors }
        | null;

      if (res.ok && data?.ok) {
        try {
          sessionStorage.removeItem(STORAGE_KEY);
        } catch {
          /* ignore */
        }
        setResult({ ref: data.ref, devMode: data.devMode });
        setStatus('sent');
        return;
      }

      setStatus('idle');
      if (turnstileSiteKey) setTurnstileReset((n) => n + 1);
      if (data && !data.ok && data.errors && Object.values(data.errors).some(Boolean)) {
        showErrors(data.errors);
        return;
      }
      setSubmitError((data && !data.ok && data.error) || `O servidor não conseguiu processar o briefing (erro ${res.status}).`);
    } catch {
      setStatus('idle');
      setSubmitError('Não houve resposta do servidor. Confira a conexão: seus dados continuam nesta página.');
    }
  };

  useEffect(() => {
    if (submitError) errorBoxRef.current?.focus();
  }, [submitError]);

  useEffect(() => {
    if (status === 'sent') {
      successRef.current?.focus({ preventScroll: true });
      rootRef.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
    }
  }, [status]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (status === 'sending') return;
    if (step < TOTAL - 1) next();
    else void submit();
  };

  /* ---------- Resumo (última etapa) ---------- */
  const summary = useMemo(() => {
    const sectorTitle = sectors.find((s) => s.id === fields.setor)?.title ?? '—';
    const serviceTitles = fields.servicos
      .map((id) => (id === UNKNOWN_SERVICE ? 'Ainda não sei' : services.find((s) => s.id === id)?.title))
      .filter(Boolean)
      .join(', ');
    const prazo = PRAZOS.find((p) => p.value === fields.prazo)?.label ?? '—';
    const arquivos = fields.nda
      ? 'NDA antes dos arquivos'
      : [uploadedCount ? `${uploadedCount} ${uploadedCount === 1 ? 'arquivo' : 'arquivos'}` : '', fields.link ? 'link compartilhado' : '']
          .filter(Boolean)
          .join(' e ') || 'Nenhum';
    return [
      { label: 'Setor', value: sectorTitle, step: 0 },
      { label: 'Serviços', value: serviceTitles || '—', step: 1 },
      { label: 'Prazo', value: prazo, step: 2 },
      { label: 'Arquivos', value: arquivos, step: 3 },
    ];
  }, [sectors, services, fields, uploadedCount]);

  /* ---------- Render ---------- */
  const completed = status === 'sent' ? TOTAL : step;

  if (status === 'sent' && result) {
    return (
      <div ref={rootRef} className="scroll-mt-28">
        <Progress completed={TOTAL} step={TOTAL - 1} onJump={() => {}} done />
        <h2 ref={successRef} tabIndex={-1} className="mt-10 max-w-[24ch] text-h3 font-normal wdth-125">
          Briefing enviado. Um engenheiro responde em até 2 dias úteis.
        </h2>
        <p className="mt-6 max-w-[60ch]">
          Código do briefing: <span className="data font-medium">{result.ref}</span>. Para complementar, responda ao e-mail que
          você vai receber da nossa equipe ou escreva para{' '}
          <a href={`mailto:${contactEmail}?subject=${encodeURIComponent(`Briefing ${result.ref}`)}`} className="underline">
            {contactEmail}
          </a>{' '}
          citando o código.
        </p>
        {fields.nda && <p className="mt-3 max-w-[60ch]">Como você pediu, o NDA chega antes de qualquer pedido de arquivo.</p>}
        {result.devMode && (
          <p className="mt-6 max-w-[60ch] border-l-2 border-grafite bg-aluminio-claro px-5 py-4 text-caption">
            Ambiente de desenvolvimento: o briefing foi registrado no console do servidor e nenhum e-mail foi enviado.
          </p>
        )}
        <a href="/projetos" className={`${btnSecondary} mt-8`}>
          Ver projetos
        </a>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="scroll-mt-28">
      <Progress completed={completed} step={step} onJump={(i) => i < step && goTo(i)} />

      <form noValidate onSubmit={onSubmit} aria-labelledby={headingId} className="mt-10">
        {step === 0 && <StepSector fields={fields} errors={errors} set={set} headingId={headingId} sectors={sectors} />}
        {step === 1 && <StepService fields={fields} errors={errors} set={set} headingId={headingId} services={visibleServices} />}
        {step === 2 && <StepProblem fields={fields} errors={errors} set={set} headingId={headingId} />}
        {step === 3 && (
          <StepFiles
            fields={fields}
            errors={errors}
            set={set}
            headingId={headingId}
            files={files}
            rejected={rejected}
            filesLost={filesLost}
            announcement={announcement}
            onAdd={addFiles}
            onRemove={removeFile}
            onRetry={retryFile}
          />
        )}
        {step === 4 && (
          <StepContact
            fields={fields}
            errors={errors}
            set={set}
            headingId={headingId}
            turnstileSiteKey={turnstileSiteKey}
            onToken={(t) => {
              setToken(t);
              if (t) setErrors((e) => ({ ...e, turnstile: undefined }));
            }}
            turnstileReset={turnstileReset}
            summary={summary}
            onEdit={goTo}
            contactEmail={contactEmail}
          />
        )}

        {/* Honeypot: invisível para pessoas e leitores de tela. Robôs preenchem. */}
        <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
          <label htmlFor="bf-website">Site da empresa (deixe em branco)</label>
          <input id="bf-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </div>

        {submitError && (
          <div ref={errorBoxRef} tabIndex={-1} role="alert" className="mt-8 max-w-[64ch] border-l-2 border-[#8a2b17] bg-aluminio-claro px-5 py-4">
            <p className="font-medium text-[#8a2b17]">O briefing não foi enviado.</p>
            <p className="mt-1">{submitError}</p>
            <p className="mt-2">
              Se preferir, envie o briefing por e-mail para{' '}
              <a href={`mailto:${contactEmail}?subject=${encodeURIComponent('Briefing técnico')}`} className="font-medium underline">
                {contactEmail}
              </a>
              .
            </p>
          </div>
        )}

        <div className="mt-10 flex flex-wrap items-center gap-3 border-t border-linha pt-6">
          {step < TOTAL - 1 ? (
            <button type="submit" className={btnPrimary}>
              {step === 3 && !fields.nda && files.length === 0 && !fields.link ? 'Continuar sem arquivos' : 'Continuar'}
            </button>
          ) : (
            <button type="submit" className={btnPrimary} disabled={status === 'sending'} aria-disabled={status === 'sending'}>
              {status === 'sending' ? 'Enviando briefing…' : 'Enviar briefing técnico'}
            </button>
          )}
          {step > 0 && (
            <button type="button" className={btnSecondary} onClick={back} disabled={status === 'sending'}>
              Voltar
            </button>
          )}
          <span className="sr-only" aria-live="polite">
            {status === 'sending' ? 'Enviando briefing.' : ''}
          </span>
        </div>
      </form>
    </div>
  );
}

/** Barra de progresso com marcas de cota em cada etapa. Reflete etapas concluídas. */
function Progress({ completed, step, onJump, done = false }: { completed: number; step: number; onJump: (i: number) => void; done?: boolean }) {
  const label = done ? 'Briefing concluído' : `Etapa ${step + 1} de ${TOTAL}: ${STEPS[step].title}`;
  return (
    <div>
      <p id="bf-progresso" className="data text-caption text-ferramenta-escuro">
        {label}
      </p>
      <div
        role="progressbar"
        aria-labelledby="bf-progresso"
        aria-valuemin={0}
        aria-valuemax={TOTAL}
        aria-valuenow={completed}
        aria-valuetext={`${completed} de ${TOTAL} etapas concluídas`}
        className="relative mt-3 h-[3px] bg-linha"
      >
        <div
          className="absolute inset-y-0 left-0 bg-grafite transition-[width] duration-300 ease-out motion-reduce:transition-none"
          style={{ width: `${(completed / TOTAL) * 100}%` }}
        />
        {STEPS.slice(1).map((s, i) => (
          <span key={s.id} aria-hidden="true" className="absolute -top-[3px] h-[9px] w-px bg-ferramenta" style={{ left: `${((i + 1) / TOTAL) * 100}%` }} />
        ))}
      </div>
      <ol className="mt-2 hidden grid-cols-5 text-caption sm:grid" aria-label="Etapas do briefing">
        {STEPS.map((s, i) => (
          <li key={s.id} className="pr-2">
            {!done && i < step ? (
              <button type="button" onClick={() => onJump(i)} className="text-left underline decoration-1 underline-offset-4 hover:text-anodizado">
                <span className="sr-only">Voltar para a etapa concluída: </span>
                {s.title}
              </button>
            ) : (
              <span aria-current={!done && i === step ? 'step' : undefined} className={!done && i === step ? 'font-medium' : 'text-ferramenta-escuro'}>
                {s.title}
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
