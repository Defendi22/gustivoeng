/**
 * Suporte de atuador de flap, otimizado topologicamente (peça-conceito procedural).
 *
 * Mesmo envelope e mesmo pico do case em destaque (src/data/cases.json, "suporte-de-atuador-aeroespacial"):
 * 180 mm de maior dimensão, Ti-6Al-4V por fusão em leito de pó, carga limite de 22,5 kN no olhal,
 * σ máx de von Mises 412 MPa.
 *
 * Referencial (mm): x = do flange de fixação (x = 0) até a ponta do olhal (x = 180);
 * y = direção da carga do atuador; z = largura.
 *
 *  - flange de 92 × 64 × 9 mm com 4 furos Ø8,4 (parafusos M8) na alma da longarina;
 *  - quatro banzos orgânicos (tubos de seção variável) convergindo para o garfo;
 *  - diagonais em treliça Warren e travessas, como sai de uma otimização topológica com restrição de AM;
 *  - garfo (clevis) com duas orelhas de 8 mm e furo de pino Ø12,7.
 */
import { lugOutline, roundedRect, sweepPoint } from './kernel.ts';
import type { PartSpec, Prim, SweepPrim, Vec3 } from './types.ts';

const upper = (sz: 1 | -1): SweepPrim => ({
  kind: 'sweep',
  piece: 'banzo-superior',
  points: [
    [4, 21, 13.5 * sz],
    [50, 25, 15.5 * sz],
    [100, 20, 13.5 * sz],
    [143, 11, 8.5 * sz],
  ],
  up: [0, 1, 0],
  radii: [
    [0, 7.6, 7.6],
    [0.45, 5.3, 5.3],
    [1, 6.2, 6.2],
  ],
  samples: 44,
});

const lower = (sz: 1 | -1): SweepPrim => ({
  kind: 'sweep',
  piece: 'banzo-inferior',
  points: [
    [4, -21, 13.5 * sz],
    [46, -27, 16.5 * sz],
    [96, -22, 14.5 * sz],
    [143, -11, 8.5 * sz],
  ],
  up: [0, 1, 0],
  radii: [
    [0, 8.2, 8.2],
    [0.45, 6.0, 6.0],
    [1, 6.6, 6.6],
  ],
  samples: 44,
});

/** Barra secundária entre dois nós, com cintura (mais fina no meio, como em peças otimizadas). */
function strut(piece: string, a: Vec3, b: Vec3, r: number, bow: Vec3 = [0, 0, 0]): SweepPrim {
  const mid: Vec3 = [(a[0] + b[0]) / 2 + bow[0], (a[1] + b[1]) / 2 + bow[1], (a[2] + b[2]) / 2 + bow[2]];
  return {
    kind: 'sweep',
    piece,
    points: [a, mid, b],
    up: [1, 0, 0],
    radii: [
      [0, r * 1.18, r * 1.18],
      [0.5, r * 0.88, r * 0.88],
      [1, r * 1.18, r * 1.18],
    ],
    samples: 20,
  };
}

const prims: Prim[] = [];

// Flange de fixação (perfil no plano y–z, extrudado em x de 0 a 9 mm).
prims.push({
  kind: 'plate',
  piece: 'flange',
  origin: [0, 0, 0],
  u: [0, 1, 0],
  v: [0, 0, 1],
  w0: 0,
  w1: 9,
  outline: roundedRect(-46, 46, -32, 32, 8),
  holes: [
    { u: 34, v: 21, r: 4.2 },
    { u: 34, v: -21, r: 4.2 },
    { u: -34, v: 21, r: 4.2 },
    { u: -34, v: -21, r: 4.2 },
  ],
});

const struts: SweepPrim[] = [];
for (const sz of [1, -1] as const) {
  const up = upper(sz);
  const lo = lower(sz);
  struts.push(up, lo);
  prims.push(up, lo);
  // Concordâncias na raiz (nós junto ao flange).
  prims.push({ kind: 'sphere', piece: 'flange', center: [11, 22, 13.5 * sz], r: 8.6 });
  prims.push({ kind: 'sphere', piece: 'flange', center: [11, -22, 13.5 * sz], r: 9.2 });
  // Treliça Warren: nós alternados entre banzo superior e inferior.
  const U = (t: number) => sweepPoint(up, t);
  const L = (t: number) => sweepPoint(lo, t);
  const nodes: [Vec3, Vec3][] = [
    [U(0.2), L(0.36)],
    [L(0.36), U(0.53)],
    [U(0.53), L(0.69)],
    [L(0.69), U(0.83)],
  ];
  for (const [a, b] of nodes) prims.push(strut('diagonais', a, b, 3.6, [0, 0, 1.2 * sz]));
  for (const n of [U(0.2), L(0.36), U(0.53), L(0.69), U(0.83)]) {
    prims.push({ kind: 'sphere', piece: 'diagonais', center: n, r: 6.4 });
  }
  // Concordâncias na chegada ao garfo.
  prims.push({ kind: 'sphere', piece: 'olhal', center: [141, 11, 8.5 * sz], r: 7.2 });
  prims.push({ kind: 'sphere', piece: 'olhal', center: [141, -11, 8.5 * sz], r: 7.4 });
}

// Travessas entre os lados (estabilidade lateral dos banzos).
{
  const [uL, lL, uR, lR] = [struts[0]!, struts[1]!, struts[2]!, struts[3]!];
  prims.push(strut('diagonais', sweepPoint(uL, 0.4), sweepPoint(uR, 0.4), 3.2, [0, 3, 0]));
  prims.push(strut('diagonais', sweepPoint(lL, 0.74), sweepPoint(lR, 0.74), 3.2, [0, -3, 0]));
}

