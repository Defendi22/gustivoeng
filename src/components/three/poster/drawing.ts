/**
 * Pôster estático (SVG) do hero: desenho técnico da peça cortada, gerado no build a partir da MESMA
 * definição geométrica e da MESMA função de campo usadas no 3D.
 *
 *  - vista lateral (projeção ortogonal ao longo de z), material mantido em traço cheio e material removido
 *    em linha fantasma (30%), com a linha de corte A–A (traço-ponto, extremidades grossas, setas de vista);
 *  - seção A–A (vista a partir de +x, alinhada à vista lateral, mesma escala) colorida pela tensão de
 *    von Mises com o gradiente de revenido (PNG embutido, 2× para telas de alta densidade).
 *
 * Serve como pôster enquanto o WebGL não carrega e como fallback sem WebGL ou com prefers-reduced-motion.
 * TODO: quando houver o modelo real (STEP → glTF) e a simulação exportada, substituir por um render AVIF
 * em alta resolução do corte (public/hero/), mantendo este SVG como pôster leve.
 */
import { insidePrim, primBounds, sampleSweep, sectionRect, unionBounds, dot } from '../parts/kernel.ts';
import type { PartSpec, Prim, Vec3 } from '../parts/types.ts';
import { revenido } from '../stress/colormap.ts';
import { vonMisesRaw } from '../stress/field.ts';
import type { SectionTable } from '../stress/section.ts';
import { encodePngDataUri } from './png.ts';
import { mm, mpa } from '../format.ts';

export const VB_W = 700;
export const VB_H = 500;
const RESERVE = { top: 140, bottom: 84, side: 28, gap: 64 };
const INK = '#1C2126';
const PAPER = '#F2F3F4';
const LINE_W = 0.75; // meia largura visível do contorno

export interface PosterData {
  svg: string;
  /** Extremos da peça (x = 0 e x = L) na largura do pôster, em %, para alinhar a linha de cota. */
  cotaLeftPct: number;
  cotaRightPct: number;
  x0: number;
  sigma: number;
  ariaLabel: string;
}

const f1 = (n: number) => (Math.round(n * 10) / 10).toString();

type Shape = { kind: 'fill'; d: string } | { kind: 'stroke'; d: string; w: number };

function circlePath(cx: number, cy: number, r: number): string {
  return `M${f1(cx - r)} ${f1(cy)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0Z`;
}

function rectPath(x0: number, y0: number, x1: number, y1: number): string {
  return `M${f1(x0)} ${f1(y0)}H${f1(x1)}V${f1(y1)}H${f1(x0)}Z`;
}

