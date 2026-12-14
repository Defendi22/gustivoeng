/**
 * Retícula de medição (PLAN.md §4.3, "Cursor (desktop)").
 *
 * Aparece só sobre elementos com o atributo `data-measure`, e só com mouse ou caneta
 * (`(pointer: fine) and (hover: hover)`). Desenha uma cruz de 1px, recortada nos limites do
 * elemento, e uma leitura "x 42,0 · y 17,5 mm" relativa ao canto superior esquerdo dele.
 *
 * Escala (mm por px CSS), em ordem de prioridade:
 *   data-measure-width="240"   largura real do elemento em mm (vale em qualquer tamanho de tela)
 *   data-measure-scale="0.5"   mm por px CSS
 *   padrão: 0.5 mm/px
 *
 * Custo: um único ouvinte `pointerover` delegado no documento. `pointermove`, `scroll` e rAF
 * só existem enquanto o ponteiro está sobre um elemento medido. Sem suavização: a cruz segue o
 * ponteiro exatamente, inclusive com prefers-reduced-motion.
 */
import { useEffect, useRef } from 'react';

const DEFAULT_SCALE = 0.5;
const OFFSET = 14;
const fmt = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function scaleFor(el: HTMLElement, width: number): number {
  const realWidth = Number.parseFloat(el.dataset.measureWidth ?? '');
  if (realWidth > 0 && width > 0) return realWidth / width;
  const scale = Number.parseFloat(el.dataset.measureScale ?? '');
  return scale > 0 ? scale : DEFAULT_SCALE;
}

export default function MeasureReticle() {
  const frameRef = useRef<HTMLDivElement>(null);
  const hLineRef = useRef<HTMLDivElement>(null);
  const vLineRef = useRef<HTMLDivElement>(null);
  const readoutRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const frame = frameRef.current;
    const hLine = hLineRef.current;
    const vLine = vLineRef.current;
    const readout = readoutRef.current;
    if (!frame || !hLine || !vLine || !readout) return;

    const capable = window.matchMedia('(pointer: fine) and (hover: hover)');

    let target: HTMLElement | null = null;
    let previousCursor = '';
    let px = 0;
    let py = 0;
    let raf = 0;

    const render = () => {
      raf = 0;
      if (!target) return;
      const r = target.getBoundingClientRect();
      const lx = px - r.left;
      const ly = py - r.top;
      if (r.width === 0 || r.height === 0 || lx < 0 || ly < 0 || lx > r.width || ly > r.height) {
        deactivate();
        return;
      }

      frame.style.transform = `translate(${r.left}px, ${r.top}px)`;
      frame.style.width = `${r.width}px`;
      frame.style.height = `${r.height}px`;
      hLine.style.transform = `translateY(${Math.round(ly)}px)`;
      vLine.style.transform = `translateX(${Math.round(lx)}px)`;

      const scale = scaleFor(target, r.width);
      readout.textContent = `x ${fmt.format(lx * scale)} · y ${fmt.format(ly * scale)} mm`;
      frame.style.display = '';
      readout.style.display = '';

      const w = readout.offsetWidth;
      const h = readout.offsetHeight;
      let rx = px + OFFSET;
      let ry = py + OFFSET;
      if (rx + w > window.innerWidth - 8) rx = px - OFFSET - w;
      if (ry + h > window.innerHeight - 8) ry = py - OFFSET - h;
      readout.style.transform = `translate(${Math.round(rx)}px, ${Math.round(ry)}px)`;
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(render);
    };

    const onMove = (e: PointerEvent) => {
      px = e.clientX;
      py = e.clientY;
      schedule();
    };

    const activate = (el: HTMLElement, e: PointerEvent) => {
      if (target) deactivate();
      target = el;
      previousCursor = el.style.cursor;
      el.style.cursor = 'crosshair';
      px = e.clientX;
      py = e.clientY;
      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('scroll', schedule, { passive: true, capture: true });
      window.addEventListener('resize', schedule, { passive: true });
      schedule();
    };

    const deactivate = () => {
      if (target) target.style.cursor = previousCursor;
      target = null;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', schedule, { capture: true });
      window.removeEventListener('resize', schedule);
      frame.style.display = 'none';
      readout.style.display = 'none';
    };

    const onOver = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const node = e.target;
      const el = node instanceof Element ? node.closest<HTMLElement>('[data-measure]') : null;
      if (el === target) return;
      if (el) activate(el, e);
      else deactivate();
    };

    const onOut = (e: PointerEvent) => {
      // Ponteiro saiu da janela
      if (!e.relatedTarget && target) deactivate();
    };

    const attach = () => {
      document.addEventListener('pointerover', onOver, { passive: true });
      document.addEventListener('pointerout', onOut, { passive: true });
    };
    const detach = () => {
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('pointerout', onOut);
      deactivate();
    };
    const onCapabilityChange = () => (capable.matches ? attach() : detach());

    if (capable.matches) attach();
    capable.addEventListener('change', onCapabilityChange);

    return () => {
      capable.removeEventListener('change', onCapabilityChange);
      detach();
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none">
      <div
        ref={frameRef}
        className="fixed left-0 top-0 z-30 overflow-hidden"
        style={{ display: 'none', willChange: 'transform' }}
      >
        <div ref={hLineRef} className="absolute left-0 top-0 h-px w-full bg-ferramenta/40" />
        <div ref={vLineRef} className="absolute left-0 top-0 h-full w-px bg-ferramenta/40" />
      </div>
      <div
        ref={readoutRef}
        className="data fixed left-0 top-0 z-30 whitespace-nowrap rounded-[2px] border border-linha bg-aluminio-claro/90 px-1.5 py-0.5 text-caption leading-tight text-grafite"
        style={{ display: 'none', willChange: 'transform' }}
      />
    </div>
  );
}
