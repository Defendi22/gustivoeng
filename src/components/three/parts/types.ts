/**
 * Tipos das peças do hero (PLAN.md §4.2).
 *
 * Tudo aqui é TypeScript puro (sem three.js): o mesmo descritor serve
 *  - ao servidor (Astro), que calcula a tabela de tensões e desenha o pôster SVG;
 *  - ao chunk 3D (carregado sob demanda), que gera as malhas e o shader.
 *
 * Unidades: milímetros. Eixo do plano de corte = x local da peça (0 → lengthMm).
 */

export type Sector = 'automotiva' | 'aeroespacial';
export type Vec3 = readonly [number, number, number];
export type Vec2 = readonly [number, number];

/** Placa extrudada: perfil 2D (u, v) com furos circulares, extrudada ao longo de W = U × V. */
export interface PlatePrim {
  kind: 'plate';
  piece: string;
  origin: Vec3;
  u: Vec3;
  v: Vec3;
  /** Espessura: de w0 a w1 ao longo de W (mm). */
  w0: number;
  w1: number;
  outline: Vec2[];
  holes: { u: number; v: number; r: number }[];
}

/** Varredura (tubo orgânico) ao longo de uma Catmull-Rom, com seção elíptica variável. */
export interface SweepPrim {
  kind: 'sweep';
  piece: string;
  points: Vec3[];
  /** Vetor de referência para o referencial (define a orientação da elipse). */
  up: Vec3;
  /** Quadros-chave [t (0–1 por comprimento de arco), raio na normal, raio na binormal]. */
  radii: [number, number, number][];
  samples?: number;
}

/** Bucha / ressalto cilíndrico com furo passante (ri = 0 → cilindro maciço). */
export interface RingPrim {
  kind: 'ring';
  piece: string;
  center: Vec3;
  axis: Vec3;
  ro: number;
  ri: number;
  halfLength: number;
}

/** Nó orgânico (concordância entre barras). */
export interface SpherePrim {
  kind: 'sphere';
  piece: string;
  center: Vec3;
  r: number;
}

export type Prim = PlatePrim | SweepPrim | RingPrim | SpherePrim;

/**
 * Trecho de caminho de carga tratado como viga:
 * σ_flexão = k · (1 − taper·t) · min(|q·n|, dmax) / c, com t ∈ [0,1] da raiz (a) até o ponto de carga (b).
 * (momento decrescente ao longo do caminho × distância à linha neutra)
 */
export interface Beam {
  a: Vec3;
  b: Vec3;
  /** Direção de flexão (perpendicular à linha neutra). */
  n: Vec3;
  k: number;
  /** Distância da fibra de referência (mm). */
  c: number;
  /** Raio de influência perpendicular ao eixo (mm). */
  rho: number;
  /** Parcela de membrana/cisalhamento (adimensional). */
  floor: number;
  taper: number;
  /** Decaimento antes da raiz e depois do ponto de carga (mm). */
  rootFall: number;
  tipFall: number;
  dmax: number;
}

/**
 * Concentração de tensão (furo ou concordância). Para furos: axis = eixo do furo, load = direção da carga
 * (pico a 90° da carga, na seção líquida). Para concordâncias: axis = load = 0 e r = 0 (gaussiana esférica).
 */
export interface Bump {
  center: Vec3;
  axis: Vec3;
  load: Vec3;
  r: number;
  width: number;
  amp: number;
  halfLength: number;
}

export interface StressField {
  beams: Beam[];
  bumps: Bump[];
}

export interface PieceSpec {
  id: string;
  /** Deslocamento de montagem (mm): de onde a subpeça chega na entrada. */
  offset: Vec3;
  /** Atraso relativo na montagem (0–1 do tempo total). */
  delay: number;
}

export interface PartSpec {
  sector: Sector;
  /** Rótulo do botão de setor. */
  sectorLabel: string;
  name: string;
  material: string;
  loadCase: string;
  /** Maior dimensão do envelope (mm), conferida contra os limites geométricos. */
  envelopeMm: number;
  /** Comprimento ao longo do eixo de corte (mm). */
  lengthMm: number;
  defaultX: number;
  /** Tensão de von Mises máxima no caso de carga (MPa). O campo é escalado para esse pico. */
  peakMpa: number;
  peakLocation: string;
  /** Aparência externa (metal neutro, sem cor de tensão). */
  surface: { color: string; metalness: number; roughness: number };
  /** Direção da câmera (do alvo para a câmera), no referencial da peça. */
  viewDir: Vec3;
  pieces: PieceSpec[];
  prims: Prim[];
  field: StressField;
}
