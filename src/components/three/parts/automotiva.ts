/**
 * Manga de eixo dianteira tipo MacPherson (peça-conceito procedural).
 *
 * Coerente com o case "manga-de-eixo-veiculo-eletrico" (src/data/cases.json): carga vertical máxima de 17,6 kN.
 * Material de referência: ferro fundido nodular EN-GJS-500-7 (Rp0,2 ≥ 320 MPa).
 * Pico documentado: 268 MPa de von Mises sob a carga vertical máxima, na concordância do braço de direção
 * com o corpo (o ponto crítico citado no case), margem de 1,19 sobre o escoamento mínimo.
 *
 * Referencial de projeto (mm): x = eixo "vertical" da manga, do pivô inferior (x = 0) ao topo da língua de
 * fixação do amortecedor (x = 240); z = eixo da roda (positivo para fora); y = longitudinal.
 * No fim do arquivo a peça é girada 180° em torno de x para que o lado interno (braços) fique voltado à câmera.
 *
 *  - cubo: flange de quatro lóbulos com furo de rolamento Ø72 e 4 furos Ø13 + bucha do rolamento;
 *  - braço superior e língua de fixação do amortecedor com 2 furos Ø13;
 *  - braço inferior e ressalto do pivô (furo Ø16);
 *  - braço de direção com ressalto do terminal (furo Ø12);
 *  - dois ressaltos de fixação da pinça de freio (furos Ø11, entre centros de 92 mm).
 */
import { perpTo, roundedRect, superellipse, sub } from './kernel.ts';
import type { Bump, PartSpec, Prim, Vec3 } from './types.ts';

const HUB: Vec3 = [100, 0, 0];
const d = 36.77; // posição dos furos do flange a 45° (raio 52 mm)

const prims: Prim[] = [
  // Cubo
  {
    kind: 'plate',
    piece: 'cubo',
    origin: [0, 0, 0],
    u: [1, 0, 0],
    v: [0, 1, 0],
    w0: -24,
    w1: -14,
    outline: superellipse(HUB[0], HUB[1], 62, 3.2),
    holes: [
      { u: HUB[0], v: 0, r: 36 },
      { u: HUB[0] + d, v: d, r: 6.5 },
      { u: HUB[0] - d, v: d, r: 6.5 },
      { u: HUB[0] + d, v: -d, r: 6.5 },
      { u: HUB[0] - d, v: -d, r: 6.5 },
    ],
  },
  { kind: 'ring', piece: 'cubo', center: [HUB[0], 0, -2], axis: [0, 0, 1], ro: 44, ri: 36, halfLength: 16 },

  // Braço superior + língua do amortecedor
  {
    kind: 'sweep',
    piece: 'braco-superior',
    points: [
      [152, 2, -19],
      [172, 3, -24],
      [186, 2, -30],
      [195, 0, -33],
    ],
    up: [0, 0, 1],
    radii: [
      [0, 12, 20],
      [0.6, 11, 17],
      [1, 11, 16],
    ],
    samples: 28,
  },
  { kind: 'sphere', piece: 'braco-superior', center: [154, 2, -20], r: 12 },
  {
    kind: 'plate',
    piece: 'braco-superior',
    origin: [0, 0, 0],
    u: [1, 0, 0],
    v: [0, 0, 1],
    w0: -11,
    w1: 11,
    outline: roundedRect(190, 240, -50, -20, 8),
    holes: [
      { u: 206, v: -35, r: 6.5 },
      { u: 225, v: -35, r: 6.5 },
    ],
  },

  // Braço inferior + ressalto do pivô
  {
    kind: 'sweep',
    piece: 'braco-inferior',
    points: [
      [50, -2, -19],
      [36, -2, -19],
      [26, -1, -16],
      [18, 0, -15],
    ],
    up: [0, 0, 1],
    radii: [
      [0, 10, 17],
      [1, 9, 15],
    ],
    samples: 20,
  },
  { kind: 'sphere', piece: 'braco-inferior', center: [49, -2, -20], r: 12 },
  { kind: 'ring', piece: 'braco-inferior', center: [14, 0, -34], axis: [1, 0, 0], ro: 18, ri: 8, halfLength: 14 },

  // Braço de direção + ressalto do terminal
  {
    kind: 'sweep',
    piece: 'braco-de-direcao',
    points: [
      [88, -50, -19],
      [96, -78, -22],
      [110, -103, -26],
      [122, -119, -28],
    ],
    up: [0, 0, 1],
    radii: [
      [0, 11, 16],
      [0.55, 9, 11.5],
      [1, 8, 9],
    ],
    samples: 32,
  },
  { kind: 'sphere', piece: 'braco-de-direcao', center: [89, -47, -19], r: 11 },
  { kind: 'ring', piece: 'braco-de-direcao', center: [122, -132, -28], axis: [1, 0, 0], ro: 14, ri: 6, halfLength: 11 },

  // Fixação da pinça de freio
  {
    kind: 'sweep',
    piece: 'pinca',
    points: [
      [88, 50, -18],
      [76, 58, -16],
      [64.6, 66.5, -14],
    ],
    up: [0, 0, 1],
    radii: [
      [0, 8, 8],
      [1, 6.5, 6.5],
    ],
    samples: 14,
  },
  {
    kind: 'sweep',
    piece: 'pinca',
    points: [
      [112, 50, -18],
      [124, 58, -16],
      [135.4, 66.5, -14],
    ],
    up: [0, 0, 1],
    radii: [
      [0, 8, 8],
      [1, 6.5, 6.5],
    ],
    samples: 14,
  },
  { kind: 'ring', piece: 'pinca', center: [54, 74, -14], axis: [0, 0, 1], ro: 15, ri: 5.5, halfLength: 11 },
  { kind: 'ring', piece: 'pinca', center: [146, 74, -14], axis: [0, 0, 1], ro: 15, ri: 5.5, halfLength: 11 },
];

