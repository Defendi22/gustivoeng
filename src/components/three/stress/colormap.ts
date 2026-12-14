/**
 * Mapa de cores "revenido" (PLAN.md §2.1–2.2): cores de oxidação do titânio aquecido.
 *
 * Direção: tensão baixa → palha (#C9A65A) → bronze (#9A6B3F) → violeta (#5B4A8C) → azul (#3E6FA8) → tensão alta.
 * A mesma ordem em que a película aparece com o aumento da temperatura: mais "energia", mais tensão.
 * Interpolação linear em sRGB com paradas em 0, 1/3, 2/3 e 1, idêntica ao gradiente CSS da legenda
 * (o CSS também interpola em sRGB por padrão). Nunca um mapa "jet"/arco-íris.
 */
export const REVENIDO_STOPS = ['#C9A65A', '#9A6B3F', '#5B4A8C', '#3E6FA8'] as const;

const RGB = REVENIDO_STOPS.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))) as [
  number,
  number,
  number,
][];

/** Cor sRGB 0–255 para t ∈ [0,1]. */
export function revenido(t: number): [number, number, number] {
  const s = Math.min(1, Math.max(0, t)) * 3;
  const i = Math.min(2, Math.floor(s));
  const f = s - i;
  const a = RGB[i]!;
  const b = RGB[i + 1]!;
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

/** Gradiente CSS com as mesmas paradas do shader (para a legenda). */
export const REVENIDO_CSS = `linear-gradient(90deg, ${REVENIDO_STOPS[0]} 0%, ${REVENIDO_STOPS[1]} 33.333%, ${REVENIDO_STOPS[2]} 66.667%, ${REVENIDO_STOPS[3]} 100%)`;

const glslVec = (i: number) => `vec3(${RGB[i]!.map((c) => (c / 255).toFixed(6)).join(', ')})`;

export const REVENIDO_GLSL = /* glsl */ `
vec3 revenido(float t) {
  float s = clamp(t, 0.0, 1.0) * 3.0;
  if (s < 1.0) return mix(${glslVec(0)}, ${glslVec(1)}, s);
  if (s < 2.0) return mix(${glslVec(1)}, ${glslVec(2)}, s - 1.0);
  return mix(${glslVec(2)}, ${glslVec(3)}, s - 2.0);
}
`;
