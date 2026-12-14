/**
 * Campo de tensão de von Mises: função determinística da posição 3D (mm → MPa).
 *
 * σ(p) = escala · ( √Σ σ_viga(p)²  +  Σ σ_concentração(p) )
 *
 *  σ_viga = k · w(p) · [ (1 − taper·t) · min(|q·n|, dmax) / c  +  floor ]
 *    t       posição ao longo do caminho de carga (0 na raiz, 1 no ponto de carga) → momento decrescente
 *    |q·n|   distância à linha neutra na direção de flexão → σ = M·y / I
 *    taper   quanto o momento cai ao longo do trecho, já descontada a redução de seção
 *            (peça otimizada ≈ tensão quase uniforme, como num projeto "fully stressed")
 *    w       peso de influência: perpendicular (rho) e antes/depois do trecho (rootFall, tipFall)
 *
 *  σ_concentração = amp · exp(−((r − R)/largura)² − (a/meioComprimento)⁴) · (1 − 0,65·(r̂·carga)²)
 *    furo: pico na borda, a 90° da direção da carga (seção líquida, Kt de furo carregado)
 *    concordância: R = 0, sem eixo nem carga → gaussiana esférica
 *
 * Sem números aleatórios. A MESMA fórmula está em GLSL (FIELD_GLSL abaixo); qualquer alteração
 * precisa ser feita nos dois lugares. A escala é calculada no servidor para que o pico da peça
 * coincida com `peakMpa` (412 MPa no suporte, igual ao case em destaque).
 */
import type { Beam, Bump, StressField, Vec3 } from '../parts/types.ts';

export const MAX_BEAMS = 4;
export const MAX_BUMPS = 16;

const PAD_BEAM: Beam = {
  a: [0, 0, 0],
  b: [1, 0, 0],
  n: [0, 1, 0],
  k: 0,
  c: 1,
  rho: 1,
  floor: 0,
  taper: 0,
  rootFall: 1,
  tipFall: 1,
  dmax: 1,
};
const PAD_BUMP: Bump = { center: [0, 0, 0], axis: [0, 0, 0], load: [0, 0, 0], r: 0, width: 1, amp: 0, halfLength: 1 };

/** Preenche até o máximo fixo do shader (entradas vazias contribuem com zero). */
export function padField(field: StressField): { beams: Beam[]; bumps: Bump[] } {
  if (field.beams.length > MAX_BEAMS || field.bumps.length > MAX_BUMPS) {
    throw new Error('Campo de tensões excede o limite do shader');
  }
  return {
    beams: [...field.beams, ...Array(MAX_BEAMS - field.beams.length).fill(PAD_BEAM)],
    bumps: [...field.bumps, ...Array(MAX_BUMPS - field.bumps.length).fill(PAD_BUMP)],
  };
}

