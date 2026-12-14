/**
 * Montagem three.js de uma peça cortada (imperativo; o componente React só orquestra).
 *
 * Corte com tampa por stencil (técnica do exemplo webgl_clipping_stencil do three.js):
 *  1. renderOrder 1 — cada subconjunto é desenhado duas vezes, sem cor e sem profundidade, recortado pelo
 *     plano: faces de trás incrementam o stencil, faces da frente decrementam. Para malhas fechadas, o valor
 *     final é ≠ 0 exatamente onde o plano atravessa material (funciona também para a união de corpos que
 *     se sobrepõem, pois cada corpo fechado soma +1 ou 0).
 *  2. renderOrder 2 — a tampa (um retângulo no plano) só pinta onde stencil ≠ 0 e zera o stencil.
 *     O shader da tampa avalia σ(p) de von Mises (mesma função do servidor) e aplica o gradiente de revenido.
 *  3. renderOrder 3 — a superfície externa, recortada, em metal neutro (sem cor de tensão).
 *  4. Arestas vivas finas e, no material removido, linhas fantasma tracejadas (convenção de desenho).
 */
import {
  AlwaysStencilFunc,
  BackSide,
  BufferGeometry,
  DecrementWrapStencilOp,
  DoubleSide,
  EdgesGeometry,
  Float32BufferAttribute,
  FrontSide,
  Group,
  IncrementWrapStencilOp,
  LineBasicMaterial,
  LineDashedMaterial,
  LineLoop,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NotEqualStencilFunc,
  Plane,
  PlaneGeometry,
  ReplaceStencilOp,
  ShaderMaterial,
  Vector3,
  Vector4,
  type WebGLRenderer,
} from 'three';
import type { PartGeometry } from './geometry.ts';
import type { Bounds } from './parts/kernel.ts';
import type { PartSpec } from './parts/types.ts';
import { REVENIDO_GLSL } from './stress/colormap.ts';
import { FIELD_GLSL, padField } from './stress/field.ts';

const CAP_VERTEX = /* glsl */ `
uniform float uX0;
varying vec3 vP;
void main() {
  // A tampa é modelada no plano x = 0 do referencial da peça; a posição x do corte vem do uniforme.
  vP = vec3(uX0, position.y, position.z);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const CAP_FRAGMENT = /* glsl */ `
