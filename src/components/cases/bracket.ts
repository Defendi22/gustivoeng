/**
 * Geometria esquemática do suporte de atuador (vista frontal), em unidades do viewBox 400 × 260.
 * Escala: o flange tem 320 unidades = 180 mm (envelope da tabela de especificação).
 * Usada pelo desenho do case (CaseDrawing.astro) e pelo slider antes/depois (CompareSlider.tsx).
 */
export const BRACKET_VIEWBOX = '0 0 400 260';

/** Furo do pino no olhal: centro (200, 80), raio 16 */
const PIN_HOLE = 'M216 80 A16 16 0 1 0 184 80 A16 16 0 1 0 216 80 Z';

/** Peça original, usinada a partir de bloco: alma maciça */
export const ORIGINAL_OUTLINE = 'M40 240 V212 H70 L160 92.8 A42 42 0 1 1 240 92.8 L330 212 H360 V240 Z';

/** Peça otimizada: pernas côncavas e quatro alívios seguindo o caminho de carga */
export const OPTIMIZED_OUTLINE = 'M40 240 V212 H62 Q128 176 160 92.8 A42 42 0 1 1 240 92.8 Q272 176 338 212 H360 V240 Z';
export const OPTIMIZED_CUTOUTS = [
  'M104 204 C122 186 140 162 156 138 C160 158 152 182 134 204 Z',
  'M188 136 C186 164 172 186 150 204 L190 204 Z',
  'M212 136 C214 164 228 186 250 204 L210 204 Z',
  'M296 204 C278 186 260 162 244 138 C240 158 248 182 266 204 Z',
];

/** Contorno com furos (fill-rule evenodd), para preencher com hachura */
export const ORIGINAL_SOLID = `${ORIGINAL_OUTLINE} ${PIN_HOLE}`;
export const OPTIMIZED_SOLID = `${OPTIMIZED_OUTLINE} ${OPTIMIZED_CUTOUTS.join(' ')} ${PIN_HOLE}`;

export const PIN_HOLE_CIRCLE = { cx: 200, cy: 80, r: 16 };

/** Furos dos parafusos no flange (linhas ocultas) */
export const HIDDEN_LINES = 'M59 212 V240 M69 212 V240 M331 212 V240 M341 212 V240';

/** Linhas de centro (traço-ponto) */
export const CENTER_LINES = 'M200 26 V250 M146 80 H254 M64 204 V248 M336 204 V248';
