/**
 * Slider antes/depois (PLAN.md §4.3): peça original × peça otimizada, sobrepostas e reveladas
 * por um divisor arrastável. À esquerda do divisor, a original; à direita, a otimizada.
 *
 * As leituras de massa e rigidez interpolam linearmente entre os dois estados conforme a fração
 * da vista ocupada pela peça otimizada. Nas extremidades (divisor encostado em uma das bordas)
 * elas mostram os valores medidos de cada peça.
 *
 * Acessibilidade: o divisor é role="slider", operável por setas, Page Up/Down, Home e End,
 * e anuncia o estado em aria-valuetext.
 */
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { formatChange, formatQuantityRow, withUnit, type UnitSystem } from '@/lib/units';
import { getUnitSystem, onUnitSystemChange } from './unitPreference';
import { BRACKET_VIEWBOX, CENTER_LINES, HIDDEN_LINES, OPTIMIZED_SOLID, ORIGINAL_SOLID } from './bracket';

type Part = { label: string; massKg: number; stiffnessNmm: number };

type Props = {
  original: Part;
  optimized: Part;
};

const clamp = (v: number) => Math.min(100, Math.max(0, v));

function fmt(value: number, endpoints: [number, number], unit: string, quantity: 'mass' | 'stiffness', system: UnitSystem) {
  const row = formatQuantityRow([value], unit, quantity, system, { precisionFrom: endpoints });
  return withUnit(row.texts[0] ?? '', row.unit);
}

