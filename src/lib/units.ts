/**
 * Conversão SI ↔ imperial e formatação numérica pt-BR (PLAN.md §4.3 e §7).
 *
 * Regras:
 * - Os dados vivem sempre em SI (src/content.config.ts, `specs`). O imperial é só apresentação.
 * - Pares suportados: kg↔lb, mm↔in, MPa↔ksi, N↔lbf, N/mm↔lbf/in, N·m↔lbf·ft, °C↔°F.
 *   Múltiplos SI comuns (g, t, m, cm, µm, GPa, kPa, kN, kN/mm, N/m, kN·m, N·mm, K) também são aceitos.
 * - Temperatura tem dois casos:
 *     absoluta   °F = °C × 1,8 + 32
 *     diferença  Δ°F = Δ°C × 1,8 (sem o +32)
 *   O schema de `specs` não tem um campo para isso, então:
 *     1. a opção explícita `delta` (true/false) sempre vence;
 *     2. sem ela, `isTemperatureDifference(label)` decide pelo rótulo
 *        ("diferença", "variação", "delta", "Δ", "gradiente", "amplitude", "elevação", "aumento",
 *        "queda", "redução", "desvio", "excursão", "difference", "rise").
 * - Precisão: o valor convertido nunca aparenta mais precisão do que o dado SI.
 *   A casa de arredondamento é a mais grossa entre:
 *     a) a resolução do dado SI convertida (ex.: 0,01 kg → 0,022 lb → centésimos de lb);
 *     b) os algarismos significativos do dado SI, com mínimo de 3 e máximo de 5
 *        (zeros à direita de inteiros contam como não significativos: 18400 tem 3).
 *   Temperatura absoluta usa só (a), porque o deslocamento de 32 °F não preserva algarismos significativos.
 * - Formatação pt-BR: vírgula decimal, ponto de milhar, sinal de menos tipográfico (U+2212).
 *   Em uma linha de tabela (antes/depois), todos os valores usam a mesma casa decimal.
 *
 * Este arquivo não importa nada de propósito: dá para testá-lo direto com `node` (type stripping).
 */

export type Quantity = 'mass' | 'length' | 'stress' | 'force' | 'stiffness' | 'temperature' | 'torque' | 'none';
export type UnitSystem = 'si' | 'imperial';

export const UNIT_SYSTEMS: readonly UnitSystem[] = ['si', 'imperial'];

type LinearSpec = {
  /** Unidade SI canônica usada na saída SI */
  canonical: string;
  /** Unidades SI aceitas → fator para a canônica */
  accepts: Record<string, number>;
  imperial: string;
  /** Quantas unidades canônicas cabem em 1 unidade imperial */
  canonicalPerImperial: number;
};

const LBF_N = 4.4482216152605; // exato por definição (lb × g0)
const IN_MM = 25.4; // exato
const LB_KG = 0.45359237; // exato

const LINEAR: Record<Exclude<Quantity, 'temperature' | 'none'>, LinearSpec> = {
  mass: { canonical: 'kg', accepts: { kg: 1, g: 1e-3, t: 1e3 }, imperial: 'lb', canonicalPerImperial: LB_KG },
  length: {
    canonical: 'mm',
    accepts: { mm: 1, cm: 10, m: 1e3, 'µm': 1e-3, 'μm': 1e-3, um: 1e-3 },
    imperial: 'in',
    canonicalPerImperial: IN_MM,
  },
  stress: {
    canonical: 'MPa',
    accepts: { MPa: 1, GPa: 1e3, kPa: 1e-3, Pa: 1e-6, 'N/mm²': 1, 'N/mm2': 1 },
    imperial: 'ksi',
    canonicalPerImperial: (LBF_N * 1000) / (IN_MM * IN_MM), // 6,894757… MPa
  },
  force: { canonical: 'N', accepts: { N: 1, kN: 1e3 }, imperial: 'lbf', canonicalPerImperial: LBF_N },
  stiffness: {
    canonical: 'N/mm',
    accepts: { 'N/mm': 1, 'kN/mm': 1e3, 'N/m': 1e-3, 'kN/m': 1 },
    imperial: 'lbf/in',
    canonicalPerImperial: LBF_N / IN_MM, // 0,175127… N/mm
  },
  torque: {
    canonical: 'N·m',
    accepts: { 'N·m': 1, 'N.m': 1, Nm: 1, 'N m': 1, 'kN·m': 1e3, 'N·mm': 1e-3, 'N.mm': 1e-3 },
    imperial: 'lbf·ft',
    canonicalPerImperial: LBF_N * 0.3048, // 1,355818… N·m
  },
};

const CELSIUS = ['°C', 'ºC', 'C', '℃'];
const KELVIN = ['K'];

