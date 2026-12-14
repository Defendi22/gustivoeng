/**
 * Geometria 3D das peças do hero (chunk carregado sob demanda: three.js não entra no JS inicial).
 *
 * PONTO DE TROCA — modelo real:
 *   `getPartGeometry(sector)` é o único ponto que o visualizador usa para obter malhas. Hoje ele gera as
 *   peças proceduralmente a partir de parts/*.ts. Quando a Gustivo entregar o STEP:
 *     1. converter STEP → glTF (malha estanque por corpo/subconjunto; uma malha por "piece" para a montagem),
 *        comprimir com Draco ou Meshopt (≤ 1,5 MB) e salvar em src/assets/models/<setor>.glb;
 *     2. aqui, carregar com GLTFLoader + DRACOLoader/MeshoptDecoder (import dinâmico, já assíncrono) e
 *        devolver as mesmas `pieces` (geometria em mm, no referencial do corte: x = eixo do plano);
 *     3. trocar a função de campo: exportar o resultado da simulação (tensão nodal de von Mises), reamostrar
 *        numa grade 3D e enviar como Data3DTexture; no shader da tampa, `vonMisesRaw(p)` vira uma leitura
 *        `texture(uStress, (p - uMin) / uSize)`; no servidor, a mesma grade alimenta a tabela de σ máx por seção.
 *   As malhas precisam continuar fechadas (estanques): a tampa do corte usa contagem no stencil buffer.
 */
import {
  BufferAttribute,
  BufferGeometry,
  ExtrudeGeometry,
  Matrix4,
  Path,
  Shape,
  SphereGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cross, norm, perpTo, plateW, primBounds, sampleSweep, unionBounds, type Bounds } from './parts/kernel.ts';
import { getPartSpec } from './parts/index.ts';
import type { PlatePrim, Prim, RingPrim, Sector, SweepPrim } from './parts/types.ts';

export type Detail = 'high' | 'low';

export interface PieceGeometry {
  id: string;
  geometry: BufferGeometry;
  offset: Vector3;
  delay: number;
}

export interface PartGeometry {
  sector: Sector;
  pieces: PieceGeometry[];
  bounds: Bounds;
}

/* ------------------------------------------------------------------ construtores */

/** Acumula triângulos (não indexados) com normais por vértice. */
class TriBuilder {
  pos: number[] = [];
  nor: number[] = [];
  tri(a: number[], b: number[], c: number[], na: number[], nb: number[], nc: number[]) {
    this.pos.push(...a, ...b, ...c);
    this.nor.push(...na, ...nb, ...nc);
  }
  quad(a: number[], b: number[], c: number[], d: number[], na: number[], nb: number[], nc: number[], nd: number[]) {
    this.tri(a, b, c, na, nb, nc);
    this.tri(a, c, d, na, nc, nd);
  }
  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    return g;
  }
}

function plateGeometry(prim: PlatePrim, detail: Detail): BufferGeometry {
  const shape = new Shape();
  prim.outline.forEach(([u, v], i) => (i ? shape.lineTo(u, v) : shape.moveTo(u, v)));
  shape.closePath();
  for (const h of prim.holes) {
    const path = new Path();
    path.absarc(h.u, h.v, h.r, 0, Math.PI * 2, true);
    shape.holes.push(path);
  }
  const g = new ExtrudeGeometry(shape, {
    depth: prim.w1 - prim.w0,
    bevelEnabled: false,
    curveSegments: detail === 'high' ? 28 : 16,
  });
  const W = plateW(prim);
  const m = new Matrix4().makeBasis(new Vector3(...prim.u), new Vector3(...prim.v), new Vector3(...W));
  m.setPosition(
    prim.origin[0] + W[0] * prim.w0,
    prim.origin[1] + W[1] * prim.w0,
    prim.origin[2] + W[2] * prim.w0,
  );
  g.applyMatrix4(m);
  g.deleteAttribute('uv');
  return g;
}

function ringGeometry(prim: RingPrim, detail: Detail): BufferGeometry {
  const seg = detail === 'high' ? 44 : 24;
  const ax = norm(prim.axis);
  const e1 = perpTo(Math.abs(ax[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], ax);
  const e2 = cross(ax, e1);
  const c = prim.center;
  const h = prim.halfLength;
  const at = (r: number, a: number, s: number) => {
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    return [0, 1, 2].map((k) => c[k]! + r * (ca * e1[k]! + sa * e2[k]!) + s * ax[k]!);
  };
  const radial = (a: number, sign: number) => [0, 1, 2].map((k) => sign * (Math.cos(a) * e1[k]! + Math.sin(a) * e2[k]!));
  const axN = (sign: number) => [sign * ax[0], sign * ax[1], sign * ax[2]];
  const tb = new TriBuilder();
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2;
    const a1 = ((i + 1) / seg) * Math.PI * 2;
    // parede externa
    tb.quad(at(prim.ro, a0, -h), at(prim.ro, a1, -h), at(prim.ro, a1, h), at(prim.ro, a0, h), radial(a0, 1), radial(a1, 1), radial(a1, 1), radial(a0, 1));
    if (prim.ri > 0) {
      // parede interna (furo), normais para dentro do furo
      tb.quad(at(prim.ri, a0, h), at(prim.ri, a1, h), at(prim.ri, a1, -h), at(prim.ri, a0, -h), radial(a0, -1), radial(a1, -1), radial(a1, -1), radial(a0, -1));
      // faces anulares
      tb.quad(at(prim.ri, a0, h), at(prim.ro, a0, h), at(prim.ro, a1, h), at(prim.ri, a1, h), axN(1), axN(1), axN(1), axN(1));
      tb.quad(at(prim.ri, a1, -h), at(prim.ro, a1, -h), at(prim.ro, a0, -h), at(prim.ri, a0, -h), axN(-1), axN(-1), axN(-1), axN(-1));
    } else {
      tb.tri(at(0, 0, h), at(prim.ro, a0, h), at(prim.ro, a1, h), axN(1), axN(1), axN(1));
      tb.tri(at(0, 0, -h), at(prim.ro, a1, -h), at(prim.ro, a0, -h), axN(-1), axN(-1), axN(-1));
    }
  }
  return tb.build();
}

