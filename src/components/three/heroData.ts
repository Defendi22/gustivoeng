/**
 * Dados do hero calculados NO SERVIDOR (build do Astro): tabela de σ máx por seção, escala do campo e
 * pôsteres SVG. Não importe este módulo em código de cliente (usa node:zlib).
 */
import type { HeroPart } from './HeroViewer.tsx';
import { DEFAULT_SECTOR, SECTORS, getPartSpec } from './parts/index.ts';
import { insidePart, primBounds, unionBounds } from './parts/kernel.ts';
import type { PartSpec, Sector } from './parts/types.ts';
import { buildPoster, type PosterData } from './poster/drawing.ts';
import { getSectionTable } from './stress/section.ts';

export interface HeroData {
  initialSector: Sector;
  parts: HeroPart[];
  posters: Record<Sector, PosterData>;
}

let cached: HeroData | null = null;

/**
 * Confere a maior dimensão declarada contra a geometria (amostragem de 1 mm nos três eixos).
 * Evita que a linha de cota mostre um valor diferente da escala real do modelo.
 */
function checkEnvelope(spec: PartSpec) {
  const b = unionBounds(spec.prims.map(primBounds));
  const extent = (axis: 0 | 1 | 2) => {
    const [a1, a2] = ([0, 1, 2] as const).filter((k) => k !== axis) as [0 | 1 | 2, 0 | 1 | 2];
    const hasMaterial = (v: number) => {
      const pt: [number, number, number] = [0, 0, 0];
      pt[axis] = v;
      for (let p = b.min[a1]; p <= b.max[a1]; p += 1) {
        for (let q = b.min[a2]; q <= b.max[a2]; q += 1) {
          pt[a1] = p;
          pt[a2] = q;
          if (insidePart(spec.prims, pt)) return true;
        }
      }
      return false;
    };
    let lo = b.min[axis];
    while (lo < b.max[axis] && !hasMaterial(lo)) lo += 0.5;
    let hi = b.max[axis];
    while (hi > lo && !hasMaterial(hi)) hi -= 0.5;
    return hi - lo;
  };
  const ext = [extent(0), extent(1), extent(2)];
  if (Math.abs(ext[0]! - spec.lengthMm) > 2 || Math.abs(Math.max(...ext) - spec.envelopeMm) > 2) {
    throw new Error(`Envelope de ${spec.sector}: ${ext.map((e) => e.toFixed(1)).join(' × ')} mm medidos`);
  }
}

export function getHeroData(): HeroData {
  if (cached) return cached;
  const parts: HeroPart[] = [];
  const posters = {} as Record<Sector, PosterData>;
  for (const sector of SECTORS) {
    const spec = getPartSpec(sector);
    checkEnvelope(spec);
    const table = getSectionTable(spec);
    const poster = buildPoster(spec, table);
    posters[sector] = poster;
    parts.push({
      sector,
      sectorLabel: spec.sectorLabel,
      name: spec.name,
      material: spec.material,
      loadCase: spec.loadCase,
      envelopeMm: spec.envelopeMm,
      lengthMm: spec.lengthMm,
      defaultX: spec.defaultX,
      peakMpa: spec.peakMpa,
      peakLocation: spec.peakLocation,
      table: table.maxMpa,
      scale: table.scale,
      poster: { cotaLeftPct: poster.cotaLeftPct, cotaRightPct: poster.cotaRightPct, x0: poster.x0, sigma: poster.sigma },
    });
  }
  cached = { initialSector: DEFAULT_SECTOR, parts, posters };
  return cached;
}