/** Projeção ao longo de z de cada primitiva, em coordenadas do SVG. */
function projectPrim(prim: Prim, X: (x: number) => number, Y: (y: number) => number, s: number): Shape[] {
  switch (prim.kind) {
    case 'sphere':
      return [{ kind: 'fill', d: circlePath(X(prim.center[0]), Y(prim.center[1]), prim.r * s) }];
    case 'ring': {
      if (Math.abs(prim.axis[2]) > 0.9) {
        const cx = X(prim.center[0]);
        const cy = Y(prim.center[1]);
        return [{ kind: 'fill', d: circlePath(cx, cy, prim.ro * s) + (prim.ri > 0 ? circlePath(cx, cy, prim.ri * s) : '') }];
      }
      const b = primBounds(prim);
      return [{ kind: 'fill', d: rectPath(X(b.min[0]), Y(b.max[1]), X(b.max[0]), Y(b.min[1])) }];
    }
    case 'plate': {
      const W = [
        prim.u[1] * prim.v[2] - prim.u[2] * prim.v[1],
        prim.u[2] * prim.v[0] - prim.u[0] * prim.v[2],
        prim.u[0] * prim.v[1] - prim.u[1] * prim.v[0],
      ];
      if (Math.abs(W[2]!) > 0.9) {
        const to3 = (u: number, v: number): Vec3 => [
          prim.origin[0] + prim.u[0] * u + prim.v[0] * v,
          prim.origin[1] + prim.u[1] * u + prim.v[1] * v,
          prim.origin[2] + prim.u[2] * u + prim.v[2] * v,
        ];
        let d = prim.outline
          .map(([u, v], i) => {
            const p = to3(u, v);
            return `${i ? 'L' : 'M'}${f1(X(p[0]))} ${f1(Y(p[1]))}`;
          })
          .join('');
        d += 'Z';
        for (const h of prim.holes) {
          const c = to3(h.u, h.v);
          d += circlePath(X(c[0]), Y(c[1]), h.r * s);
        }
        return [{ kind: 'fill', d }];
      }
      const b = primBounds(prim);
      return [{ kind: 'fill', d: rectPath(X(b.min[0]), Y(b.max[1]), X(b.max[0]), Y(b.min[1])) }];
    }
    case 'sweep': {
      const sm = sampleSweep(prim);
      const N = sm.p.length;
      const half: number[] = [];
      for (let i = 0; i < N; i++) {
        const T = sm.t[i]!;
        const tl = Math.hypot(T[0], T[1]);
        let h: number;
        if (tl > 0.3) {
          const n3: Vec3 = [-T[1] / tl, T[0] / tl, 0];
          h = Math.hypot(sm.rn[i]! * dot(sm.n[i]!, n3), sm.rb[i]! * dot(sm.b[i]!, n3));
        } else {
          h = Math.max(sm.rn[i]!, sm.rb[i]!);
        }
        half.push(Math.round(h * 4) / 4); // quantização de 0,25 mm: agrupa trechos de mesma largura
      }
      const shapes: Shape[] = [];
      let start = 0;
      for (let i = 1; i <= N; i++) {
        if (i === N || half[i] !== half[start]) {
          const end = Math.min(N - 1, i);
          const pts = sm.p.slice(start, end + 1);
          const d = pts.map((p, k) => `${k ? 'L' : 'M'}${f1(X(p[0]))} ${f1(Y(p[1]))}`).join('');
          shapes.push({ kind: 'stroke', d, w: 2 * half[start]! * s });
          start = i;
        }
      }
      return shapes;
    }
  }
}

function renderLayer(shapes: Shape[], color: string, outline: number): string {
  const parts = shapes.map((sh) =>
    sh.kind === 'fill'
      ? `<path d="${sh.d}"/>`
      : `<path d="${sh.d}" fill="none" stroke-width="${f1(sh.w + outline)}"/>`,
  );
  return `<g fill="${color}" stroke="${outline ? color : 'none'}" ${
    outline ? `stroke-width="${outline}" ` : ''
  }stroke-linecap="round" stroke-linejoin="round" fill-rule="evenodd">${parts.join('')}</g>`;
}

/** Na camada de preenchimento os traços precisam de cor de traço própria. */
function renderFill(shapes: Shape[]): string {
  const parts = shapes.map((sh) =>
    sh.kind === 'fill'
      ? `<path d="${sh.d}"/>`
      : `<path d="${sh.d}" fill="none" stroke="${PAPER}" stroke-width="${f1(sh.w)}"/>`,
  );
  return `<g fill="${PAPER}" stroke-linecap="round" stroke-linejoin="round" fill-rule="evenodd">${parts.join('')}</g>`;
}