const sphereBump = (center: Vec3, width: number, amp: number): Bump => ({
  center,
  axis: [0, 0, 0],
  load: [0, 0, 0],
  r: 0,
  width,
  amp,
  halfLength: 1,
});
const holeBump = (center: Vec3, axis: Vec3, load: Vec3, r: number, width: number, amp: number, halfLength: number): Bump => ({
  center,
  axis,
  load,
  r,
  width,
  amp,
  halfLength,
});

const upperA: Vec3 = [152, 0, -19];
const upperB: Vec3 = [222, 0, -35];
const lowerA: Vec3 = [50, -2, -19];
const lowerB: Vec3 = [14, 0, -34];
const steerA: Vec3 = [88, -50, -19];
const steerB: Vec3 = [122, -132, -28];

const design: PartSpec = {
  sector: 'automotiva',
  sectorLabel: 'Automotiva',
  name: 'Manga de eixo dianteira',
  material: 'ferro fundido nodular EN-GJS-500-7',
  loadCase: 'carga vertical máxima de 17,6 kN no centro da roda',
  envelopeMm: 240,
  lengthMm: 240,
  defaultX: 96,
  peakMpa: 268,
  peakLocation: 'na concordância do braço de direção com o corpo da manga',
  surface: { color: '#a3a7ab', metalness: 0.62, roughness: 0.5 },
  viewDir: [0.42, 0.3, 0.86],
  pieces: [
    { id: 'cubo', offset: [0, 0, 44], delay: 0 },
    { id: 'braco-superior', offset: [40, 0, 0], delay: 0.1 },
    { id: 'braco-inferior', offset: [-40, 0, 0], delay: 0.14 },
    { id: 'braco-de-direcao', offset: [0, -40, 0], delay: 0.22 },
    { id: 'pinca', offset: [0, 40, 0], delay: 0.28 },
  ],
  prims,
  field: {
    beams: [
      // Braços entre o cubo (momento máximo) e os apoios (amortecedor e pivô, momento → 0).
      { a: upperA, b: upperB, n: perpTo([0, 0, 1], sub(upperB, upperA)), k: 1, c: 12, rho: 20, floor: 0.08, taper: 0.35, rootFall: 10, tipFall: 8, dmax: 14 },
      { a: lowerA, b: lowerB, n: perpTo([0, 0, 1], sub(lowerB, lowerA)), k: 0.8, c: 10, rho: 18, floor: 0.08, taper: 0.3, rootFall: 8, tipFall: 6, dmax: 12 },
      // Braço de direção em balanço: força do terminal em z.
      { a: steerA, b: steerB, n: perpTo([0, 0, 1], sub(steerB, steerA)), k: 1, c: 9, rho: 16, floor: 0.06, taper: 0.7, rootFall: 8, tipFall: 6, dmax: 11 },
    ],
    bumps: [
      sphereBump([89, -47, -19], 9, 0.55),
      sphereBump([154, 2, -20], 9, 0.42),
      sphereBump([49, -2, -20], 8, 0.35),
      holeBump([HUB[0], 0, -5], [0, 0, 1], [1, 0, 0], 36, 5, 0.28, 20),
      holeBump([14, 0, -34], [1, 0, 0], [0, 0, 1], 8, 3, 0.45, 13),
      holeBump([206, 0, -35], [0, 1, 0], [1, 0, 0], 6.5, 2.5, 0.38, 11),
      holeBump([225, 0, -35], [0, 1, 0], [1, 0, 0], 6.5, 2.5, 0.26, 11),
      holeBump([54, 74, -14], [0, 0, 1], [1, 0, 0], 5.5, 2.2, 0.3, 11),
      holeBump([146, 74, -14], [0, 0, 1], [1, 0, 0], 5.5, 2.2, 0.3, 11),
      holeBump([122, -132, -28], [1, 0, 0], [0, 0, 1], 6, 2.5, 0.32, 11),
      holeBump([HUB[0] + d, d, -19], [0, 0, 1], [1, 0, 0], 6.5, 2, 0.12, 5),
      holeBump([HUB[0] - d, d, -19], [0, 0, 1], [1, 0, 0], 6.5, 2, 0.12, 5),
      holeBump([HUB[0] + d, -d, -19], [0, 0, 1], [1, 0, 0], 6.5, 2, 0.12, 5),
      holeBump([HUB[0] - d, -d, -19], [0, 0, 1], [1, 0, 0], 6.5, 2, 0.12, 5),
    ],
  },
};

/* Rotação de 180° em torno de x: (x, y, z) → (x, −y, −z). Rotação própria: perfis e furos se preservam. */
const R = (v: Vec3): Vec3 => [v[0], -v[1], -v[2]];

function rotate(spec: PartSpec): PartSpec {
  return {
    ...spec,
    pieces: spec.pieces.map((p) => ({ ...p, offset: R(p.offset) })),
    prims: spec.prims.map((p): Prim => {
      switch (p.kind) {
        case 'plate':
          return { ...p, origin: R(p.origin), u: R(p.u), v: R(p.v) };
        case 'ring':
          return { ...p, center: R(p.center), axis: R(p.axis) };
        case 'sweep':
          return { ...p, points: p.points.map(R), up: R(p.up) };
        case 'sphere':
          return { ...p, center: R(p.center) };
      }
    }),
    field: {
      beams: spec.field.beams.map((b) => ({ ...b, a: R(b.a), b: R(b.b), n: R(b.n) })),
      bumps: spec.field.bumps.map((b) => ({ ...b, center: R(b.center), axis: R(b.axis), load: R(b.load) })),
    },
  };
}

export const automotiva: PartSpec = rotate(design);
