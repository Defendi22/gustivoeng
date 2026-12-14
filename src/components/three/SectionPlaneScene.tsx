/**
 * Cena 3D do plano de corte (PLAN.md §4.2). Este módulo e tudo o que ele importa (three, fiber) formam um
 * chunk separado, carregado por import dinâmico depois do LCP (ver HeroViewer.tsx).
 *
 * - frameloop "demand": só renderiza quando algo muda (arrasto, troca de setor, entrada);
 * - sem pós-processamento; ambiente RoomEnvironment pré-filtrado uma vez (PMREM);
 * - DPR limitado em telas pequenas/ponteiro grosso (prop lowPower).
 */
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { NeutralToneMapping, PMREMGenerator, Vector3, type PerspectiveCamera } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getPartGeometry } from './geometry.ts';
import { getPartSpec } from './parts/index.ts';
import type { Sector } from './parts/types.ts';
import { PartRig } from './rig.ts';

export interface ViewerLayout {
  sector: Sector;
  width: number;
  height: number;
  /** Posição horizontal (px) de cada milímetro do eixo de corte, na base do quadro do plano (z central). */
  axisPx: number[];
  /** Ponto (px) no topo do quadro do plano, para a cota de leitura. */
  label: { x: number; y: number };
}

export interface SceneProps {
  sector: Sector;
  cuts: Record<Sector, number>;
  scales: Record<Sector, number>;
  lowPower: boolean;
  /** Áreas reservadas às sobreposições HTML (px). */
  safe: { top: number; right: number; bottom: number; left: number };
  onReady: () => void;
  onLayout: (layout: ViewerLayout) => void;
}

const ENTRANCE_MS = 1100;
const OUT_MS = 220;
const IN_MS = 380; // troca de setor: 220 + 380 = 600 ms

type Anim = { kind: 'assemble' | 'out' | 'in'; start: number; duration: number } | null;

