/**
 * Ilha do hero: plano de corte interativo (PLAN.md §4.2).
 *
 * Carregamento em três degraus, para não competir com o LCP (o H1, que é HTML estático):
 *  1. `client:visible` hidrata esta ilha (só React; nada de three.js aqui);
 *  2. requestIdleCallback (ou setTimeout) agenda o import dinâmico de SectionPlaneScene → chunk com three.js;
 *  3. até a primeira imagem 3D ficar pronta, fica visível o pôster SVG gerado no servidor (mesma peça, mesmo campo).
 * Sem WebGL 2 ou com prefers-reduced-motion: o pôster fica como imagem estática (com troca de setor).
 */
import {
  Component,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { legendTicks, mm, mpa, readout, valueText } from './format.ts';
import type { Sector } from './parts/types.ts';
import type { SceneProps, ViewerLayout } from './SectionPlaneScene.tsx';

export interface HeroPart {
  sector: Sector;
  sectorLabel: string;
  name: string;
  material: string;
  loadCase: string;
  envelopeMm: number;
  lengthMm: number;
  defaultX: number;
  peakMpa: number;
  peakLocation: string;
  /** σ máx (MPa) por milímetro, calculado no servidor com a função de campo em TypeScript. */
  table: number[];
  /** Escala do campo (bruto → MPa), a mesma da tabela. */
  scale: number;
  poster: { cotaLeftPct: number; cotaRightPct: number; x0: number; sigma: number };
}

interface Props {
  parts: HeroPart[];
  initialSector: Sector;
  /** Pôsteres SVG (slots nomeados do Astro, HTML estático). */
  automotiva?: ReactNode;
  aeroespacial?: ReactNode;
}

type Mode = 'poster' | 'loading' | 'live' | 'static';

const REVENIDO_CSS = 'linear-gradient(90deg, #C9A65A 0%, #9A6B3F 33.333%, #5B4A8C 66.667%, #3E6FA8 100%)';
const READY_EVENT = 'gustivo:hero-ready';

const loadScene = () => import('./SectionPlaneScene.tsx');

class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function hasWebGL2(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

/** Linha de cota (mesma marcação de ui/Dimension.astro), posicionada sobre os extremos reais da peça. */
function CotaLine({ label, left, right }: { label: string; left: number; right: number }) {
  return (
    <div className="relative h-6">
      <div
        className="absolute inset-y-0 flex items-center text-ferramenta transition-[left,width] duration-300 motion-reduce:transition-none"
        style={{ left: `${left}%`, width: `${Math.max(8, right - left)}%` }}
        role="img"
        aria-label={`Cota: ${label}`}
      >
        <span className="h-3 w-px bg-current opacity-60" />
        <span className="h-px flex-1 bg-current opacity-40" />
        <span className="data px-2 text-caption leading-none">{label}</span>
        <span className="h-px flex-1 bg-current opacity-40" />
        <span className="h-3 w-px bg-current opacity-60" />
      </div>
    </div>
  );
}

function Legend({ peak }: { peak: number }) {
  const ticks = legendTicks(peak);
  return (
    <div className="w-36 shrink-0 sm:w-44" aria-hidden="true">
      <p className="data text-caption leading-tight text-ferramenta-escuro">σ de von Mises, MPa</p>
      <div className="mt-1.5 h-2" style={{ background: REVENIDO_CSS }} />
      <div className="data relative mt-1 h-4 text-[0.75rem] leading-none text-ferramenta-escuro">
        {ticks.map((t, i) => (
          <span
            key={t}
            className="absolute top-0"
            style={{
              left: `${(t / peak) * 100}%`,
              transform: i === 0 ? 'none' : i === ticks.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)',
            }}
          >
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function HeroViewer({ parts, initialSector, automotiva, aeroespacial }: Props) {
  const bySector = useMemo(() => Object.fromEntries(parts.map((p) => [p.sector, p])) as Record<Sector, HeroPart>, [parts]);
  const [mode, setMode] = useState<Mode>('poster');
  const [sector, setSector] = useState<Sector>(initialSector);
  const [cuts, setCuts] = useState<Record<Sector, number>>(
    () => Object.fromEntries(parts.map((p) => [p.sector, p.defaultX])) as Record<Sector, number>,
  );
  const [layout, setLayout] = useState<ViewerLayout | null>(null);
  const [safe, setSafe] = useState({ top: 96, right: 16, bottom: 76, left: 16 });
  const [lowPower, setLowPower] = useState(false);
  const [announce, setAnnounce] = useState('');
  const [Scene, setScene] = useState<ComponentType<SceneProps> | null>(null);

  const boxRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const ids = useId();
  const descId = `${ids}-desc`;
  const labelId = `${ids}-label`;

  const part = bySector[sector];
  const x = cuts[sector];
  const sigma = part.table[x] ?? 0;
  const live = mode === 'live';
  const sceneLayout = layout && layout.sector === sector ? layout : null;

  const fail = useCallback(() => {
    setMode('static');
    window.dispatchEvent(new Event(READY_EVENT));
  }, []);

  // Decide o modo e agenda o chunk 3D para depois do LCP.
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !hasWebGL2()) {
      fail();
      return;
    }
    setLowPower(window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768);
    let cancelled = false;
    const start = () => {
      loadScene()
        .then((m) => {
          if (cancelled) return;
          setScene(() => m.default);
          setMode('loading');
        })
        .catch(() => !cancelled && fail());
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const id = w.requestIdleCallback ? w.requestIdleCallback(start, { timeout: 1200 }) : window.setTimeout(start, 150);
    return () => {
      cancelled = true;
      if (w.cancelIdleCallback) w.cancelIdleCallback(id);
      else window.clearTimeout(id);
    };
  }, [fail]);

  // Mede as faixas de sobreposição para enquadrar a peça na área livre.
  useEffect(() => {
    if (!Scene) return;
    const ro = new ResizeObserver(() => {
      const top = (topRef.current?.offsetHeight ?? 80) + 12;
      const bottom = (bottomRef.current?.offsetHeight ?? 64) + 8;
      setSafe((s) => (s.top === top && s.bottom === bottom ? s : { top, right: 16, bottom, left: 16 }));
    });
    if (topRef.current) ro.observe(topRef.current);
    if (bottomRef.current) ro.observe(bottomRef.current);
    return () => ro.disconnect();
  }, [Scene]);

  const onReady = useCallback(() => {
    setMode('live');
    window.dispatchEvent(new Event(READY_EVENT));
  }, []);

  const setX = useCallback(
    (next: number) => {
      const clamped = Math.round(Math.min(part.lengthMm, Math.max(0, next)));
      setCuts((c) => (c[sector] === clamped ? c : { ...c, [sector]: clamped }));
    },
    [part.lengthMm, sector],
  );

  const xFromClient = (clientX: number): number | null => {
    const box = boxRef.current;
    if (!box || !sceneLayout) return null;
    const px = clientX - box.getBoundingClientRect().left;
    const a = sceneLayout.axisPx;
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < a.length; i++) {
      const d = Math.abs(a[i]! - px);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!live || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const v = xFromClient(e.clientX);
    if (v === null) return;
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    thumbRef.current?.focus({ preventScroll: true });
    setX(v);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    const v = xFromClient(e.clientX);
    if (v !== null) setX(v);
  };
  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    dragging.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 1;
    let next: number | null = null;
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowUp':
        next = x + step;
        break;
      case 'ArrowLeft':
      case 'ArrowDown':
        next = x - step;
        break;
      case 'PageUp':
        next = x + 10;
        break;
      case 'PageDown':
        next = x - 10;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = part.lengthMm;
        break;
    }
    if (next !== null) {
      e.preventDefault();
      setX(next);
    }
  };

  const chooseSector = (s: Sector) => {
    if (s === sector) return;
    setSector(s);
    const p = bySector[s];
    setAnnounce(`Peça exibida: ${p.name.toLowerCase()}, ${p.material}, ${mm(p.envelopeMm)} de maior dimensão.`);
  };

  // Cota sob o visualizador: extremos x = 0 e x = L da peça (projetados no 3D, ou medidos no pôster).
  const cota = sceneLayout && live
    ? {
        left: (sceneLayout.axisPx[0]! / sceneLayout.width) * 100,
        right: (sceneLayout.axisPx[sceneLayout.axisPx.length - 1]! / sceneLayout.width) * 100,
      }
    : { left: part.poster.cotaLeftPct, right: part.poster.cotaRightPct };

  const scales = useMemo(
    () => Object.fromEntries(parts.map((p) => [p.sector, p.scale])) as Record<Sector, number>,
    [parts],
  );

  const labelPos = sceneLayout
    ? {
        x: Math.min(sceneLayout.width - 120, Math.max(120, sceneLayout.label.x)),
        y: Math.max(safe.top + 28, sceneLayout.label.y - 10),
      }
    : null;
  const thumbX = sceneLayout ? sceneLayout.axisPx[x] ?? 0 : 0;

  const description =
    `${part.name}, ${part.material}. Peça-conceito com ${mm(part.envelopeMm)} de maior dimensão. ` +
    `Campo de tensão de von Mises representativo para ${part.loadCase}: máximo de ${mpa(part.peakMpa)} ${part.peakLocation}. ` +
    (live
      ? 'Use o controle "Plano de corte" para percorrer a peça: setas movem 1 mm, Shift com setas move 10 mm, Home e End vão aos extremos. A tensão máxima de cada seção é anunciada junto com a posição.'
      : `A imagem mostra a seção A–A a ${mm(part.poster.x0)}, com tensão máxima de ${mpa(part.poster.sigma)} na seção.`);

  return (
    <div>
      <div
        ref={boxRef}
        className="relative aspect-[4/5] w-full overflow-hidden border border-linha sm:aspect-[4/3] lg:aspect-[7/5]"
        role="group"
        aria-roledescription="visualizador de corte"
        aria-label={`${part.name}: plano de corte e mapa de tensões`}
        aria-describedby={descId}
      >
        {/* Pôsteres SVG (servidor). Também são o fallback estático. */}
        <div
          className={`absolute inset-0 transition-opacity duration-500 ${live ? 'pointer-events-none opacity-0' : 'opacity-100'}`}
          aria-hidden={live || undefined}
        >
          <div className="h-full w-full" hidden={sector !== 'aeroespacial'}>
            {aeroespacial}
          </div>
          <div className="h-full w-full" hidden={sector !== 'automotiva'}>
            {automotiva}
          </div>
        </div>

        {/* Cena 3D (chunk separado). Arrastar em qualquer ponto move o plano. */}
        {Scene && mode !== 'static' && (
          <div
            className={`absolute inset-0 cursor-ew-resize transition-opacity duration-500 ${live ? 'opacity-100' : 'opacity-0'}`}
            style={{ touchAction: 'pan-y' }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          >
            <SceneBoundary onError={fail}>
              <Scene
                sector={sector}
                cuts={cuts}
                scales={scales}
                lowPower={lowPower}
                safe={safe}
                onReady={onReady}
                onLayout={setLayout}
              />
            </SceneBoundary>
          </div>
        )}

        {/* Faixa superior: setor, identificação da peça, legenda. */}
        <div ref={topRef} className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-x-6 gap-y-3 p-3 sm:p-4">
          <div className="pointer-events-auto min-w-0">
            <div role="group" aria-label="Setor da peça" className="inline-flex gap-1">
              {(['automotiva', 'aeroespacial'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={sector === s}
                  onClick={() => chooseSector(s)}
                  className={`min-h-9 rounded-[2px] border px-3 text-caption leading-none transition-colors duration-150 ${
                    sector === s
                      ? 'border-grafite bg-grafite text-aluminio-claro'
                      : 'border-linha bg-aluminio-claro/70 text-grafite hover:border-grafite'
                  }`}
                >
                  {bySector[s].sectorLabel}
                </button>
              ))}
            </div>
            <p className="mt-2 max-w-[30ch] text-caption leading-snug text-ferramenta-escuro">
              {part.name}, {part.material}
            </p>
          </div>
          <Legend peak={part.peakMpa} />
        </div>

        {/* Leitura ao vivo presa ao plano. */}
        {live && labelPos && (
          <div
            className="pointer-events-none absolute z-10"
            style={{ left: labelPos.x, top: labelPos.y, transform: 'translate(-50%, -100%)' }}
            aria-hidden="true"
          >
            <p className="data whitespace-nowrap rounded-[2px] border border-linha bg-aluminio-claro/90 px-2 py-1 text-caption leading-none text-grafite">
              {readout(x, sigma)}
            </p>
          </div>
        )}

        {/* Faixa inferior: régua do eixo de corte com o controle (3D) ou legenda da seção (pôster). */}
        <div ref={bottomRef} className="absolute inset-x-0 bottom-0 h-16">
          {live && sceneLayout ? (
            <>
              <svg className="pointer-events-none absolute inset-0 h-full w-full text-ferramenta" aria-hidden="true">
                <line
                  x1={sceneLayout.axisPx[0]}
                  x2={sceneLayout.axisPx[sceneLayout.axisPx.length - 1]}
                  y1={22}
                  y2={22}
                  stroke="currentColor"
                  strokeOpacity={0.6}
                />
                {sceneLayout.axisPx.map((px, i) =>
                  i % 10 === 0 || i === part.lengthMm ? (
                    <line
                      key={i}
                      x1={px}
                      x2={px}
                      y1={i % 50 === 0 || i === part.lengthMm ? 14 : 18}
                      y2={22}
                      stroke="currentColor"
                      strokeOpacity={0.7}
                    />
                  ) : null,
                )}
              </svg>
              <span
                className="data pointer-events-none absolute top-7 -translate-x-1/2 text-[0.75rem] leading-none text-ferramenta-escuro"
                style={{ left: sceneLayout.axisPx[0] }}
                aria-hidden="true"
              >
                0
              </span>
              <span
                className="data pointer-events-none absolute top-7 -translate-x-1/2 text-[0.75rem] leading-none text-ferramenta-escuro"
                style={{ left: sceneLayout.axisPx[part.lengthMm] }}
                aria-hidden="true"
              >
                {mm(part.lengthMm)}
              </span>
              <span id={labelId} className="sr-only">
                Plano de corte
              </span>
              <div
                ref={thumbRef}
                role="slider"
                tabIndex={0}
                aria-labelledby={labelId}
                aria-describedby={descId}
                aria-orientation="horizontal"
                aria-valuemin={0}
                aria-valuemax={part.lengthMm}
                aria-valuenow={x}
                aria-valuetext={valueText(x, sigma)}
                onKeyDown={onKeyDown}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                className="absolute top-1 flex h-9 w-8 -translate-x-1/2 cursor-ew-resize touch-none justify-center"
                style={{ left: thumbX }}
              >
                <span className="block h-full w-0.5 bg-grafite" />
                <span className="absolute top-1/2 h-3 w-3 -translate-y-1/2 rotate-45 border border-grafite bg-aluminio-claro" />
              </div>
              <p className="data pointer-events-none absolute bottom-2 right-3 text-[0.75rem] leading-none text-ferramenta-escuro sm:right-4" aria-hidden="true">
                {lowPower ? 'Arraste na horizontal sobre a peça' : 'Arraste sobre a peça ou use as setas'}
              </p>
            </>
          ) : (
            <p className="data absolute bottom-3 left-3 text-caption leading-none text-ferramenta-escuro sm:bottom-4 sm:left-4">
              Seção A–A, {readout(part.poster.x0, part.poster.sigma)}
            </p>
          )}
        </div>
      </div>

      {/* Cota real do envelope da peça exibida. */}
      <div className="mt-3">
        <CotaLine label={mm(part.envelopeMm)} left={cota.left} right={cota.right} />
      </div>

      <p id={descId} className="sr-only">
        {description}
      </p>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </div>
  );
}
