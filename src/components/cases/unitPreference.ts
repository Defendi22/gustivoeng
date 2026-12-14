/**
 * Preferência de unidades (SI ou imperial) compartilhada entre a tabela de especificação
 * e o slider antes/depois. Persiste em localStorage; o HTML do servidor sai sempre em SI.
 */
import type { UnitSystem } from '@/lib/units';

const KEY = 'gustivo:unidades';
const EVENT = 'gustivo:unidades';

export function getUnitSystem(): UnitSystem {
  try {
    return localStorage.getItem(KEY) === 'imperial' ? 'imperial' : 'si';
  } catch {
    return 'si';
  }
}

export function setUnitSystem(system: UnitSystem): void {
  try {
    localStorage.setItem(KEY, system);
  } catch {
    /* modo privado: a escolha vale só nesta página */
  }
  window.dispatchEvent(new CustomEvent<UnitSystem>(EVENT, { detail: system }));
}

export function onUnitSystemChange(cb: (system: UnitSystem) => void): () => void {
  const handler = (e: Event) => cb((e as CustomEvent<UnitSystem>).detail);
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}