function Drawing({ solid, hatchId, tone }: { solid: string; hatchId: string; tone: 'original' | 'optimized' }) {
  return (
    <svg viewBox={BRACKET_VIEWBOX} className="block h-auto w-full" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <pattern id={hatchId} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform={tone === 'original' ? 'rotate(45)' : 'rotate(-45)'}>
          <line x1="0" y1="0" x2="0" y2="7" stroke="currentColor" strokeWidth="1" opacity={tone === 'original' ? 0.35 : 0.5} />
        </pattern>
      </defs>
      <path d={solid} fill={`url(#${hatchId})`} fillRule="evenodd" stroke="currentColor" strokeWidth={1.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      <path d={HIDDEN_LINES} stroke="currentColor" strokeWidth={1} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" opacity={0.6} />
      <path d={CENTER_LINES} stroke="currentColor" strokeWidth={1} strokeDasharray="16 3 2 3" vectorEffect="non-scaling-stroke" opacity={0.5} />
    </svg>
  );
}

export default function CompareSlider({ original, optimized }: Props) {
  const [pos, setPos] = useState(50);
  const [system, setSystem] = useState<UnitSystem>('si');
  const [dragging, setDragging] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  useEffect(() => {
    setSystem(getUnitSystem());
    return onUnitSystemChange(setSystem);
  }, []);

  // Fração da vista ocupada pela peça otimizada (0 = só original, 1 = só otimizada)
  const t = (100 - pos) / 100;
  const mass = original.massKg + (optimized.massKg - original.massKg) * t;
  const stiffness = original.stiffnessNmm + (optimized.stiffnessNmm - original.stiffnessNmm) * t;
  const massEnds: [number, number] = [original.massKg, optimized.massKg];
  const stiffEnds: [number, number] = [original.stiffnessNmm, optimized.stiffnessNmm];

  const massText = fmt(mass, massEnds, 'kg', 'mass', system);
  const stiffText = fmt(stiffness, stiffEnds, 'N/mm', 'stiffness', system);
  const massChange = formatChange(original.massKg, mass) ?? '0%';
  const stiffChange = formatChange(original.stiffnessNmm, stiffness) ?? '0%';

  const optimizedShare = Math.round(t * 100);
  const state =
    pos >= 99 ? original.label : pos <= 1 ? optimized.label : `Transição: ${optimizedShare}% da vista na peça otimizada`;

  const valueText = `${state}. Massa ${massText}, ${massChange} em relação à original. Rigidez ${stiffText}, ${stiffChange}.`;

  const fromClientX = useCallback((clientX: number) => {
    const box = stageRef.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    setPos(clamp(((clientX - box.left) / box.width) * 100));
  }, []);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    fromClientX(e.clientX);
    handleRef.current?.focus({ preventScroll: true });
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging) fromClientX(e.clientX);
  };
  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    setDragging(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 1;
    const next: Record<string, number> = {
      ArrowLeft: pos - step,
      ArrowDown: pos - step,
      ArrowRight: pos + step,
      ArrowUp: pos + step,
      PageDown: pos - 10,
      PageUp: pos + 10,
      Home: 0,
      End: 100,
    };
    if (e.key in next) {
      e.preventDefault();
      setPos(clamp(Math.round(next[e.key])));
    }
  };

  const atOriginal = pos >= 99;
  const atOptimized = pos <= 1;

  return (
    <div className="grid gap-x-8 gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
      <div>
        <div
          ref={stageRef}
          data-measure
          className={`relative touch-pan-y select-none border border-linha bg-aluminio-claro ${dragging ? 'cursor-grabbing' : 'cursor-ew-resize'}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          {/* Camada de baixo: otimizada (inteira) */}
          <div className="p-4 text-anodizado sm:p-8">
            <Drawing solid={OPTIMIZED_SOLID} hatchId={`h-opt-${uid}`} tone="optimized" />
          </div>
          {/* Camada de cima: original, recortada à esquerda do divisor */}
          <div
            className="absolute inset-0 bg-aluminio-claro p-4 text-ferramenta-escuro sm:p-8"
            style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
            aria-hidden="true"
          >
            <Drawing solid={ORIGINAL_SOLID} hatchId={`h-orig-${uid}`} tone="original" />
          </div>

          <span className="data pointer-events-none absolute left-3 top-2.5 text-caption text-ferramenta-escuro" aria-hidden="true">
            Original
          </span>
          <span className="data pointer-events-none absolute right-3 top-2.5 text-caption text-anodizado" aria-hidden="true">
            Otimizada
          </span>

          <div className="pointer-events-none absolute inset-y-0" style={{ left: `${pos}%` }}>
            <div className="absolute inset-y-0 -left-px w-px bg-grafite" />
            <div
              ref={handleRef}
              role="slider"
              tabIndex={0}
              aria-label="Divisor entre a peça original e a otimizada"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(pos)}
              aria-valuetext={valueText}
              aria-orientation="horizontal"
              onKeyDown={onKeyDown}
              className="pointer-events-auto absolute top-1/2 left-0 flex h-11 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-[3px] rounded-[2px] border border-grafite bg-aluminio-claro"
            >
              <span className="h-4 w-px bg-grafite" />
              <span className="h-4 w-px bg-grafite" />
            </div>
          </div>
        </div>
        <p className="mt-3 text-caption text-ferramenta-escuro">
          Arraste o divisor ou use as setas do teclado. À esquerda, a peça original; à direita, a otimizada. Desenho esquemático, mesma escala.
        </p>
      </div>

      <div className="self-start">
      <dl className="border-t border-grafite">
        <div className="border-b border-linha py-4">
          <dt className="text-caption text-ferramenta-escuro">Vista</dt>
          <dd className="mt-1 font-semibold">{state}</dd>
        </div>
        <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 border-b border-linha py-4">
          <dt className="col-span-2 text-caption text-ferramenta-escuro">Massa</dt>
          <dd className="data text-h4 leading-tight">{massText}</dd>
          <dd className="data text-ferramenta-escuro">{massChange}</dd>
        </div>
        <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 border-b border-linha py-4">
          <dt className="col-span-2 text-caption text-ferramenta-escuro">Rigidez na direção principal</dt>
          <dd className="data text-h4 leading-tight">{stiffText}</dd>
          <dd className="data text-ferramenta-escuro">{stiffChange}</dd>
        </div>
      </dl>
        <div className="py-4 text-caption text-ferramenta-escuro">
          <p>
            {atOriginal || atOptimized
              ? 'Valores de projeto da peça selecionada.'
              : 'Valores intermediários interpolados entre as duas peças, para leitura da diferença. Só as extremidades correspondem a peças reais.'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPos(100)}
              aria-pressed={atOriginal}
              className="min-h-11 rounded-[2px] border border-grafite px-4 text-[0.9375rem] text-grafite transition-colors hover:bg-grafite/5 aria-pressed:bg-grafite aria-pressed:text-aluminio-claro"
            >
              Ver original
            </button>
            <button
              type="button"
              onClick={() => setPos(0)}
              aria-pressed={atOptimized}
              className="min-h-11 rounded-[2px] border border-grafite px-4 text-[0.9375rem] text-grafite transition-colors hover:bg-grafite/5 aria-pressed:bg-grafite aria-pressed:text-aluminio-claro"
            >
              Ver otimizada
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
