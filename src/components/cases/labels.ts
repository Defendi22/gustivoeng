/** Textos curtos usados no servidor e no navegador (sem dependência de astro:content). */
export function countLabel(n: number): string {
  return `${n} ${n === 1 ? 'projeto' : 'projetos'}`;
}
