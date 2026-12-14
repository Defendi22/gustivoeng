/** Formatação pt-BR compartilhada entre servidor (pôster) e ilha (leitura ao vivo). */
const NF = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const NBSP = ' ';

export const fmt = (n: number): string => NF.format(Math.round(n));
export const mm = (n: number): string => `${fmt(n)}${NBSP}mm`;
export const mpa = (n: number): string => `${fmt(n)}${NBSP}MPa`;

/** "x = 92 mm · σ máx 240 MPa" */
export const readout = (x: number, sigma: number): string => `x = ${mm(x)} · σ máx ${mpa(sigma)}`;

/** Texto do aria-valuetext do plano de corte. */
export const valueText = (x: number, sigma: number): string =>
  `Plano de corte a ${mm(x)}, tensão máxima na seção ${mpa(sigma)}`;

/** Marcas da legenda: múltiplos de 100 MPa que não colidem com o pico, mais o pico. */
export function legendTicks(peak: number): number[] {
  const ticks: number[] = [];
  for (let v = 0; v <= peak - 60; v += 100) ticks.push(v);
  ticks.push(peak);
  return ticks;
}
