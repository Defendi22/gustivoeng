/**
 * Núcleo geométrico em TypeScript puro (sem three.js).
 *
 * Cada primitiva tem uma única definição usada para:
 *  - gerar a malha fechada (estanque) no chunk 3D (geometry.ts);
 *  - testar se um ponto está dentro do material (tabela de tensões e pôster no servidor).
 * Assim a leitura "σ máx na seção" e o mapa de cores da tampa vêm da mesma peça.
 */
import type { Prim, PlatePrim, RingPrim, SweepPrim, Vec2, Vec3 } from './types.ts';

export type V3 = [number, number, number];

export const add = (a: Vec3, b: Vec3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const len = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: Vec3): V3 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const lerp3 = (a: Vec3, b: Vec3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
/** Componente de `v` perpendicular a `axis` (normalizada). */
export const perpTo = (v: Vec3, axis: Vec3): V3 => {
  const u = norm(axis);
  return norm(sub(v, scale(u, dot(v, u))));
};

/* ------------------------------------------------------------------ perfis 2D */

export function roundedRect(u0: number, u1: number, v0: number, v1: number, r: number, seg = 6): Vec2[] {
  const pts: Vec2[] = [];
  const corners: [number, number, number][] = [
    [u1 - r, v0 + r, -Math.PI / 2],
    [u1 - r, v1 - r, 0],
    [u0 + r, v1 - r, Math.PI / 2],
    [u0 + r, v0 + r, Math.PI],
  ];
  for (const [cu, cv, a0] of corners) {
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * (Math.PI / 2);
      pts.push([cu + r * Math.cos(a), cv + r * Math.sin(a)]);
    }
  }
  return pts;
}

/** Olhal: retângulo de u0 até uc com extremidade semicircular de raio R centrada em (uc, 0). */
export function lugOutline(u0: number, uc: number, R: number, seg = 28): Vec2[] {
  const pts: Vec2[] = [[u0, -R]];
  for (let i = 0; i <= seg; i++) {
    const a = -Math.PI / 2 + (i / seg) * Math.PI;
    pts.push([uc + R * Math.cos(a), R * Math.sin(a)]);
  }
  pts.push([u0, R]);
  return pts;
}

/** Superelipse |u/a|^n + |v/a|^n = 1 (flange de quatro lóbulos). */
export function superellipse(cu: number, cv: number, a: number, n: number, seg = 96): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < seg; i++) {
    const t = (i / seg) * Math.PI * 2;
    const c = Math.cos(t);
    const s = Math.sin(t);
    pts.push([cu + a * Math.sign(c) * Math.abs(c) ** (2 / n), cv + a * Math.sign(s) * Math.abs(s) ** (2 / n)]);
  }
  return pts;
}

export function pointInPolygon(u: number, v: number, poly: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ui, vi] = poly[i]!;
    const [uj, vj] = poly[j]!;
    if (vi > v !== vj > v && u < ((uj - ui) * (v - vi)) / (vj - vi) + ui) inside = !inside;
  }
  return inside;
}

/* ------------------------------------------------------------------ varreduras */

export interface SweepSamples {
  p: V3[];
  t: V3[];
  n: V3[];
  b: V3[];
  rn: number[];
  rb: number[];
  /** Esfera envolvente de cada segmento (centro e raio²), para rejeição rápida. */
  segC: V3[];
  segR2: number[];
}

const sweepCache = new WeakMap<SweepPrim, SweepSamples>();

function catmull(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, t: number): V3 {
  const t2 = t * t;
  const t3 = t2 * t;
  const out: V3 = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    out[k] =
      0.5 *
      (2 * p1[k]! +
        (-p0[k]! + p2[k]!) * t +
        (2 * p0[k]! - 5 * p1[k]! + 4 * p2[k]! - p3[k]!) * t2 +
        (-p0[k]! + 3 * p1[k]! - 3 * p2[k]! + p3[k]!) * t3);
  }
  return out;
}

function radiusAt(radii: SweepPrim['radii'], t: number): [number, number] {
  if (t <= radii[0]![0]) return [radii[0]![1], radii[0]![2]];
  for (let i = 1; i < radii.length; i++) {
    const [t1, n1, b1] = radii[i]!;
    const [t0, n0, b0] = radii[i - 1]!;
    if (t <= t1) {
      const s = (t - t0) / (t1 - t0 || 1);
      const e = s * s * (3 - 2 * s); // suavização: transição orgânica de seção
      return [n0 + (n1 - n0) * e, b0 + (b1 - b0) * e];
    }
  }
  const last = radii[radii.length - 1]!;
  return [last[1], last[2]];
}