// Garfo: bloco de ligação + duas orelhas com furo de pino Ø12,7.
prims.push({
  kind: 'plate',
  piece: 'olhal',
  origin: [0, 0, 0],
  u: [1, 0, 0],
  v: [0, 1, 0],
  w0: -14,
  w1: 14,
  outline: roundedRect(130, 149, -17, 17, 4),
  holes: [],
});
for (const [w0, w1] of [
  [5.5, 13.5],
  [-13.5, -5.5],
] as const) {
  prims.push({
    kind: 'plate',
    piece: 'olhal',
    origin: [0, 0, 0],
    u: [1, 0, 0],
    v: [0, 1, 0],
    w0,
    w1,
    outline: lugOutline(136, 162, 18),
    holes: [{ u: 162, v: 0, r: 6.35 }],
  });
}

export const aeroespacial: PartSpec = {
  sector: 'aeroespacial',
  sectorLabel: 'Aeroespacial',
  name: 'Suporte de atuador de flap',
  material: 'Ti-6Al-4V, fusão em leito de pó',
  loadCase: 'carga limite de 22,5 kN no pino do olhal',
  envelopeMm: 180,
  lengthMm: 180,
  defaultX: 92,
  peakMpa: 412,
  peakLocation: 'na concordância do banzo superior com o flange',
  surface: { color: '#b4b8bc', metalness: 0.78, roughness: 0.36 },
  viewDir: [0.44, 0.36, 0.82],
  pieces: [
    { id: 'flange', offset: [-46, 0, 0], delay: 0 },
    { id: 'olhal', offset: [44, 0, 0], delay: 0.06 },
    { id: 'banzo-superior', offset: [0, 30, 6], delay: 0.14 },
    { id: 'banzo-inferior', offset: [0, -30, 6], delay: 0.2 },
    { id: 'diagonais', offset: [0, 0, 40], delay: 0.3 },
  ],
  prims,
  field: {
    beams: [
      // Flexão principal: carga do atuador em −y no pino (x = 162), engaste no flange.
      { a: [12, 0, 0], b: [162, 0, 0], n: [0, 1, 0], k: 1, c: 26, rho: 1e4, floor: 0.05, taper: 0.55, rootFall: 2.5, tipFall: 6, dmax: 30 },
      // Componente lateral (desalinhamento do atuador, ~20% da principal).
      { a: [12, 0, 0], b: [162, 0, 0], n: [0, 0, 1], k: 0.22, c: 26, rho: 1e4, floor: 0, taper: 0.55, rootFall: 2.5, tipFall: 6, dmax: 30 },
    ],
    bumps: [
      // Concordâncias na raiz dos banzos (pico global no banzo superior, tracionado).
      { center: [11, 22, 13.5], axis: [0, 0, 0], load: [0, 0, 0], r: 0, width: 7, amp: 0.5, halfLength: 1 },
      { center: [11, 22, -13.5], axis: [0, 0, 0], load: [0, 0, 0], r: 0, width: 7, amp: 0.5, halfLength: 1 },
      { center: [11, -22, 13.5], axis: [0, 0, 0], load: [0, 0, 0], r: 0, width: 7, amp: 0.42, halfLength: 1 },
      { center: [11, -22, -13.5], axis: [0, 0, 0], load: [0, 0, 0], r: 0, width: 7, amp: 0.42, halfLength: 1 },
      // Furo do pino: seção líquida das orelhas (carga em y).
      { center: [162, 0, 9.5], axis: [0, 0, 1], load: [0, 1, 0], r: 6.35, width: 3.2, amp: 0.95, halfLength: 4.5 },
      { center: [162, 0, -9.5], axis: [0, 0, 1], load: [0, 1, 0], r: 6.35, width: 3.2, amp: 0.95, halfLength: 4.5 },
      // Furos de fixação (esmagamento sob o parafuso).
      { center: [4.5, 34, 21], axis: [1, 0, 0], load: [0, 1, 0], r: 4.2, width: 2.2, amp: 0.3, halfLength: 5 },
      { center: [4.5, 34, -21], axis: [1, 0, 0], load: [0, 1, 0], r: 4.2, width: 2.2, amp: 0.3, halfLength: 5 },
      { center: [4.5, -34, 21], axis: [1, 0, 0], load: [0, 1, 0], r: 4.2, width: 2.2, amp: 0.26, halfLength: 5 },
      { center: [4.5, -34, -21], axis: [1, 0, 0], load: [0, 1, 0], r: 4.2, width: 2.2, amp: 0.26, halfLength: 5 },
      // Concordâncias na chegada ao garfo.
      { center: [141, 11, 8.5], axis: [0, 0, 0], load: [0, 0, 0], r: 0, width: 6, amp: 0.28, halfLength: 1 },
      { center: [141, 11, -8.5], axis: [0, 0, 0], load: [0, 0, 0], r: 0, width: 6, amp: 0.28, halfLength: 1 },
      { center: [141, -11, 8.5], axis: [0, 0, 0], load: [0, 0, 0], r: 0, width: 6, amp: 0.24, halfLength: 1 },
      { center: [141, -11, -8.5], axis: [0, 0, 0], load: [0, 0, 0], r: 0, width: 6, amp: 0.24, halfLength: 1 },
    ],
  },
};
