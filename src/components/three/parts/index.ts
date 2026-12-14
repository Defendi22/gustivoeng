import { aeroespacial } from './aeroespacial.ts';
import { automotiva } from './automotiva.ts';
import type { PartSpec, Sector } from './types.ts';

export type { PartSpec, Sector } from './types.ts';

/** Ordem dos botões de setor (PLAN.md §4.2: "Automotiva / Aeroespacial"). */
export const SECTORS: Sector[] = ['automotiva', 'aeroespacial'];
export const DEFAULT_SECTOR: Sector = 'aeroespacial';

const SPECS: Record<Sector, PartSpec> = { automotiva, aeroespacial };

export function getPartSpec(sector: Sector): PartSpec {
  return SPECS[sector];
}