/** Raster da seção A–A: σ(p) → revenido, com cobertura 2×2 para bordas suaves. */
function rasterSection(spec: PartSpec, x0: number, scale: number, ppm: number) {
  const prims = spec.prims.filter((p) => sectionRect(p, x0));
  const rects = prims.map((p) => sectionRect(p, x0)!);
  const y0 = Math.min(...rects.map((r) => r.y0));
  const y1 = Math.max(...rects.map((r) => r.y1));
  const z0 = Math.min(...rects.map((r) => r.z0));
  const z1 = Math.max(...rects.map((r) => r.z1));
  const W = Math.ceil((z1 - z0) * ppm);
  const H = Math.ceil((y1 - y0) * ppm);
  const rgba = new Uint8Array(W * H * 4);
  let minI = W;
  let maxI = -1;
  let minJ = H;
  let maxJ = -1;
  const sub = [0.25, 0.75];
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      let cover = 0;
      let sigma = -1;
      for (const a of sub) {
        for (const b of sub) {
          // Vista a partir de +x: direita = −z, cima = +y.
          const p: Vec3 = [x0, y1 - (j + a) / ppm, z1 - (i + b) / ppm];
          if (prims.some((pr) => insidePrim(pr, p))) {
            cover++;
            if (sigma < 0) sigma = vonMisesRaw(spec.field, p) * scale;
          }
        }
      }
      if (!cover) continue;
      const [r, g, b] = revenido(sigma / spec.peakMpa);
      const o = (j * W + i) * 4;
      rgba[o] = Math.round(r);
      rgba[o + 1] = Math.round(g);
      rgba[o + 2] = Math.round(b);
      rgba[o + 3] = Math.round((cover / 4) * 255);
      minI = Math.min(minI, i);
      maxI = Math.max(maxI, i);
      minJ = Math.min(minJ, j);
      maxJ = Math.max(maxJ, j);
    }
  }
  // Recorta às bordas reais do material.
  const cw = maxI - minI + 1;
  const ch = maxJ - minJ + 1;
  const crop = new Uint8Array(cw * ch * 4);
  for (let j = 0; j < ch; j++) {
    crop.set(rgba.subarray(((j + minJ) * W + minI) * 4, ((j + minJ) * W + minI + cw) * 4), j * cw * 4);
  }
  return {
    uri: encodePngDataUri(crop, cw, ch),
    zRight: z1 - minI / ppm, // z na borda esquerda da imagem (maior z)
    yTop: y1 - minJ / ppm,
    widthMm: cw / ppm,
    heightMm: ch / ppm,
  };
}

/** Extensão real (y, z) do material na seção x0, por amostragem de 0,5 mm. */
function sectionExtent(spec: PartSpec, x0: number) {
  let y0 = Infinity;
  let y1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  for (const prim of spec.prims) {
    const r = sectionRect(prim, x0);
    if (!r) continue;
    for (let y = r.y0; y <= r.y1; y += 0.5) {
      for (let z = r.z0; z <= r.z1; z += 0.5) {
        if (!insidePrim(prim, [x0, y, z])) continue;
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
        z0 = Math.min(z0, z);
        z1 = Math.max(z1, z);
      }
    }
  }
  return { y0, y1, z0, z1 };
}

