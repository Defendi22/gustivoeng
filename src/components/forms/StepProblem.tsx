import { LIMITS, PRAZOS } from '@/lib/briefing/schema';
import {
  FieldError,
  StepHeading,
  describedBy,
  errorId,
  fieldId,
  hintCls,
  hintId,
  inputCls,
  labelCls,
  optionCls,
  controlCls,
} from './fields';
import type { StepProps } from './types';

export default function StepProblem({ fields, errors, set, headingId }: StepProps) {
  const n = fields.descricao.length;
  const over = n > LIMITS.descricaoMax;
  return (
    <div>
      <StepHeading id={headingId}>Qual é o problema de engenharia?</StepHeading>

      <div className="mt-6">
        <label htmlFor={fieldId('descricao')} className={labelCls}>
          Descrição do problema
        </label>
        <span id={hintId('descricao')} className={`${hintCls} max-w-[64ch]`}>
          Inclua a função da peça, o material, as cargas e condições de uso, normas aplicáveis e o que precisa mudar
          (massa, rigidez, custo, vida em fadiga). Não inclua dados sob sigilo antes do NDA.
        </span>
        <textarea
          id={fieldId('descricao')}
          name="descricao"
          rows={8}
          value={fields.descricao}
          onChange={(e) => set('descricao', e.target.value)}
          required
          aria-required
          aria-invalid={errors.descricao ? true : undefined}
          aria-describedby={describedBy(hintId('descricao'), 'bf-descricao-contagem', errors.descricao && errorId('descricao'))}
          className={`${inputCls} min-h-48 resize-y`}
        />
        <p id="bf-descricao-contagem" className={`data mt-1.5 text-caption ${over ? 'font-medium text-grafite' : 'text-ferramenta-escuro'}`}>
          {n.toLocaleString('pt-BR')} de {LIMITS.descricaoMax.toLocaleString('pt-BR')} caracteres
          {n > 0 && n < LIMITS.descricaoMin && ` (mínimo ${LIMITS.descricaoMin})`}
        </p>
        <FieldError k="descricao" msg={errors.descricao} />
      </div>

      <fieldset className="mt-8" aria-describedby={describedBy(errors.prazo && errorId('prazo'))}>
        <legend className={labelCls}>Prazo esperado</legend>
        <ul className="flex flex-wrap gap-2">
          {PRAZOS.map((p, i) => (
            <li key={p.value}>
              <label className={`${optionCls} py-2.5`}>
                <input
                  type="radio"
                  name="prazo"
                  value={p.value}
                  id={i === 0 ? fieldId('prazo') : undefined}
                  checked={fields.prazo === p.value}
                  onChange={() => set('prazo', p.value)}
                  aria-invalid={errors.prazo ? true : undefined}
                  className={`${controlCls} !mt-[0.2rem]`}
                />
                <span>{p.label}</span>
              </label>
            </li>
          ))}
        </ul>
        <FieldError k="prazo" msg={errors.prazo} />
      </fieldset>
    </div>
  );
}
