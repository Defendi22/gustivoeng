import { UNKNOWN_SERVICE } from '@/lib/briefing/schema';
import { FieldError, StepHeading, controlCls, describedBy, errorId, fieldId, hintId, optionCls } from './fields';
import type { ServiceOption, StepProps } from './types';

export default function StepService({ fields, errors, set, headingId, services }: StepProps & { services: ServiceOption[] }) {
  const err = errors.servicos;
  const options = [
    ...services,
    { id: UNKNOWN_SERVICE, title: 'Ainda não sei', short: 'Descreva o problema e um engenheiro indica o caminho.', sectors: [] },
  ];
  const toggle = (id: string, on: boolean) =>
    set('servicos', on ? [...fields.servicos, id] : fields.servicos.filter((s) => s !== id));

  return (
    <fieldset aria-describedby={describedBy(hintId('servicos'), err && errorId('servicos'))}>
      <legend className="mb-2">
        <StepHeading id={headingId}>Que tipo de serviço você procura?</StepHeading>
      </legend>
      <p id={hintId('servicos')} className="mb-6 max-w-[60ch] text-ferramenta-escuro">
        Marque um ou mais. A lista mostra os serviços que atendemos no setor escolhido.
      </p>
      <ul className="grid gap-2">
        {options.map((s, i) => (
          <li key={s.id}>
            <label className={optionCls}>
              <input
                type="checkbox"
                name="servicos"
                value={s.id}
                id={i === 0 ? fieldId('servicos') : undefined}
                checked={fields.servicos.includes(s.id)}
                onChange={(e) => toggle(s.id, e.target.checked)}
                aria-invalid={err ? true : undefined}
                className={controlCls}
              />
              <span>
                <span className="block font-medium">{s.title}</span>
                <span className="block text-caption text-ferramenta-escuro">{s.short}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <FieldError k="servicos" msg={err} />
    </fieldset>
  );
}