export function buildPoster(spec: PartSpec, table: SectionTable): PosterData {
  const id = `corte-${spec.sector}`;
  const x0 = spec.defaultX;
  const sigma = table.maxMpa[x0]!;
  const b = unionBounds(spec.prims.map(primBounds));
  const yMin = b.min[1];
  const yMax = b.max[1];
  const L = spec.lengthMm;

  // Seção A–A ampliada (escala de detalhe, como num desenho: 2:1 quando couber).
  const sec0 = sectionExtent(spec, x0);
  const availW = VB_W - 2 * RESERVE.side - RESERVE.gap;
  const availH = VB_H - RESERVE.top - RESERVE.bottom;
  let k = 2;
  let s = 0;
  for (const kk of [2, 1.5, 1]) {
    k = kk;
    s = Math.min(availW / (L + k * (sec0.z1 - sec0.z0)), availH / (yMax - yMin));
    if (k * s * (sec0.y1 - sec0.y0) <= availH) break;
  }
  const totalW = s * L + k * s * (sec0.z1 - sec0.z0) + RESERVE.gap;
  const ox = (VB_W - totalW) / 2;
  const oy = RESERVE.top + (availH - s * (yMax - yMin)) / 2 + s * yMax;
  const X = (x: number) => ox + s * x;
  const Y = (y: number) => oy - s * y;

  // Vista lateral (traço cheio até o plano; fantasma depois dele).
  const shapes = spec.prims.flatMap((p) => projectPrim(p, X, Y, s));
  const elev = renderLayer(shapes, INK, 2 * LINE_W) + renderFill(shapes);
  const xc = X(x0);
  const top = Y(yMax) - 18;
  const bot = Y(yMin) + 18;

  // Seção A–A à direita, centrada na altura útil.
  const ks = k * s;
  const sec = rasterSection(spec, x0, table.scale, ks * 2);
  const sx = X(L) + RESERVE.gap;
  const sy = RESERVE.top + (availH - ks * sec.heightMm) / 2;
  // Linhas de centro (y = 0 e z = 0) na seção.
  const cy = sy + ks * sec.yTop;
  const cz = sx + ks * sec.zRight;
  const secW = ks * sec.widthMm;
  const secH = ks * sec.heightMm;
  const centerLines =
    (cy > sy - 1 && cy < sy + secH + 1 ? `M${f1(sx - 10)} ${f1(cy)}h${f1(secW + 20)}` : '') +
    (cz > sx - 1 && cz < sx + secW + 1 ? `M${f1(cz)} ${f1(sy - 6)}v${f1(secH + 12)}` : '');
  const scaleLabel = k === 1 ? '' : `, escala ${k.toLocaleString('pt-BR')}:1`;

  const arrow = (y: number) =>
    `<path d="M${f1(xc)} ${f1(y)}h-15" stroke="${INK}" stroke-width="1"/><path d="M${f1(xc - 19)} ${f1(y)}l7 -3.2v6.4z" fill="${INK}"/>`;

  const svg = `<svg viewBox="0 0 ${VB_W} ${VB_H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="${id}-t" class="block h-full w-full" preserveAspectRatio="xMidYMid meet">
<title id="${id}-t">${ariaLabelFor(spec, x0, sigma)}</title>
<defs>
<g id="${id}-v">${elev}</g>
<clipPath id="${id}-k"><rect x="0" y="0" width="${f1(xc)}" height="${VB_H}"/></clipPath>
<clipPath id="${id}-r"><rect x="${f1(xc)}" y="0" width="${f1(VB_W - xc)}" height="${VB_H}"/></clipPath>
</defs>
<use href="#${id}-v" clip-path="url(#${id}-r)" opacity="0.28"/>
<use href="#${id}-v" clip-path="url(#${id}-k)"/>
<path d="M${f1(xc)} ${f1(top)}V${f1(bot)}" stroke="${INK}" stroke-width="0.8" stroke-dasharray="16 3 2 3" fill="none"/>
<path d="M${f1(xc)} ${f1(top)}v12M${f1(xc)} ${f1(bot)}v-12" stroke="${INK}" stroke-width="2.4"/>
${arrow(top)}${arrow(bot)}
<g class="data" font-size="13" fill="${INK}">
<text x="${f1(xc - 30)}" y="${f1(top + 4.5)}" text-anchor="end">A</text>
<text x="${f1(xc - 30)}" y="${f1(bot + 4.5)}" text-anchor="end">A</text>
<text x="${f1(sx)}" y="${f1(sy - 16)}">Seção A–A${scaleLabel}</text>
</g>
<image href="${sec.uri}" x="${f1(sx)}" y="${f1(sy)}" width="${f1(secW)}" height="${f1(secH)}"/>
${centerLines ? `<path d="${centerLines}" stroke="#6B737C" stroke-width="0.6" stroke-dasharray="10 2.5 2 2.5" fill="none"/>` : ''}
</svg>`;

  return {
    svg,
    cotaLeftPct: (X(0) / VB_W) * 100,
    cotaRightPct: (X(L) / VB_W) * 100,
    x0,
    sigma,
    ariaLabel: ariaLabelFor(spec, x0, sigma),
  };
}

function ariaLabelFor(spec: PartSpec, x0: number, sigma: number): string {
  return `Desenho técnico da peça ${spec.name.toLowerCase()}: vista lateral com o plano de corte A–A a ${mm(
    x0,
  )} da origem e seção A–A colorida pela tensão de von Mises, com máximo de ${mpa(sigma)} na seção.`;
}
