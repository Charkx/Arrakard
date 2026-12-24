/** Le fond des pages du site (`--surface-page`, ADR 0041) : l'écu est posé dessus. */
export const PAGE_BACKGROUND = '#060310';

/** La part de la couleur de l'équipe dans le fond de son écu ; le reste est le fond de page. */
export const CREST_TINT = 0.18;

/** Le contraste minimal d'un texte avec son fond (WCAG AA). */
const MIN_CONTRAST = 4.5;

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

type Rgb = readonly [red: number, green: number, blue: number];

/** Pourquoi une couleur d'équipe est refusée : mal écrite, ou illisible sur son écu. */
export type TeamColorProblem = 'format' | 'contrast';

/** Ce qui empêche cette couleur d'être celle d'une équipe, ou null si elle convient. */
export function teamColorProblem(color: string): TeamColorProblem | null {
  if (!HEX_COLOR.test(color)) return 'format';
  return teamColorContrast(color) < MIN_CONTRAST ? 'contrast' : null;
}

/**
 * Le contraste du tag avec le fond de son écu, de 1 à 21. Le tag est écrit dans
 * la couleur de l'équipe, sur une teinte de cette même couleur.
 */
export function teamColorContrast(color: string): number {
  const text = toRgb(color);
  const page = toRgb(PAGE_BACKGROUND);
  const mix = (i: 0 | 1 | 2) => text[i] * CREST_TINT + page[i] * (1 - CREST_TINT);
  const [lighter, darker] = [luminance(text), luminance([mix(0), mix(1), mix(2)])];
  return (Math.max(lighter, darker) + 0.05) / (Math.min(lighter, darker) + 0.05);
}

const toRgb = (color: string): Rgb => [
  parseInt(color.slice(1, 3), 16),
  parseInt(color.slice(3, 5), 16),
  parseInt(color.slice(5, 7), 16),
];

/** La luminance relative d'une couleur, telle que la définit WCAG. */
function luminance([red, green, blue]: Rgb): number {
  const linear = (channel: number) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}
