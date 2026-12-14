/**
 * Metadados de SEO por setor (PLAN.md §6: palavras-chave-alvo).
 * O título da página (tag <title>) é diferente do H1, que usa o `headline` da coleção.
 */
import type { SectorId } from '@/lib/site';

export const sectorSeo: Record<SectorId, { title: string; description: string }> = {
  automotiva: {
    title: 'Engenharia mecânica automotiva',
    description:
      'Engenharia mecânica automotiva para montadoras e Tier 1: projeto, simulação FEA, fadiga e otimização de componentes de chassis, suspensão e powertrain.',
  },
  aeroespacial: {
    title: 'Projeto de estruturas aeroespaciais',
    description:
      'Projeto de estruturas aeroespaciais, suportes e fixações com memória de cálculo rastreável, simulação FEA e otimização topológica para manufatura aditiva.',
  },
  mecanica: {
    title: 'Projeto de máquinas e dispositivos de fixação',
    description:
      'Projeto mecânico de máquinas especiais, dispositivos de fixação e ferramental, com simulação, engenharia reversa e requisitos de segurança desde o primeiro esboço.',
  },
};

/** Complemento com concordância correta: "validação do setor automotivo" */
export const sectorPhrase: Record<SectorId, string> = {
  automotiva: 'do setor automotivo',
  aeroespacial: 'do setor aeroespacial',
  mecanica: 'do setor mecânico',
};

/** Classe de H2 de seção: largura 125, tamanho intermediário entre h3 e h2 */
export const sectionHeading = 'text-[clamp(1.6875rem,1.3rem+1.4vw,2.625rem)] leading-[1.12]';
