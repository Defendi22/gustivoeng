import { useState, type DragEvent } from 'react';
import { ACCEPT_ATTR, ALLOWED_LABEL, MAX_FILES, MAX_FILE_MB, formatMB } from '@/lib/briefing/schema';
import {
  ERR_TEXT,
  StepHeading,
  TextField,
  btnQuiet,
  controlCls,
  describedBy,
  errorId,
  fieldId,
  hintCls,
  hintId,
  labelCls,
} from './fields';
import type { FileItem, StepProps } from './types';

interface Props extends StepProps {
  files: FileItem[];
  rejected: string[];
  filesLost: boolean;
  announcement: string;
  onAdd: (files: File[]) => void;
  onRemove: (id: number) => void;
  onRetry: (id: number) => void;
}

const statusText = (f: FileItem) => {
  switch (f.status) {
    case 'uploading':
      return `Enviando: ${Math.round(f.progress * 100)}%`;
    case 'done':
      return 'Enviado ao armazenamento privado';
    case 'dev':
      return 'Registrado, mas não armazenado (ambiente de desenvolvimento)';
    case 'error':
      return f.error ?? 'O envio falhou.';
  }
};

export default function StepFiles(p: Props) {
  const { fields, errors, set, headingId, files, rejected } = p;
  const [dragging, setDragging] = useState(false);
  const fileErr = errors.arquivos;
  const hasErr = Boolean(fileErr) || rejected.length > 0;

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length) p.onAdd(Array.from(e.dataTransfer.files));
  };

  return (
    <div>
      <StepHeading id={headingId}>Arquivos do projeto</StepHeading>
      <p className="mt-2 max-w-[60ch] text-ferramenta-escuro">
        Opcional. Modelos e desenhos ajudam o engenheiro a responder com mais precisão. Os arquivos ficam em armazenamento
        privado e são apagados ao fim do projeto ou quando você pedir.
      </p>

      <div className="mt-6">
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            id={fieldId('nda')}
            checked={fields.nda}
            onChange={(e) => set('nda', e.target.checked)}
            aria-describedby={hintId('nda')}
            className={controlCls}
          />
          <span>
            <span className="block font-medium">Preciso de NDA antes de enviar arquivos</span>
            <span id={hintId('nda')} className="block text-caption text-ferramenta-escuro">
              Marque se os arquivos são confidenciais. Você envia o briefing agora e os arquivos depois do NDA assinado.
            </span>
          </span>
        </label>
      </div>

      {fields.nda ? (
        <div role="status" className="mt-6 max-w-[64ch] border-l-2 border-grafite bg-aluminio-claro px-5 py-4">
          <p className="font-medium">Combinado: o NDA vem primeiro.</p>
          <p className="mt-1">
            Um engenheiro da Gustivo envia o NDA para assinatura antes de pedir qualquer arquivo. Esta etapa fica sem
            upload: siga para seus dados.
          </p>
        </div>
      ) : (
        <>
          {p.filesLost && files.length === 0 && (
            <p role="status" className="mt-6 max-w-[64ch] border-l-2 border-grafite bg-aluminio-claro px-5 py-4">
              A página foi recarregada. Os demais dados foram mantidos, mas arquivos não ficam salvos no navegador: anexe
              os arquivos de novo.
            </p>
          )}

          <div className="mt-8">
            <label htmlFor={fieldId('arquivos')} className={labelCls}>
              Anexar arquivos
            </label>
            <span id={hintId('arquivos')} className={hintCls}>
              {ALLOWED_LABEL}. Até {MAX_FILE_MB} MB por arquivo e {MAX_FILES} arquivos. Você pode arrastar os arquivos para
              cá.
            </span>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={`rounded-[2px] border border-dashed px-4 py-6 transition-colors ${
                dragging ? 'border-grafite bg-aluminio-claro' : 'border-ferramenta bg-aluminio-claro/60'
              } ${hasErr ? 'border-2 border-solid border-[#8a2b17]' : ''}`}
            >
              <input
                id={fieldId('arquivos')}
                type="file"
                multiple
                accept={ACCEPT_ATTR}
                onChange={(e) => {
                  const list = e.target.files ? Array.from(e.target.files) : [];
                  e.target.value = '';
                  if (list.length) p.onAdd(list);
                }}
                aria-invalid={hasErr || undefined}
                aria-describedby={describedBy(hintId('arquivos'), hasErr && errorId('arquivos'))}
                className="block w-full scroll-mt-32 text-caption text-ferramenta-escuro file:mr-4 file:min-h-11 file:cursor-pointer file:rounded-[2px] file:border file:border-solid file:border-grafite file:bg-transparent file:px-4 file:py-2.5 file:text-[0.9375rem] file:font-medium file:text-grafite hover:file:bg-grafite/5"
              />
            </div>
            {hasErr && (
              <div id={errorId('arquivos')} className={`mt-2 text-caption font-medium ${ERR_TEXT}`}>
                <span className="sr-only">Erro: </span>
                <ul className="grid gap-1">
                  {fileErr && <li>{fileErr}</li>}
                  {rejected.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {files.length > 0 && (
            <ul className="mt-6 divide-y divide-linha border-y border-linha" aria-label="Arquivos anexados">
              {files.map((f) => (
                <li key={f.id} className="py-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <span className="min-w-0 break-all font-medium">{f.name}</span>
                    <span className="data text-caption text-ferramenta-escuro">{formatMB(f.size)}</span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`Envio de ${f.name}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(f.progress * 100)}
                    className="relative mt-2 h-[2px] bg-linha"
                  >
                    <div
                      className={`absolute inset-y-0 left-0 transition-[width] duration-200 motion-reduce:transition-none ${
                        f.status === 'error' ? 'bg-[#8a2b17]' : 'bg-grafite'
                      }`}
                      style={{ width: `${Math.round(f.progress * 100)}%` }}
                    />
                  </div>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4">
                    <span className={`text-caption ${f.status === 'error' ? `font-medium ${ERR_TEXT}` : 'text-ferramenta-escuro'}`}>
                      {f.status === 'error' && <span className="sr-only">Erro: </span>}
                      {statusText(f)}
                    </span>
                    <span className="flex gap-3">
                      {f.status === 'error' && (
                        <button type="button" className={btnQuiet} onClick={() => p.onRetry(f.id)} aria-label={`Enviar ${f.name} de novo`}>
                          Enviar de novo
                        </button>
                      )}
                      <button type="button" className={btnQuiet} onClick={() => p.onRemove(f.id)} aria-label={`Remover ${f.name}`}>
                        Remover
                      </button>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="sr-only" aria-live="polite">
            {p.announcement}
          </p>

          <div className="mt-8">
            <TextField
              k="link"
              label="Link para os arquivos"
              optional
              type="url"
              inputMode="url"
              autoComplete="url"
              placeholder="https://"
              value={fields.link}
              onChange={(v) => set('link', v)}
              error={errors.link}
              hint="Pasta compartilhada (Drive, OneDrive, WeTransfer). Útil para arquivos acima de 50 MB ou montagens grandes."
            />
          </div>
        </>
      )}
    </div>
  );
}