uniform float uScale;
uniform float uPeak;
varying vec3 vP;
${FIELD_GLSL}
${REVENIDO_GLSL}
void main() {
  float sigma = vonMisesRaw(vP) * uScale;           // MPa
  vec3 col = revenido(sigma / uPeak);
  // Isolinhas a cada 50 MPa (leitura de contorno, como num pós-processador de FEA, sem arco-íris).
  float v = sigma / 50.0;
  float fw = max(fwidth(v), 1e-4);
  float iso = 1.0 - clamp(abs(fract(v - 0.5) - 0.5) / fw, 0.0, 1.0);
  col *= 1.0 - 0.2 * iso;
  gl_FragColor = vec4(col, 1.0); // cores já em sRGB: saída direta, sem tone mapping
}
`;

export interface PieceRig {
  group: Group;
  offset: Vector3;
  delay: number;
}

export class PartRig {
  readonly root = new Group();
  readonly pieces: PieceRig[] = [];
  /** Planos em coordenadas de mundo (atualizados em sync()). */
  readonly plane = new Plane(new Vector3(-1, 0, 0), 0);
  readonly inverse = new Plane(new Vector3(1, 0, 0), 0);
  private readonly localPlane = new Plane(new Vector3(-1, 0, 0), 0);
  private readonly cap: Mesh;
  private readonly frame: Group;
  private readonly capMaterial: ShaderMaterial;
  private readonly disposables: { dispose(): void }[] = [];
  readonly bounds: Bounds;
  /** Amostra de vértices da peça montada (para enquadrar a câmera pela silhueta real). */
  readonly hull: Vector3[] = [];
  x = 0;

  constructor(
    readonly spec: PartSpec,
    geo: PartGeometry,
    fieldScale: number,
  ) {
    const b = geo.bounds;
    this.bounds = b;
    const surface = new MeshStandardMaterial({
      color: spec.surface.color,
      metalness: spec.surface.metalness,
      roughness: spec.surface.roughness,
      envMapIntensity: 1.05,
      clippingPlanes: [this.plane],
      side: FrontSide,
    });
    const stencilBase = () => ({
      colorWrite: false,
      depthWrite: false,
      depthTest: false,
      stencilWrite: true,
      stencilFunc: AlwaysStencilFunc,
      clippingPlanes: [this.plane],
    });
    const back = new MeshBasicMaterial({
      ...stencilBase(),
      side: BackSide,
      stencilFail: IncrementWrapStencilOp,
      stencilZFail: IncrementWrapStencilOp,
      stencilZPass: IncrementWrapStencilOp,
    });
    const front = new MeshBasicMaterial({
      ...stencilBase(),
      side: FrontSide,
      stencilFail: DecrementWrapStencilOp,
      stencilZFail: DecrementWrapStencilOp,
      stencilZPass: DecrementWrapStencilOp,
    });
    const edgeMat = new LineBasicMaterial({
      color: '#1C2126',
      transparent: true,
      opacity: 0.3,
      clippingPlanes: [this.plane],
    });
    const ghostMat = new LineDashedMaterial({
      color: '#59616A',
      dashSize: 4,
      gapSize: 2.5,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      clippingPlanes: [this.inverse],
    });
    this.disposables.push(surface, back, front, edgeMat, ghostMat);

    for (const piece of geo.pieces) {
      const g = new Group();
      const mBack = new Mesh(piece.geometry, back);
      const mFront = new Mesh(piece.geometry, front);
      mBack.renderOrder = 1;
      mFront.renderOrder = 1;
      const mSurf = new Mesh(piece.geometry, surface);
      mSurf.renderOrder = 3;
      const edges = new EdgesGeometry(piece.geometry, 28);
      const lines = new LineSegments(edges, edgeMat);
      lines.renderOrder = 4;
      const ghost = new LineSegments(edges, ghostMat);
      ghost.computeLineDistances();
      ghost.renderOrder = 5;
      g.add(mBack, mFront, mSurf, lines, ghost);
      this.disposables.push(edges);
      const pos = piece.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i += 23) this.hull.push(new Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)));
      this.root.add(g);
      this.pieces.push({ group: g, offset: piece.offset.clone(), delay: piece.delay });
    }

    // Tampa: retângulo no plano y–z (x = 0 local), maior que a seção.
    const pad = 12;
    const h = b.max[1] - b.min[1] + 2 * pad;
    const w = b.max[2] - b.min[2] + 2 * pad;
    const capGeo = new PlaneGeometry(w, h);
    capGeo.rotateY(Math.PI / 2); // normal +x
    capGeo.translate(0, (b.max[1] + b.min[1]) / 2, (b.max[2] + b.min[2]) / 2);
    const field = padField(spec.field);
    this.capMaterial = new ShaderMaterial({
      vertexShader: CAP_VERTEX,
      fragmentShader: CAP_FRAGMENT,
      uniforms: {
        uX0: { value: 0 },
        uScale: { value: fieldScale },
        uPeak: { value: spec.peakMpa },
        uBeamA: { value: field.beams.map((x) => new Vector3(...x.a)) },
        uBeamB: { value: field.beams.map((x) => new Vector3(...x.b)) },
        uBeamN: { value: field.beams.map((x) => new Vector3(...x.n)) },
        uBeamK: { value: field.beams.map((x) => new Vector4(x.k, x.c, x.rho, x.floor)) },
        uBeamT: { value: field.beams.map((x) => new Vector4(x.taper, x.rootFall, x.tipFall, x.dmax)) },
        uBumpC: { value: field.bumps.map((x) => new Vector3(...x.center)) },
        uBumpH: { value: field.bumps.map((x) => new Vector3(...x.axis)) },
        uBumpD: { value: field.bumps.map((x) => new Vector3(...x.load)) },
        uBumpP: { value: field.bumps.map((x) => new Vector4(x.r, x.width, x.amp, x.halfLength)) },
      },
      side: DoubleSide,
      stencilWrite: true,
      stencilRef: 0,
      stencilFunc: NotEqualStencilFunc,
      stencilFail: ReplaceStencilOp,
      stencilZFail: ReplaceStencilOp,
      stencilZPass: ReplaceStencilOp,
    });
    this.cap = new Mesh(capGeo, this.capMaterial);
    this.cap.renderOrder = 2;
    this.cap.onAfterRender = (renderer: WebGLRenderer) => renderer.clearStencil();
    this.root.add(this.cap);
    this.disposables.push(capGeo, this.capMaterial);

    // Quadro do plano de corte (contorno + véu quase transparente).
    this.frame = new Group();
    const fy0 = b.min[1] - 6;
    const fy1 = b.max[1] + 6;
    const fz0 = b.min[2] - 6;
    const fz1 = b.max[2] + 6;
    const loopGeo = new BufferGeometry();
    loopGeo.setAttribute(
      'position',
      new Float32BufferAttribute([0, fy0, fz0, 0, fy1, fz0, 0, fy1, fz1, 0, fy0, fz1], 3),
    );
    const loopMat = new LineBasicMaterial({ color: '#1C2126', transparent: true, opacity: 0.55 });
    const loop = new LineLoop(loopGeo, loopMat);
    loop.renderOrder = 6;
    const veilGeo = new PlaneGeometry(fz1 - fz0, fy1 - fy0);
    veilGeo.rotateY(Math.PI / 2);
    veilGeo.translate(0, (fy0 + fy1) / 2, (fz0 + fz1) / 2);
    const veilMat = new MeshBasicMaterial({
      color: '#1C2126',
      transparent: true,
      opacity: 0.035,
      depthWrite: false,
      side: DoubleSide,
    });
    const veil = new Mesh(veilGeo, veilMat);
    veil.renderOrder = 6;
    this.frame.add(loop, veil);
    this.root.add(this.frame);
    this.disposables.push(loopGeo, loopMat, veilGeo, veilMat);

    this.setCut(spec.defaultX);
  }

  /** Posição do plano de corte (mm, no eixo x da peça). */
  setCut(x: number) {
    this.x = x;
    // Desloca o plano 0,25 mm para dentro do material: evita coincidir com faces planas da peça
    // (x = 0, faces de flange, língua…), o que geraria cintilação no stencil e no recorte.
    const c = Math.min(this.spec.lengthMm - 0.25, Math.max(0.25, x + 0.25));
    this.localPlane.constant = c; // mantém x ≤ c
    this.cap.position.x = c;
    this.capMaterial.uniforms.uX0!.value = c;
    this.frame.position.x = c;
  }

  /** Montagem: p = 0 (explodido) → 1 (montado), com atrasos escalonados por subconjunto. */
  setAssembly(p: number) {
    for (const piece of this.pieces) {
      const local = Math.min(1, Math.max(0, (p - piece.delay) / (1 - piece.delay)));
      const e = 1 - (1 - local) ** 3;
      piece.group.position.copy(piece.offset).multiplyScalar(1 - e);
    }
  }

  /** Atualiza os planos de mundo a partir da matriz da peça (chamar antes de renderizar). */
  sync() {
    this.root.updateMatrixWorld();
    this.plane.copy(this.localPlane).applyMatrix4(this.root.matrixWorld);
    this.inverse.copy(this.plane).negate();
  }

  dispose() {
    this.root.removeFromParent();
    for (const d of this.disposables) d.dispose();
  }
}