function Stage({ sector, cuts, scales, lowPower, safe, onReady, onLayout }: SceneProps) {
  const { gl, scene, camera, size, invalidate } = useThree();
  const rigs = useRef(new Map<Sector, PartRig>());
  const shown = useRef<Sector | null>(null);
  const target = useRef<Sector>(sector);
  const anim = useRef<Anim>(null);
  const frames = useRef(0);
  const readySent = useRef(false);
  const props = useRef({ cuts, safe, onLayout, onReady, size });
  props.current = { cuts, safe, onLayout, onReady, size };

  const loadRig = async (s: Sector): Promise<PartRig> => {
    const hit = rigs.current.get(s);
    if (hit) return hit;
    const geo = await getPartGeometry(s, lowPower ? 'low' : 'high');
    const again = rigs.current.get(s);
    if (again) return again;
    const rig = new PartRig(getPartSpec(s), geo, scales[s]);
    rigs.current.set(s, rig);
    return rig;
  };

  /** Enquadra a peça dentro da área livre e informa as posições de tela para as sobreposições HTML. */
  const fitAndReport = () => {
    const s = shown.current;
    if (!s) return;
    const rig = rigs.current.get(s)!;
    const cam = camera as PerspectiveCamera;
    const spec = rig.spec;
    const { width: w, height: h } = props.current.size;
    if (!w || !h) return;
    const safeArea = props.current.safe;
    const bmin = new Vector3(...rig.bounds.min);
    const bmax = new Vector3(...rig.bounds.max);
    const center = bmin.clone().add(bmax).multiplyScalar(0.5);
    const dir = new Vector3(...spec.viewDir).normalize();
    cam.clearViewOffset();
    cam.aspect = w / h;
    cam.fov = 24;
    cam.near = 5;
    cam.far = 6000;
    const corners = rig.hull;
    const availX = (2 * (w - safeArea.left - safeArea.right)) / w;
    const availY = (2 * (h - safeArea.top - safeArea.bottom)) / h;
    let d = 700;
    let ext = { x0: 0, x1: 0, y0: 0, y1: 0 };
    for (let i = 0; i < 4; i++) {
      cam.position.copy(center).addScaledVector(dir, d);
      cam.up.set(0, 1, 0);
      cam.lookAt(center);
      cam.updateMatrixWorld();
      cam.updateProjectionMatrix();
      ext = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
      for (const c of corners) {
        const p = c.clone().project(cam);
        ext.x0 = Math.min(ext.x0, p.x);
        ext.x1 = Math.max(ext.x1, p.x);
        ext.y0 = Math.min(ext.y0, p.y);
        ext.y1 = Math.max(ext.y1, p.y);
      }
      d *= Math.max((ext.x1 - ext.x0) / availX, (ext.y1 - ext.y0) / availY);
    }
    const cx = (ext.x0 + ext.x1) / 2;
    const cy = (ext.y0 + ext.y1) / 2;
    const dcx = ((safeArea.left + (w - safeArea.right)) / w) - 1;
    const dcy = 1 - ((safeArea.top + (h - safeArea.bottom)) / h);
    cam.setViewOffset(w, h, ((cx - dcx) * w) / 2, (-(cy - dcy) * h) / 2, w, h);
    cam.updateProjectionMatrix();
    report();
    invalidate();
  };

  const report = () => {
    const s = shown.current;
    if (!s) return;
    const rig = rigs.current.get(s)!;
    const cam = camera as PerspectiveCamera;
    const b = rig.bounds;
    const { width: w, height: h } = props.current.size;
    const toPx = (v: Vector3) => {
      v.project(cam);
      return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
    };
    const axisPx: number[] = [];
    const zc = (b.min[2] + b.max[2]) / 2;
    for (let x = 0; x <= rig.spec.lengthMm; x++) axisPx.push(toPx(new Vector3(x, b.min[1] - 6, zc)).x);
    const label = toPx(new Vector3(rig.x, b.max[1] + 6, (b.min[2] + b.max[2]) / 2));
    props.current.onLayout({ sector: s, width: w, height: h, axisPx, label });
  };

  // Ambiente, tone mapping neutro (cinzas fiéis) e recorte local.
  useEffect(() => {
    gl.localClippingEnabled = true;
    gl.toneMapping = NeutralToneMapping;
    const pmrem = new PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.95;
    pmrem.dispose();
    room.dispose();
    return () => {
      scene.environment = null;
      env.dispose();
      for (const rig of rigs.current.values()) rig.dispose();
      rigs.current.clear();
    };
  }, [gl, scene]);

  // Primeira peça + entrada orquestrada.
  useEffect(() => {
    let alive = true;
    loadRig(target.current).then((rig) => {
      if (!alive) return;
      shown.current = target.current;
      rig.setCut(props.current.cuts[target.current]);
      rig.setAssembly(0);
      scene.add(rig.root);
      fitAndReport();
      anim.current = { kind: 'assemble', start: performance.now(), duration: ENTRANCE_MS };
      invalidate();
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Troca de setor: desmonta (220 ms) → troca → monta (380 ms).
  useEffect(() => {
    target.current = sector;
    if (!shown.current || shown.current === sector) return;
    void loadRig(sector);
    anim.current = { kind: 'out', start: performance.now(), duration: OUT_MS };
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sector]);

  // Plano de corte.
  useEffect(() => {
    for (const [s, rig] of rigs.current) rig.setCut(cuts[s]);
    report();
    invalidate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cuts.automotiva, cuts.aeroespacial]);

  // Redimensionamento e mudanças da área livre.
  useEffect(() => {
    fitAndReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.width, size.height, safe.top, safe.right, safe.bottom, safe.left]);

  useFrame(() => {
    const s = shown.current;
    if (!s) return;
    let rig = rigs.current.get(s)!;
    const a = anim.current;
    if (a) {
      const t = Math.min(1, (performance.now() - a.start) / a.duration);
      if (a.kind === 'assemble' || a.kind === 'in') {
        rig.setAssembly(a.kind === 'in' ? 0.25 + 0.75 * t : t);
        rig.root.scale.setScalar(a.kind === 'in' ? 0.94 + 0.06 * (1 - (1 - t) ** 3) : 1);
        if (t >= 1) anim.current = null;
      } else {
        // desmontagem acelerada da peça atual
        rig.setAssembly(1 - 0.75 * t * t);
        rig.root.scale.setScalar(1 - 0.06 * t * t);
        const next = rigs.current.get(target.current);
        if (t >= 1 && next) {
          rig.root.removeFromParent();
          rig.root.scale.setScalar(1);
          rig.setAssembly(1);
          rig = next;
          shown.current = target.current;
          rig.setCut(props.current.cuts[target.current]);
          rig.setAssembly(0.25);
          rig.root.scale.setScalar(0.94);
          scene.add(rig.root);
          fitAndReport();
          anim.current = { kind: 'in', start: performance.now(), duration: IN_MS };
        }
      }
      invalidate();
    }
    rig.sync();
    frames.current++;
    if (frames.current === 2 && !readySent.current) {
      readySent.current = true;
      props.current.onReady();
    }
  });

  return (
    <>
      <directionalLight position={[180, 320, 260]} intensity={1.5} />
      <directionalLight position={[-260, 80, -120]} intensity={0.35} />
    </>
  );
}

export default function SectionPlaneScene(props: SceneProps) {
  return (
    <Canvas
      frameloop="demand"
      dpr={props.lowPower ? [1, 1.5] : [1, 2]}
      gl={{ antialias: true, alpha: true, stencil: true, powerPreference: 'high-performance' }}
      camera={{ fov: 24, near: 5, far: 6000, position: [0, 0, 700], manual: true }}
      style={{ touchAction: 'pan-y' }}
      aria-hidden="true"
      onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
    >
      <Stage {...props} />
    </Canvas>
  );
}
