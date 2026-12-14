/**
 * Utilitários das páginas institucionais (datas pt-BR, mailto, HTML seguro para JSON-LD).
 */

/* As datas das vagas vêm de "AAAA-MM-DD" (z.coerce.date → meia-noite UTC): formatar em UTC evita o dia anterior. */
const dateFmt = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** "20 de novembro de 2026" */
export const formatDatePtBr = (date: Date) => dateFmt.format(date);

/** "2026-11-20" (para <time datetime> e JSON-LD) */
export const isoDate = (date: Date) => date.toISOString().slice(0, 10);

/** mailto com assunto pré-preenchido */
export const mailtoHref = (email: string, subject: string) => `mailto:${email}?subject=${encodeURIComponent(subject)}`;

export const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
