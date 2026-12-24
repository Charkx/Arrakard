import { readFileSync } from 'node:fs';
import { CARD_BACKGROUNDS } from '@arrakis/backend/domain';
import { describe, expect, it } from 'vitest';

/*
 * Le contraste du texte posé sur un bloc translucide, au-dessus d'une particule, le point
 * le plus clair du fond Flux. Les couleurs et les opacités sont lues dans les feuilles de
 * style : en changer une refait le calcul.
 */
const read = (path: string) => readFileSync(`src/${path}`, 'utf8');
const TOKENS = read('styles.css');
const FLUX = read('shared/flux/flux.css');
const BLOCK = read('shared/layout/layout.css');
const GALLERY = read('features/gallery/gallery.css');
const EDITION = read('features/edition/edition.css');
const EDITIONS = read('features/editions/editions.css');
const BARS = read('shared/components/site-bars.css');
const HOME = read('features/home/home.css');
const LEADERBOARD = read('features/leaderboard/leaderboard.css');
const CARD = read('shared/components/player-card.css');

type Color = readonly number[];

/** Le nombre que ce motif capture dans une feuille de style. */
function numberIn(css: string, pattern: RegExp): number {
  const found = pattern.exec(css)?.[1];
  if (found === undefined) throw new Error(`Introuvable dans le style : ${pattern.source}`);
  return Number(found);
}

/** Une couleur déclarée dans une feuille de style : `--nom: #rrggbb`. */
function colorIn(css: string, name: string): Color {
  const hex = new RegExp(`--${name}: #([0-9a-f]{6});`).exec(css)?.[1];
  if (hex === undefined) throw new Error(`Couleur introuvable : --${name}`);
  return [0, 2, 4].map((start) => parseInt(hex.slice(start, start + 2), 16));
}

const token = (name: string) => colorIn(TOKENS, name);

/** Le contenu de la règle de ce sélecteur (le dernier, s'ils sont plusieurs). */
function rule(css: string, selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  if (start === -1) throw new Error(`Règle introuvable : ${selector}`);
  return css.slice(start, css.indexOf('}', start));
}

/** La couleur du texte que donne cette règle. */
function textOf(css: string, selector: string): Color {
  const name = /[^-]color: var\(--([\w-]+)\);/.exec(rule(css, selector))?.[1];
  if (name === undefined) throw new Error(`Pas de couleur de texte : ${selector}`);
  return token(name);
}

/** Pose sur un fond la teinte de cette règle : un jeton et son opacité. */
function tinted(css: string, selector: string, under: Color): Color {
  const [, name = '', percent] =
    /background: color-mix\(in srgb, var\(--([\w-]+)\) ([\d.]+)%, transparent\)/.exec(
      rule(css, selector),
    ) ?? [];
  return over(token(name), Number(percent), under);
}

/** Pose une couleur à cette opacité (en %) sur une autre. */
const over = (top: Color, percent: number, bottom: Color): Color =>
  top.map((value, i) => (value * percent + (bottom[i] ?? 0) * (100 - percent)) / 100);