const DELTA_PATTERN =
  /(^|[^\p{L}])(diferen[çc]a|varia[çc][ãa]o|delta|gradiente|amplitude|eleva[çc][ãa]o|aumento|queda|redu[çc][ãa]o|desvio|excurs[ãa]o|difference|rise)/iu;

/**
 * Heurística: o rótulo descreve uma DIFERENÇA de temperatura (converte só com ×1,8)?
 * Use a opção explícita `delta` quando o rótulo for ambíguo.
 */
export function isTemperatureDifference(label: string | undefined): boolean {
  if (!label) return false;
  return label.includes('Δ') || DELTA_PATTERN.test(label);
}

export type ConvertOptions = {
  /** Temperatura: true = diferença (Δ), false = absoluta. Sem valor, usa `label` + heurística. */
  delta?: boolean;
  /** Rótulo da grandeza, usado pela heurística de diferença de temperatura */
  label?: string;
  /**
   * Valores SI que definem a precisão (casa de arredondamento). Útil para valores interpolados,
   * que devem herdar a precisão dos dados medidos e não a do cálculo. Padrão: os próprios valores.
   */
  precisionFrom?: number[];
};

type Resolved = {
  /** Converte um valor no `unit` de origem para o sistema pedido */
  fn: (v: number) => number;
  /** Fator de escala (derivada) da conversão, para levar a resolução junto */
  scale: number;
  unit: string;
  /** false quando não há conversão possível (grandeza 'none' ou unidade desconhecida) */
  converted: boolean;
  /** true quando há deslocamento (temperatura absoluta) */
  affine: boolean;
};

function resolve(unit: string, quantity: Quantity, system: UnitSystem, opts: ConvertOptions = {}): Resolved {
  const identity: Resolved = { fn: (v) => v, scale: 1, unit, converted: false, affine: false };
  const u = unit.trim();

  if (quantity === 'temperature') {
    const delta = opts.delta ?? isTemperatureDifference(opts.label);
    const isC = CELSIUS.includes(u);
    const isK = KELVIN.includes(u);
    if (!isC && !isK) return identity;
    if (system === 'si') {
      // Kelvin absoluto vira °C; diferença em K é igual em °C
      if (isK && !delta) return { fn: (v) => v - 273.15, scale: 1, unit: '°C', converted: true, affine: true };
      return { fn: (v) => v, scale: 1, unit: '°C', converted: isK, affine: false };
    }
    if (delta) return { fn: (v) => v * 1.8, scale: 1.8, unit: '°F', converted: true, affine: false };
    const toC = isK ? (v: number) => v - 273.15 : (v: number) => v;
    return { fn: (v) => toC(v) * 1.8 + 32, scale: 1.8, unit: '°F', converted: true, affine: true };
  }

  if (quantity === 'none') return identity;
  const spec = LINEAR[quantity];
  const toCanonical = spec.accepts[u];
  if (toCanonical === undefined) return identity;

  if (system === 'si') {
    return { fn: (v) => v * toCanonical, scale: toCanonical, unit: spec.canonical, converted: toCanonical !== 1, affine: false };
  }
  const k = toCanonical / spec.canonicalPerImperial;
  return { fn: (v) => v * k, scale: k, unit: spec.imperial, converted: true, affine: false };
}

/** Converte um valor SI para o sistema pedido. Unidade desconhecida volta sem conversão. */
export function convert(
  value: number,
  unit: string,
  quantity: Quantity,
  system: UnitSystem,
  opts: ConvertOptions = {},
): { value: number; unit: string; converted: boolean } {
  const r = resolve(unit, quantity, system, opts);
  return { value: r.fn(value), unit: r.unit, converted: r.converted };
}

/* ------------------------------------------------------------------ */
/* Formatação                                                          */
/* ------------------------------------------------------------------ */

/** Casas decimais escritas no dado (2.4 → 1, 1.49 → 2, 18400 → 0) */
export function decimalsOf(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const s = Math.abs(value).toString();
  if (s.includes('e')) {
    const [mant, exp] = s.split('e');
    const mantDec = (mant.split('.')[1] ?? '').length;
    return Math.max(0, mantDec - Number(exp));
  }
  return (s.split('.')[1] ?? '').length;
}

/** Algarismos significativos do dado (18400 → 3, 0.15 → 2, 2.4 → 2, 1.49 → 3) */
export function significantDigitsOf(value: number): number {
  if (!Number.isFinite(value) || value === 0) return 1;
  const s = Math.abs(value).toString().split('e')[0];
  const digits = s.replace('.', '').replace(/^0+/, '');
  const trimmed = s.includes('.') ? digits : digits.replace(/0+$/, '');
  return Math.max(1, trimmed.length);
}

