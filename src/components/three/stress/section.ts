/**
 * Amostragem da seção x = x0 a partir da função de campo em TypeScript.
 * Roda no servidor (build do Astro): o cliente recebe só a tabela pronta.
 *
 * Para cada posição inteira do plano (1 mm), percorre uma grade de 0,7 mm no plano y–z restrita à seção de
 * cada primitiva (só pontos dentro do material) e guarda o máximo de σ. A escala do campo é escolhida para
 * que o máximo global da tabela seja exatamente o pico documentado da peça.
 */
import { insidePrim, sectionRect } from '../parts/kernel.ts';
import type { PartSpec } from '../parts/types.ts';
import { vonMisesRaw } from './field.ts';

export interface SectionTable {
  /** σ máx (MPa, inteiro) para x = 0, 1, …, lengthMm. */
  maxMpa: number[];
  /** Escala bruto → MPa, a mesma enviada ao shader. */
  scale: number;
  /** Posição (mm) do pico global. */
  peakX: number;
}

const cache = new Map<string, SectionTable>();

export function sectionMaxRaw(spec: PartSpec, x0: number, step = 0.7): number {
  let max = 0;
  for (const prim of spec.prims) {
    const rect = sectionRect(prim, x0);
    if (!rect) continue;
    for (let y = rect.y0; y <= rect.y1; y += step) {
      for (let z = rect.z0; z <= rect.z1; z += step) {
        const p = [x0, y, z] as const;
        if (!insidePrim(prim, p)) continue;
        const s = vonMisesRaw(spec.field, p);
        if (s > max) max = s;
      }
    }
  }
  return max;
}

export function getSectionTable(spec: PartSpec): SectionTable {
  const hit = cache.get(spec.sector);
  if (hit) return hit;
  const raw: number[] = [];
  // As faces extremas (x = 0 e x = L) são amostradas a 0,01 mm para dentro do material.
  for (let x = 0; x <= spec.lengthMm; x++) {
    raw.push(sectionMaxRaw(spec, Math.min(spec.lengthMm - 0.01, Math.max(0.01, x))));
  }
  let rawMax = 0;
  let peakX = 0;
  raw.forEach((v, i) => {
    if (v > rawMax) {
      rawMax = v;
      peakX = i;
    }
  });
  const scale = spec.peakMpa / rawMax;
  const table: SectionTable = { maxMpa: raw.map((v) => Math.round(v * scale)), scale, peakX };
  cache.set(spec.sector, table);
  return table;
}