/** Le contraste des WCAG 2 : https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio */
function contrast(a: Color, b: Color): number {
  const luminance = (color: Color) => {
    const [red = 0, green = 0, blue = 0] = color.map((value) => {
      const channel = value / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const [dark = 0, light = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

const violet = token('brand-violet');
const page = token('surface-page');
const dot = over(
  token('brand-violet-text'),
  numberIn(FLUX, /color: color-mix\(in srgb, var\(--brand-violet-text\) (\d+)%/),
  page,
);
const dimmed = over(dot, 100 * numberIn(FLUX, /flux--dimmed \{\s*opacity: ([\d.]+)/), page);

const blockVeil = numberIn(BLOCK, /180deg,\s*color-mix\(in srgb, var\(--brand-violet\) (\d+)%/);
const block = (fill: number, under: Color) =>
  over(violet, blockVeil, over(token('surface'), fill, under));
const galleryCard = (under: Color) =>
  over(
    violet,
    numberIn(GALLERY, /90deg, color-mix\(in srgb, var\(--brand-violet\) (\d+)%/),
    over(
      token('surface-inset'),
      numberIn(GALLERY, /color-mix\(in srgb, var\(--surface-inset\) (\d+)%/),
      under,
    ),
  );

/** Le voile que le fond plein pose sous un texte sans bloc. */
const veiled = over(
  page,
  numberIn(FLUX, /--flux-veil: color-mix\(in srgb, var\(--surface-page\) (\d+)%/),
  dot,
);

const dimmedBlock = block(numberIn(BLOCK, /--block-fill, (\d+)%/), dimmed);

/** Une ombre floue ne garde, au-delà du bord de sa forme, que la moitié de son opacité au plus. */
const glowOf = (tier: string) =>
  over(
    token(`tier-${tier}`),
    numberIn(CARD, /drop-shadow\(0 0 26px color-mix\(in srgb, var\(--card-tier\) (\d+)%/) / 2,
    dimmedBlock,
  );

/** Les fonds au choix (ADR 0055), et les couleurs opaques de chacun. */
const BACKGROUNDS = [...CARD.matchAll(/data-background='(\w+)'\] \.pch-bg \{([^}]+)\}/g)].map(
  ([, name = '', css = '']) => ({
    name,
    colors: [...css.matchAll(/#([0-9a-f]{6})/g)].map(([, hex = '']): Color =>
      [0, 2, 4].map((start) => parseInt(hex.slice(start, start + 2), 16)),
    ),
  }),
);

describe('le contraste du texte sur les fonds au choix', () => {
  // Un fond se choisit au palier Élite : ses couleurs de texte et ses dunes.
  const elite = rule(CARD, ".pch-frame[data-rank='elite']");
  const dunes = numberIn(elite, /--dint: (\d+)%/) * numberIn(elite, /--dop: ([\d.]+)/);
  const lightest = (colors: readonly Color[], text: Color, cover: (under: Color) => Color) =>
    Math.min(
      ...colors.map((color) => contrast(text, cover(over(token('tier-elite'), dunes, color)))),
    );
  const veil = (selector: string) => {
    const percent = numberIn(
      rule(CARD, `.pch-frame[data-background] ${selector}`),
      /var\(--surface-inset\) (\d+)%/,
    );
    return (under: Color) => over(token('surface-inset'), percent, under);
  };

  it('tous les fonds du domaine ont leur style', () => {
    expect(BACKGROUNDS.map(({ name }) => name).sort()).toEqual([...CARD_BACKGROUNDS].sort());
  });

  it.each(BACKGROUNDS)('reste d’au moins 4,5:1 sur le fond $name', ({ colors }) => {
    expect(colors.length).toBeGreaterThan(1);
    // Le palier, le titre et les chiffres ont chacun leur voile.
    expect(lightest(colors, token('tier-elite-text'), veil('.pch-title'))).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(lightest(colors, token('tier-elite-text'), veil('.pch-tier'))).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(lightest(colors, token('ink-3'), veil('.pch-statpanel'))).toBeGreaterThanOrEqual(4.5);
  });
});

describe('le contraste du texte au-dessus d’une particule', () => {
  it('le calcul rend les valeurs connues des WCAG', () => {
    expect(contrast([255, 255, 255], [0, 0, 0])).toBeCloseTo(21);
    expect(contrast([119, 119, 119], [255, 255, 255])).toBeCloseTo(4.48, 2);
  });

  it.each([
    ['un bloc, fond atténué', dimmedBlock],
    ['un bloc, fond plein', block(numberIn(FLUX, /--block-fill: (\d+)%/), dot)],
    ['une carte de la galerie, fond atténué', galleryCard(dimmed)],
    ['aucun bloc, fond atténué', dimmed],
  ])('reste d’au moins 4,5:1 sur %s', (_, background) => {
    expect(contrast(token('ink-3'), background)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ['le pied de page', BARS, '.site-footer', '.site-footer p'],
    ['le prochain événement', HOME, '.home-next', '.home-next .home-next-date'],
    ['le lien du top 3', HOME, '.home-top3 h2', '.home-top3 h2 a'],
  ])('reste d’au moins 4,5:1 sur %s, sans bloc, fond plein', (_, css, zone, text) => {
    expect(rule(css, zone)).toContain('var(--flux-veil, transparent)');
    expect(contrast(textOf(css, text), veiled)).toBeGreaterThanOrEqual(4.5);
  });

  it('reste d’au moins 4,5:1 sur le bandeau de l’ancien site, fond plein', () => {
    const banner = rule(TOKENS, '.old-site-banner');
    const tint = numberIn(banner, /--tint: color-mix\(in srgb, var\(--brand-gold\) (\d+)%/);

    expect(banner).toContain('var(--flux-veil, transparent)');
    expect(
      contrast(textOf(TOKENS, '.old-site-banner'), over(token('brand-gold'), tint, veiled)),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ['un match', EDITION, '.ev-match summary:hover', '.ev-match summary:hover .ak-matchup-note'],
    ['une édition', EDITIONS, '.editions-row:hover', '.editions-row:hover .editions-row-type'],
  ])('reste d’au moins 4,5:1 sur la ligne survolée d’%s', (_, css, row, text) => {
    const background = tinted(css, row, dimmedBlock);

    expect(contrast(textOf(css, text), background)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(['elite', 'gold', 'silver', 'bronze'])(
    'reste d’au moins 4,5:1 sur le podium, dans la lueur d’une carte %s',
    (tier) => {
      const text = textOf(LEADERBOARD, '.lb-place-rank');

      expect(contrast(text, glowOf(tier))).toBeGreaterThanOrEqual(4.5);
    },
  );

  it('reste d’au moins 4,5:1 sur le podium quand la lueur d’une carte Élite est au plus fort', () => {
    const glow = colorIn(rule(CARD, ".pch-frame[data-rank='elite']"), 'glow');
    const strongest = numberIn(CARD, /0 0 46px color-mix\(in srgb, var\(--glow\) (\d+)%/);
    const background = over(glow, strongest / 2, dimmedBlock);

    expect(contrast(textOf(LEADERBOARD, '.lb-place-rank'), background)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('le texte blanc des boutons violets', () => {
  it.each(['brand-violet-button', 'brand-violet-button-hover'])('se lit sur --%s', (name) => {
    const percent = numberIn(
      TOKENS,
      new RegExp(`--${name}: color-mix\\(\\s*in srgb,\\s*var\\(--brand-violet\\) (\\d+)%`),
    );
    expect(contrast(token('ink'), over(violet, percent, page))).toBeGreaterThanOrEqual(4.5);
  });
});