/** Valor bruto (adimensional). Multiplique pela escala da peça para obter MPa. */
export function vonMisesRaw(field: StressField, p: Vec3): number {
  let sumSq = 0;
  for (const bm of field.beams) {
    const abx = bm.b[0] - bm.a[0];
    const aby = bm.b[1] - bm.a[1];
    const abz = bm.b[2] - bm.a[2];
    const L = Math.max(Math.hypot(abx, aby, abz), 1e-3);
    const ux = abx / L;
    const uy = aby / L;
    const uz = abz / L;
    const apx = p[0] - bm.a[0];
    const apy = p[1] - bm.a[1];
    const apz = p[2] - bm.a[2];
    const s = apx * ux + apy * uy + apz * uz;
    const t = Math.min(1, Math.max(0, s / L));
    const qx = apx - ux * s;
    const qy = apy - uy * s;
    const qz = apz - uz * s;
    const d = Math.min(Math.abs(qx * bm.n[0] + qy * bm.n[1] + qz * bm.n[2]), bm.dmax);
    let w = Math.exp(-(qx * qx + qy * qy + qz * qz) / (bm.rho * bm.rho));
    const behind = Math.min(s, 0) / bm.rootFall;
    const beyond = Math.max(s - L, 0) / bm.tipFall;
    w *= Math.exp(-(behind * behind + beyond * beyond));
    const m = 1 - bm.taper * t;
    const si = bm.k * w * ((m * d) / bm.c + bm.floor);
    sumSq += si * si;
  }
  let sigma = Math.sqrt(sumSq);
  for (const bp of field.bumps) {
    const vx = p[0] - bp.center[0];
    const vy = p[1] - bp.center[1];
    const vz = p[2] - bp.center[2];
    const a = vx * bp.axis[0] + vy * bp.axis[1] + vz * bp.axis[2];
    const rx = vx - bp.axis[0] * a;
    const ry = vy - bp.axis[1] * a;
    const rz = vz - bp.axis[2] * a;
    const r = Math.hypot(rx, ry, rz);
    const g = (r - bp.r) / bp.width;
    const ax = a / bp.halfLength;
    const ax2 = ax * ax;
    const inv = 1 / Math.max(r, 1e-4);
    const dl = (rx * bp.load[0] + ry * bp.load[1] + rz * bp.load[2]) * inv;
    const ang = 1 - 0.65 * dl * dl;
    sigma += bp.amp * Math.exp(-g * g - ax2 * ax2) * ang;
  }
  return sigma;
}

/** GLSL equivalente a `vonMisesRaw` (mesma ordem de operações). */
export const FIELD_GLSL = /* glsl */ `
#define MAX_BEAMS ${MAX_BEAMS}
#define MAX_BUMPS ${MAX_BUMPS}
uniform vec3 uBeamA[MAX_BEAMS];
uniform vec3 uBeamB[MAX_BEAMS];
uniform vec3 uBeamN[MAX_BEAMS];
uniform vec4 uBeamK[MAX_BEAMS]; // k, c, rho, floor
uniform vec4 uBeamT[MAX_BEAMS]; // taper, rootFall, tipFall, dmax
uniform vec3 uBumpC[MAX_BUMPS];
uniform vec3 uBumpH[MAX_BUMPS];
uniform vec3 uBumpD[MAX_BUMPS];
uniform vec4 uBumpP[MAX_BUMPS]; // r, width, amp, halfLength

float vonMisesRaw(vec3 p) {
  float sumSq = 0.0;
  for (int i = 0; i < MAX_BEAMS; i++) {
    vec3 ab = uBeamB[i] - uBeamA[i];
    float L = max(length(ab), 1e-3);
    vec3 u = ab / L;
    vec3 ap = p - uBeamA[i];
    float s = dot(ap, u);
    float t = clamp(s / L, 0.0, 1.0);
    vec3 q = ap - u * s;
    float d = min(abs(dot(q, uBeamN[i])), uBeamT[i].w);
    float rho = uBeamK[i].z;
    float w = exp(-dot(q, q) / (rho * rho));
    float behind = min(s, 0.0) / uBeamT[i].y;
    float beyond = max(s - L, 0.0) / uBeamT[i].z;
    w *= exp(-(behind * behind + beyond * beyond));
    float m = 1.0 - uBeamT[i].x * t;
    float si = uBeamK[i].x * w * (m * d / uBeamK[i].y + uBeamK[i].w);
    sumSq += si * si;
  }
  float sigma = sqrt(sumSq);
  for (int j = 0; j < MAX_BUMPS; j++) {
    vec3 v = p - uBumpC[j];
    float a = dot(v, uBumpH[j]);
    vec3 rv = v - uBumpH[j] * a;
    float r = length(rv);
    float g = (r - uBumpP[j].x) / uBumpP[j].y;
    float ax = a / uBumpP[j].w;
    float ax2 = ax * ax;
    float dl = dot(rv, uBumpD[j]) / max(r, 1e-4);
    float ang = 1.0 - 0.65 * dl * dl;
    sigma += uBumpP[j].z * exp(-g * g - ax2 * ax2) * ang;
  }
  return sigma;
}
`;