/** Amostras por comprimento de arco, com referencial de transporte paralelo. Memorizado por primitiva. */
export function sampleSweep(prim: SweepPrim): SweepSamples {
  const cached = sweepCache.get(prim);
  if (cached) return cached;
  const pts = prim.points;
  const n = pts.length;
  const ext: Vec3[] = [sub(scale(pts[0]!, 2), pts[1]!), ...pts, sub(scale(pts[n - 1]!, 2), pts[n - 2]!)];
  const dense: V3[] = [];
  const D = 48;
  for (let i = 0; i < n - 1; i++) {
    for (let k = 0; k < D; k++) dense.push(catmull(ext[i]!, ext[i + 1]!, ext[i + 2]!, ext[i + 3]!, k / D));
  }
  dense.push([...pts[n - 1]!] as V3);
  const cum = [0];
  for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1]! + len(sub(dense[i]!, dense[i - 1]!)));
  const total = cum[cum.length - 1]!;
  const N = prim.samples ?? 40;
  const p: V3[] = [];
  let j = 0;
  for (let i = 0; i <= N; i++) {
    const target = (i / N) * total;
    while (j < cum.length - 2 && cum[j + 1]! < target) j++;
    const seg = cum[j + 1]! - cum[j]! || 1;
    p.push(lerp3(dense[j]!, dense[j + 1]!, Math.min(1, Math.max(0, (target - cum[j]!) / seg))));
  }
  const t: V3[] = p.map((_, i) => norm(sub(p[Math.min(N, i + 1)]!, p[Math.max(0, i - 1)]!)));
  const nrm: V3[] = [];
  const bin: V3[] = [];
  let prevN = perpTo(prim.up, t[0]!);
  if (!Number.isFinite(prevN[0]) || len(prevN) < 0.5) prevN = perpTo([0, 0, 1], t[0]!);
  for (let i = 0; i <= N; i++) {
    const ni = perpTo(prevN, t[i]!);
    nrm.push(ni);
    bin.push(cross(t[i]!, ni));
    prevN = ni;
  }
  const rn: number[] = [];
  const rb: number[] = [];
  for (let i = 0; i <= N; i++) {
    const [a, b] = radiusAt(prim.radii, i / N);
    rn.push(a);
    rb.push(b);
  }
  const segC: V3[] = [];
  const segR2: number[] = [];
  for (let i = 0; i < N; i++) {
    segC.push(lerp3(p[i]!, p[i + 1]!, 0.5));
    const r = len(sub(p[i + 1]!, p[i]!)) / 2 + Math.max(rn[i]!, rb[i]!, rn[i + 1]!, rb[i + 1]!);
    segR2.push(r * r);
  }
  const out = { p, t, n: nrm, b: bin, rn, rb, segC, segR2 };
  sweepCache.set(prim, out);
  return out;
}

/** Ponto da linha central em t ∈ [0,1] (por comprimento de arco). */
export function sweepPoint(prim: SweepPrim, t: number): V3 {
  const s = sampleSweep(prim);
  const N = s.p.length - 1;
  const f = Math.min(N - 1e-9, Math.max(0, t * N));
  const i = Math.floor(f);
  return lerp3(s.p[i]!, s.p[i + 1]!, f - i);
}

/* ------------------------------------------------------------------ teste de interior */

export function plateW(prim: PlatePrim): V3 {
  return cross(prim.u, prim.v);
}

function insidePlate(prim: PlatePrim, p: Vec3): boolean {
  const d = sub(p, prim.origin);
  const w = dot(d, plateW(prim));
  if (w < prim.w0 || w > prim.w1) return false;
  const u = dot(d, prim.u);
  const v = dot(d, prim.v);
  if (!pointInPolygon(u, v, prim.outline)) return false;
  for (const h of prim.holes) if ((u - h.u) ** 2 + (v - h.v) ** 2 < h.r * h.r) return false;
  return true;
}

function insideRing(prim: RingPrim, p: Vec3): boolean {
  const v = sub(p, prim.center);
  const ax = norm(prim.axis);
  const a = dot(v, ax);
  if (Math.abs(a) > prim.halfLength) return false;
  const r = len(sub(v, scale(ax, a)));
  return r <= prim.ro && r >= prim.ri;
}