const MINUS = '−';
const formatters = new Map<number, Intl.NumberFormat>();

/** Número em pt-BR com casas decimais fixas e sinal de menos tipográfico */
export function formatNumber(value: number, fractionDigits = 0): string {
  const d = Math.max(0, Math.min(10, Math.round(fractionDigits)));
  let f = formatters.get(d);
  if (!f) {
    f = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
    formatters.set(d, f);
  }
  const out = f.format(value === 0 ? 0 : value); // evita "-0"
  return out.replace('-', MINUS);
}

function roundToPlace(value: number, place: number): number {
  // place = expoente da última casa mantida (−2 → centésimos, 3 → milhares)
  if (place >= 0) {
    const p = 10 ** place;
    return Math.round(value / p) * p;
  }
  const p = 10 ** -place;
  return Math.round(value * p) / p;
}

export type FormattedRow = {
  /** Textos formatados, na mesma ordem da entrada (undefined onde a entrada era undefined) */
  texts: (string | undefined)[];
  /** Valores numéricos já arredondados */
  values: (number | undefined)[];
  unit: string;
  fractionDigits: number;
};

/**
 * Formata um grupo de valores da mesma grandeza (ex.: antes e depois de uma linha de tabela)
 * com a mesma casa decimal. Entrada sempre em SI.
 */
export function formatQuantityRow(
  values: (number | undefined)[],
  unit: string,
  quantity: Quantity,
  system: UnitSystem,
  opts: ConvertOptions = {},
): FormattedRow {
  const r = resolve(unit, quantity, system, opts);
  const present = (opts.precisionFrom ?? values).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));

  if (!r.converted) {
    const d = present.reduce((m, v) => Math.max(m, decimalsOf(v)), 0);
    const rounded = values.map((v) => (typeof v === 'number' ? roundToPlace(r.fn(v), -d) : undefined));
    return {
      texts: rounded.map((v) => (typeof v === 'number' ? formatNumber(v, d) : undefined)),
      values: rounded,
      unit: r.unit,
      fractionDigits: d,
    };
  }

  // a) resolução do dado SI levada para a nova unidade
  const srcDecimals = present.reduce((m, v) => Math.max(m, decimalsOf(v)), 0);
  const resolution = 10 ** -srcDecimals * Math.abs(r.scale);
  let place = Math.floor(Math.log10(resolution) + 1e-9);

  // b) algarismos significativos (não se aplica a temperatura absoluta)
  if (!r.affine) {
    const sig = Math.min(5, Math.max(3, present.reduce((m, v) => Math.max(m, significantDigitsOf(v)), 1)));
    const converted = present.map((v) => Math.abs(r.fn(v)));
    const maxAbs = converted.reduce((m, v) => Math.max(m, v), 0);
    if (maxAbs > 0) {
      const sigPlace = Math.floor(Math.log10(maxAbs) + 1e-9) - sig + 1;
      place = Math.max(place, sigPlace);
    }
  }

  const d = Math.max(0, -place);
  const rounded = values.map((v) => (typeof v === 'number' ? roundToPlace(r.fn(v), place) : undefined));
  return {
    texts: rounded.map((v) => (typeof v === 'number' ? formatNumber(v, d) : undefined)),
    values: rounded,
    unit: r.unit,
    fractionDigits: d,
  };
}

/** Atalho para um único valor: devolve "2,40 kg" (com espaço fino inseparável antes da unidade) */
export function formatQuantity(
  value: number,
  unit: string,
  quantity: Quantity,
  system: UnitSystem,
  opts: ConvertOptions = {},
): { text: string; number: string; unit: string } {
  const row = formatQuantityRow([value], unit, quantity, system, opts);
  const number = row.texts[0] ?? '';
  return { text: withUnit(number, row.unit), number, unit: row.unit };
}

/** Junta número e unidade com espaço inseparável (sem espaço para %) */
export function withUnit(number: string, unit: string): string {
  if (!unit) return number;
  if (unit === '%') return `${number}%`;
  return `${number} ${unit}`;
}

/**
 * Variação percentual entre antes e depois, com sinal: "−38%", "+12%", "+6,2%", "0%".
 * Abaixo de 10% em módulo mostra uma casa decimal.
 */
export function formatChange(before: number, after: number): string | undefined {
  if (!Number.isFinite(before) || !Number.isFinite(after) || before === 0) return undefined;
  const pct = ((after - before) / Math.abs(before)) * 100;
  const d = Math.abs(pct) < 10 ? 1 : 0;
  const rounded = roundToPlace(pct, -d);
  if (rounded === 0) return '0%';
  const body = formatNumber(Math.abs(rounded), d).replace(/,0$/, '');
  return `${rounded > 0 ? '+' : MINUS}${body}%`;
}
