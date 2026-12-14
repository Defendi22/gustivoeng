/**
 * Metadados de SEO por serviço (PLAN.md §6: "simulação FEA", "otimização topológica" etc.).
 * Chaves = id da coleção `services`. Serviço sem entrada usa título e `short` da coleção.
 */
export const serviceSeo: Record<string, { title: string; description: string }> = {
  'projeto-mecanico': {
    title: 'Projeto mecânico, detalhamento e GD&T',
    description:
      'Projeto mecânico de componentes e conjuntos: modelagem 3D, detalhamento com GD&T, stack-up de tolerâncias e DFM/DFA para os setores automotivo e aeroespacial.',
  },
  simulacao: {
    title: 'Simulação FEA, CFD e análise térmica',
    description:
      'Simulação FEA estrutural, análise modal, CFD e térmica, com malha justificada, premissas documentadas e correlação com ensaio sempre que há dado disponível.',
  },
  'fadiga-e-durabilidade': {
    title: 'Análise de fadiga e durabilidade',
    description:
      'Análise de fadiga e durabilidade a partir de cargas reais de serviço: S-N, ε-N, rainflow, dano de Miner, juntas soldadas e planos de ensaio acelerado.',
  },
  'otimizacao-topologica': {
    title: 'Otimização topológica e redução de massa',
    description:
      'Otimização topológica para reduzir massa com rigidez preservada, com restrições de manufatura e projeto para manufatura aditiva em metal (DfAM).',
  },
  'prototipagem-e-ensaios': {
    title: 'Prototipagem e ensaios de validação',
    description:
      'Protótipos funcionais, extensometria e ensaios estáticos e de fadiga em bancada, com correlação entre o resultado medido e a simulação.',
  },
  'engenharia-reversa': {
    title: 'Engenharia reversa e digitalização 3D',
    description:
      'Engenharia reversa de peças sem documentação: escaneamento 3D, reconstrução paramétrica em CAD, identificação de material e redocumentação com GD&T.',
  },
};
