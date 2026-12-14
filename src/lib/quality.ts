/**
 * Qualidade e confidencialidade (PLAN.md §4.1, §7). Fonte única para o bloco da home e /qualidade.
 * IMPORTANTE: não listar certificações que a Gustivo não possua. Hoje nenhuma está confirmada,
 * então `certifications` fica vazio e as páginas devem lidar com isso.
 */
export const qualityStatement =
  'Trabalhamos sob NDA desde o primeiro contato. Seus arquivos ficam em armazenamento privado e são apagados quando você pedir.';

export const confidentialityPractices = [
  { title: 'NDA antes dos arquivos', text: 'Enviamos nosso NDA padrão ou assinamos o seu antes de qualquer troca de modelo ou desenho.' },
  { title: 'Armazenamento privado', text: 'Arquivos enviados ficam em armazenamento privado, com acesso restrito ao time do projeto e links que expiram.' },
  { title: 'Exclusão sob pedido', text: 'Ao fim do projeto, ou quando você pedir, apagamos os arquivos e confirmamos por escrito.' },
  { title: 'Rastreabilidade', text: 'Cada revisão de modelo, premissa e resultado fica registrada e pode ser auditada pelo cliente.' },
];

export const engineeringPractices = [
  { title: 'Verificação independente', text: 'Todo relatório é revisado por um segundo engenheiro antes da entrega.' },
  { title: 'Convergência de malha', text: 'Os resultados de simulação vêm com estudo de malha e premissas documentadas.' },
  { title: 'Correlação com ensaio', text: 'Sempre que há dado medido, o modelo numérico é ajustado e o desvio é reportado.' },
  { title: 'Normas de desenho', text: 'Desenhos conforme ASME Y14.5 ou ISO GPS, conforme o padrão do cliente.' },
];

/** Preencher somente com certificações reais e confirmadas (ex.: ISO 9001, AS9100, IATF 16949). */
export const certifications: { code: string; scope: string; validUntil: string }[] = [];
