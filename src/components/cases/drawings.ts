/** Qual desenho esquemático representa cada case, e a legenda correspondente. */
import type { SectorId } from '@/lib/site';

export type DrawingKind = 'bracket' | 'knuckle' | 'fixture' | 'duct' | 'generic';

const byId: Record<string, DrawingKind> = {
  'suporte-de-atuador-aeroespacial': 'bracket',
  'manga-de-eixo-veiculo-eletrico': 'knuckle',
  'dispositivo-de-fixacao-solda': 'fixture',
  'duto-de-arrefecimento-baterias': 'duct',
};
const bySector: Record<SectorId, DrawingKind> = { aeroespacial: 'bracket', automotiva: 'knuckle', mecanica: 'fixture' };

export function drawingKind(id: string, sector: SectorId): DrawingKind {
  return byId[id] ?? bySector[sector] ?? 'generic';
}

export const drawingCaptions: Record<DrawingKind, string> = {
  bracket: 'Vista frontal do suporte otimizado, com o olhal do pino do atuador e os quatro alívios abertos pela otimização. Desenho esquemático.',
  knuckle: 'Vista frontal da manga de eixo: cubo, fixação do amortecedor, braço inferior e braço de direção. Desenho esquemático.',
  fixture: 'Vista superior da base com o módulo intercambiável, os grampos e a travessa em linha fantasma. Desenho esquemático.',
  duct: 'Corte lateral do duto sobre a fileira de módulos, com os defletores que equalizam a vazão. Desenho esquemático.',
  generic: 'Desenho esquemático do componente.',
};
