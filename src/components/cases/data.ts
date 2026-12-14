/**
 * Acesso aos cases para /projetos e /projetos/[slug].
 * A ordem é a mesma nas duas rotas (e no link "Próximo projeto"): destaque primeiro, depois o ano
 * mais recente, e por fim a ordem do arquivo.
 */
import { getCollection, type CollectionEntry } from 'astro:content';
import { sectorLabels, type SectorId } from '@/lib/site';

export type CaseEntry = CollectionEntry<'cases'>;
export type ServiceEntry = CollectionEntry<'services'>;

export async function getSortedCases(): Promise<CaseEntry[]> {
  const all = await getCollection('cases');
  return all
    .map((entry, index) => ({ entry, index }))
    .sort(
      (a, b) =>
        Number(b.entry.data.featured) - Number(a.entry.data.featured) ||
        b.entry.data.year - a.entry.data.year ||
        a.index - b.index,
    )
    .map((x) => x.entry);
}

export async function getSortedServices(): Promise<ServiceEntry[]> {
  const all = await getCollection('services');
  return all.sort((a, b) => a.data.order - b.data.order);
}

export function sectorLabel(id: SectorId): string {
  return sectorLabels[id];
}

export { countLabel } from './labels';
