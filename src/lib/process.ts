/**
 * Etapas do processo (PLAN.md §4.1 e §7). Fonte única para a seção da home e a página /processo.
 * A numeração aqui é legítima: é uma sequência real.
 */
export type ProcessStep = {
  n: number;
  title: string;
  summary: string;
  detail: string;
  deliverables: string[];
  duration: string; // ilustrativo
};

export const processSteps: ProcessStep[] = [
  {
    n: 1,
    title: 'Briefing',
    summary: 'Entendemos o problema, as cargas, as restrições e o prazo.',
    detail:
      'Uma conversa técnica com quem conhece a peça. Assinamos NDA antes de receber arquivos e saímos com escopo, premissas e critérios de aceite por escrito.',
    deliverables: ['NDA assinado', 'Escopo técnico', 'Proposta com prazo e custo'],
    duration: '2 a 5 dias úteis',
  },
  {
    n: 2,
    title: 'Conceito',
    summary: 'Exploramos alternativas e escolhemos com critério.',
    detail:
      'Geramos alternativas de arquitetura e comparamos massa, custo de fabricação e risco técnico em uma matriz de decisão revisada com o seu time.',
    deliverables: ['Alternativas de conceito', 'Matriz de decisão', 'Conceito escolhido em CAD'],
    duration: '1 a 3 semanas',
  },
  {
    n: 3,
    title: 'Simulação',
    summary: 'Verificamos o projeto antes de cortar metal.',
    detail:
      'Análise estrutural, térmica, de fadiga ou de escoamento, conforme o problema. Cada modelo tem convergência de malha e condições de contorno documentadas.',
    deliverables: ['Relatório de simulação', 'Projeto iterado', 'Margens de segurança'],
    duration: '2 a 6 semanas',
  },
  {
    n: 4,
    title: 'Protótipo e ensaio',
    summary: 'Medimos para confirmar o que calculamos.',
    detail:
      'Gerimos o protótipo e o ensaio, instrumentamos a peça e correlacionamos a medição com o modelo numérico.',
    deliverables: ['Protótipo funcional', 'Relatório de ensaio', 'Correlação ensaio × simulação'],
    duration: '2 a 8 semanas',
  },
  {
    n: 5,
    title: 'Entrega e suporte',
    summary: 'Documentação completa e um engenheiro que continua disponível.',
    detail:
      'Entregamos modelos nativos, desenhos liberados e memória de cálculo, e acompanhamos a industrialização e as primeiras peças de produção.',
    deliverables: ['Modelos e desenhos liberados', 'Memória de cálculo', 'Suporte à industrialização'],
    duration: 'Contínuo',
  },
];
