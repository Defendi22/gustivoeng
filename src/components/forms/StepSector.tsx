import { FieldError, StepHeading, controlCls, describedBy, errorId, fieldId, hintId, optionCls } from './fields';
import type { SectorOption, StepProps } from './types';

export default function StepSector({ fields, errors, set, headingId, sectors }: StepProps & { sectors: SectorOption[] }) {
  const err = errors.setor;
  return (
    <fieldset aria-describedby={describedBy(hintId('setor'), err && errorId('setor'))}>
      <legend className="mb-2">
        <StepHeading id={headingId}>Em qual setor está o projeto?</StepHeading>
      </legend>
      <p id={hintId('setor')} className="mb-6 max-w-[60ch] text-ferramenta-escuro">
        Assim o briefing chega ao engenheiro que conhece as normas e o ciclo de validação do seu setor.
      </p>
      <ul className="grid gap-2">
        {sectors.map((s, i) => (
          <li key={s.id}>
            <label className={optionCls}>
              <input
                type="radio"
                name="setor"
                value={s.id}
                id={i === 0 ? fieldId('setor') : undefined}
                checked={fields.setor === s.id}
                onChange={() => set('setor', s.id)}
                aria-invalid={err ? true : undefined}
                className={controlCls}
              />
              <span>
                <span className="block font-medium">{s.title}</span>
                <span className="block text-caption text-ferramenta-escuro">{s.areas}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <FieldError k="setor" msg={err} />
    </fieldset>
  );
}
