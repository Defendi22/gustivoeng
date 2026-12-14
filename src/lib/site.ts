/**
 * Dados institucionais e navegação.
 * ATENÇÃO: campos marcados com "a confirmar" são provisórios (PLAN.md §7, "Materiais necessários").
 * Não publicar sem validação da Gustivo.
 */
export const site = {
  name: 'Gustivo Engenharia',
  shortName: 'Gustivo',
  description:
    'Projeto, simulação e validação de componentes mecânicos para os setores automotivo e aeroespacial.',
  email: 'contato@gustivo.eng.br', // a confirmar
  phone: '+55 11 0000-0000', // a confirmar
  address: 'Endereço a confirmar', // a confirmar
  cnpj: '00.000.000/0000-00', // a confirmar
  responseTime: '2 dias úteis',
} as const;

export type NavItem = { label: string; href: string };

export const mainNav: NavItem[] = [
  { label: 'Competências', href: '/competencias' },
  { label: 'Serviços', href: '/servicos' },
  { label: 'Projetos', href: '/projetos' },
  { label: 'Processo', href: '/processo' },
  { label: 'Qualidade', href: '/qualidade' },
  { label: 'Sobre', href: '/sobre' },
];

export const footerNav: NavItem[] = [
  ...mainNav,
  { label: 'Carreiras', href: '/carreiras' },
  { label: 'Contato', href: '/contato' },
  { label: 'Privacidade', href: '/privacidade' },
];

export const sectorLabels = {
  automotiva: 'Automotiva',
  aeroespacial: 'Aeroespacial',
  mecanica: 'Mecânica',
} as const;

export type SectorId = keyof typeof sectorLabels;