function insideSweep(prim: SweepPrim, p: Vec3): boolean {
  const s = sampleSweep(prim);
  for (let i = 0; i < s.p.length - 1; i++) {
    const c = s.segC[i]!;
    if ((p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2 > s.segR2[i]!) continue;
    const a = s.p[i]!;
    const d = sub(s.p[i + 1]!, a);
    const dd = dot(d, d);
    const k = dot(sub(p, a), d) / dd;
    if (k < -1e-6 || k > 1 + 1e-6) continue;
    const v = sub(p, add(a, scale(d, k)));
    const nn = norm(lerp3(s.n[i]!, s.n[i + 1]!, k));
    const bb = norm(lerp3(s.b[i]!, s.b[i + 1]!, k));
    const rn = s.rn[i]! + (s.rn[i + 1]! - s.rn[i]!) * k;
    const rb = s.rb[i]! + (s.rb[i + 1]! - s.rb[i]!) * k;
    const x = dot(v, nn) / rn;
    const y = dot(v, bb) / rb;
    if (x * x + y * y <= 1) return true;
  }
  return false;
}

export function insidePrim(prim: Prim, p: Vec3): boolean {
  switch (prim.kind) {
    case 'plate':
      return insidePlate(prim, p);
    case 'ring':
      return insideRing(prim, p);
    case 'sweep':
      return insideSweep(prim, p);
    case 'sphere':
      return (p[0] - prim.center[0]) ** 2 + (p[1] - prim.center[1]) ** 2 + (p[2] - prim.center[2]) ** 2 <= prim.r * prim.r;
  }
}

/* ------------------------------------------------------------------ limites */

export interface Bounds {
  min: V3;
  max: V3;
}

function boundsOf(points: Vec3[], pad = 0): Bounds {
  const min: V3 = [Infinity, Infinity, Infinity];
  const max: V3 = [-Infinity, -Infinity, -Infinity];
  for (const q of points) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k]!, q[k]! - pad);
      max[k] = Math.max(max[k]!, q[k]! + pad);
    }
  }
  return { min, max };
}

export function primBounds(prim: Prim): Bounds {
  switch (prim.kind) {
    case 'plate': {
      const W = plateW(prim);
      const pts: Vec3[] = [];
      for (const [u, v] of prim.outline) {
        const base = add(prim.origin, add(scale(prim.u, u), scale(prim.v, v)));
        pts.push(add(base, scale(W, prim.w0)), add(base, scale(W, prim.w1)));
      }
      return boundsOf(pts);
    }
    case 'ring': {
      const ax = norm(prim.axis);
      const ext: V3 = [0, 1, 2].map(
        (k) => Math.abs(ax[k]!) * prim.halfLength + Math.sqrt(Math.max(0, 1 - ax[k]! ** 2)) * prim.ro,
      ) as V3;
      return { min: sub(prim.center, ext), max: add(prim.center, ext) };
    }
    case 'sweep': {
      const s = sampleSweep(prim);
      const r = Math.max(...s.rn, ...s.rb);
      return boundsOf(s.p, r);
    }
    case 'sphere':
      return boundsOf([prim.center], prim.r);
  }
}

export function unionBounds(list: Bounds[]): Bounds {
  return boundsOf(list.flatMap((b) => [b.min, b.max]));
}

/**
 * Retângulo (y, z) que contém a seção da primitiva no plano x = x0, ou null se não cortada.
 * Para varreduras, considera só os segmentos próximos do plano (amostragem rápida).
 */
export function sectionRect(prim: Prim, x0: number): { y0: number; y1: number; z0: number; z1: number } | null {
  if (prim.kind === 'sweep') {
    const s = sampleSweep(prim);
    let y0 = Infinity;
    let y1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (let i = 0; i < s.p.length - 1; i++) {
      const a = s.p[i]!;
      const b = s.p[i + 1]!;
      const r = Math.max(s.rn[i]!, s.rb[i]!, s.rn[i + 1]!, s.rb[i + 1]!);
      if (x0 < Math.min(a[0], b[0]) - r || x0 > Math.max(a[0], b[0]) + r) continue;
      y0 = Math.min(y0, a[1] - r, b[1] - r);
      y1 = Math.max(y1, a[1] + r, b[1] + r);
      z0 = Math.min(z0, a[2] - r, b[2] - r);
      z1 = Math.max(z1, a[2] + r, b[2] + r);
    }
    return y0 === Infinity ? null : { y0, y1, z0, z1 };
  }
  const b = primBounds(prim);
  if (x0 < b.min[0] || x0 > b.max[0]) return null;
  return { y0: b.min[1], y1: b.max[1], z0: b.min[2], z1: b.max[2] };
}

export function insidePart(prims: readonly Prim[], p: Vec3): boolean {
  for (const prim of prims) if (insidePrim(prim, p)) return true;
  return false;
}