function sweepGeometry(prim: SweepPrim, detail: Detail): BufferGeometry {
  const s = sampleSweep(prim);
  const seg = detail === 'high' ? 24 : 14;
  const N = s.p.length;
  const ring: number[][][] = [];
  const rnor: number[][][] = [];
  for (let i = 0; i < N; i++) {
    const pts: number[][] = [];
    const nrs: number[][] = [];
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      pts.push([0, 1, 2].map((k) => s.p[i]![k]! + s.rn[i]! * ca * s.n[i]![k]! + s.rb[i]! * sa * s.b[i]![k]!));
      // normal da elipse: gradiente (cos/rn, sen/rb)
      const nn = [0, 1, 2].map((k) => (ca / s.rn[i]!) * s.n[i]![k]! + (sa / s.rb[i]!) * s.b[i]![k]!);
      const l = Math.hypot(nn[0]!, nn[1]!, nn[2]!) || 1;
      nrs.push(nn.map((v) => v / l));
    }
    ring.push(pts);
    rnor.push(nrs);
  }
  const tb = new TriBuilder();
  for (let i = 0; i < N - 1; i++) {
    for (let j = 0; j < seg; j++) {
      // ordem anti-horária vista de fora: (ângulo +) × (tangente) aponta para fora
      tb.quad(ring[i]![j]!, ring[i]![j + 1]!, ring[i + 1]![j + 1]!, ring[i + 1]![j]!, rnor[i]![j]!, rnor[i]![j + 1]!, rnor[i + 1]![j + 1]!, rnor[i + 1]![j]!);
    }
  }
  // Tampas planas nas extremidades (malha fechada para a contagem no stencil).
  const capAt = (i: number, sign: number) => {
    const c = [...s.p[i]!];
    const n = s.t[i]!.map((v) => v * sign);
    for (let j = 0; j < seg; j++) {
      if (sign > 0) tb.tri(c, ring[i]![j]!, ring[i]![j + 1]!, n, n, n);
      else tb.tri(c, ring[i]![j + 1]!, ring[i]![j]!, n, n, n);
    }
  };
  capAt(0, -1);
  capAt(N - 1, 1);
  return tb.build();
}

function primGeometry(prim: Prim, detail: Detail): BufferGeometry {
  switch (prim.kind) {
    case 'plate':
      return plateGeometry(prim, detail);
    case 'ring':
      return ringGeometry(prim, detail);
    case 'sweep':
      return sweepGeometry(prim, detail);
    case 'sphere': {
      const g = new SphereGeometry(prim.r, detail === 'high' ? 28 : 16, detail === 'high' ? 18 : 10).toNonIndexed();
      g.deleteAttribute('uv');
      g.translate(prim.center[0], prim.center[1], prim.center[2]);
      return g;
    }
  }
}

/* ------------------------------------------------------------------ ponto de troca */

const cache = new Map<string, Promise<PartGeometry>>();

/**
 * Geometria da peça do setor, já dividida em subconjuntos para a montagem.
 * Assíncrona de propósito: a versão com GLB real usa o mesmo contrato.
 */
export function getPartGeometry(sector: Sector, detail: Detail = 'high'): Promise<PartGeometry> {
  const key = `${sector}:${detail}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const job = Promise.resolve().then(() => {
    const spec = getPartSpec(sector);
    const pieces = spec.pieces.map((piece) => {
      const geoms = spec.prims.filter((p) => p.piece === piece.id).map((p) => primGeometry(p, detail));
      const geometry = mergeGeometries(geoms, false);
      if (!geometry) throw new Error(`Falha ao unir a geometria de ${piece.id}`);
      geoms.forEach((g) => g.dispose());
      geometry.computeBoundingSphere();
      return { id: piece.id, geometry, offset: new Vector3(...piece.offset), delay: piece.delay };
    });
    return { sector, pieces, bounds: unionBounds(spec.prims.map(primBounds)) };
  });
  cache.set(key, job);
  return job;
}
