import { readFileSync } from 'node:fs';
import { BADGE_RARITIES, CARD_BACKGROUNDS } from '@arrakis/backend/domain';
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
const BUTTON = read('shared/components/button.css');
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
    numberIn(CARD, /box-shadow: 0 0 52px color-mix\(in srgb, var\(--card-tier\) (\d+)%/) / 2,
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
      /var\(--bg2\) (\d+)%/,
    );
    return (under: Color) => over(colorIn(elite, 'bg2'), percent, under);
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
    expect(
      lightest(colors, token('tier-elite-text'), veil('.pch-badge-name')),
    ).toBeGreaterThanOrEqual(4.5);
  });
});

/** Le voile du panneau des sous-notes, en %. */
const PANEL_VEIL = numberIn(rule(CARD, '.pch-statpanel'), /var\(--bg2\) (\d+)%/);

/** Un dégradé du voile : l'opacité de chaque arrêt, et sa place, de 0 à 1. */
const scrimStops = (angle: number) =>
  [
    ...(new RegExp(`linear-gradient\\(\\s*${String(angle)}deg,([^;]*?%)\\s*\\)`)
      .exec(rule(CARD, '.pch-scrim'))?.[1]
      ?.matchAll(/var\(--bg2\) (\d+)%, transparent\) (\d+)%/g) ?? []),
  ].map(([, opacity, place]) => ({ opacity: Number(opacity) / 100, place: Number(place) / 100 }));

const opacityAt = (stops: ReturnType<typeof scrimStops>, place: number): number => {
  const next = stops.findIndex((stop) => stop.place >= place);
  const [from, to] = [stops[next - 1], stops[next]];
  if (to === undefined) return stops.at(-1)?.opacity ?? 0;
  if (from === undefined) return to.opacity;
  const progress = (place - from.place) / (to.place - from.place);
  return from.opacity + (to.opacity - from.opacity) * progress;
};

describe('le contraste du texte sur la photo en plein cadre d’un Élite', () => {
  const elite = rule(CARD, ".pch-frame[data-rank='elite']");
  const [down, across] = [scrimStops(180), scrimStops(90)];
  /** Une photo toute blanche, le pire cas, sous le voile à cette place de la carte (320 × 532). */
  const photoAt = (x: number, y: number): Color => {
    const veil = colorIn(elite, 'bg2');
    const side = over(veil, 100 * opacityAt(across, x / 320), [255, 255, 255]);
    return over(veil, 100 * opacityAt(down, y / 532), side);
  };
  /** Le contraste le plus faible du texte dans cette zone de la carte. */
  const weakest = (
    text: Color,
    [left, right]: readonly [number, number],
    [top, bottom]: readonly [number, number],
    cover: (under: Color) => Color = (under) => under,
  ) =>
    Math.min(
      ...[left, right].flatMap((x) =>
        Array.from({ length: bottom - top + 1 }, (_, i) =>
          contrast(text, cover(photoAt(x, top + i))),
        ),
      ),
    );

  // Les zones suivent la mise en page de la carte : `.pch-content` et ses hauteurs fixes.
  it('le pseudo atteint 4,5:1', () => {
    expect(weakest(token('ink'), [20, 300], [64, 112])).toBeGreaterThanOrEqual(4.5);
  });

  it('la note, en très grands chiffres, atteint 3:1', () => {
    expect(weakest(token('ink'), [20, 130], [100, 190])).toBeGreaterThanOrEqual(3);
  });

  it('le titre atteint 4,5:1', () => {
    expect(weakest(token('tier-elite-text'), [20, 300], [308, 342])).toBeGreaterThanOrEqual(4.5);
  });

  it('le nom des badges atteint 4,5:1', () => {
    expect(weakest(token('tier-elite-text'), [20, 300], [380, 412])).toBeGreaterThanOrEqual(4.5);
  });

  it('les sous-notes et la saison atteignent 4,5:1', () => {
    const text = weakest(token('ink-3'), [20, 300], [400, 516], (under) =>
      over(colorIn(elite, 'bg2'), PANEL_VEIL, under),
    );
    expect(text).toBeGreaterThanOrEqual(4.5);
  });
});

describe('le contraste du texte sur le fond de chaque palier', () => {
  it.each(['bronze', 'argent', 'or', 'elite'])('reste d’au moins 4,5:1 au palier %s', (rank) => {
    const tier = rule(CARD, `.pch-frame[data-rank='${rank}']`);
    const name = /--card-tier: var\(--([\w-]+)\)/.exec(tier)?.[1] ?? '';
    const dunes = numberIn(tier, /--dint: (\d+)%/) * numberIn(tier, /--dop: ([\d.]+)/);
    const lightest = over(token(name), dunes, colorIn(tier, 'bg1'));

    expect(contrast(token(`${name}-text`), lightest)).toBeGreaterThanOrEqual(4.5);
    // Les libellés sont dans le panneau des sous-notes, qui assombrit le fond.
    const panel = over(colorIn(tier, 'bg2'), PANEL_VEIL, lightest);
    expect(contrast(token('ink-3'), panel)).toBeGreaterThanOrEqual(4.5);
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

  it.each([
    ['un match', EDITION, '.ev-match-head:hover', '.ev-match-head:hover .ak-matchup-note'],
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
});

describe('le bouton discret', () => {
  it('son texte se lit aussi au survol', () => {
    expect(rule(BUTTON, '.ak-button:hover')).toContain('background: var(--line);');
    expect(contrast(textOf(BUTTON, '.ak-button'), token('line'))).toBeGreaterThanOrEqual(4.5);
  });
});

describe('les couleurs de rareté', () => {
  const IDENTITY = read('shared/identity/identity.css');

  it.each(BADGE_RARITIES)('%s : le mot se lit à 4,5:1 sur un bloc, le contour à 3:1', (rarity) => {
    const word = rule(IDENTITY, `.ak-rarity--${rarity}`);
    const name = /color: var\(--([\w-]+)\)/.exec(word)?.[1] ?? '';

    expect(contrast(token(name), dimmedBlock)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token(`rarity-${rarity}`), dimmedBlock)).toBeGreaterThanOrEqual(3);
  });
});

describe('les boutons violets', () => {
  it.each(['brand-violet-button', 'brand-violet-button-hover'])(
    'le texte blanc se lit sur --%s',
    (name) => {
      expect(contrast(token('ink'), token(name))).toBeGreaterThanOrEqual(4.5);
    },
  );

  // Leur violet se détache peu du fond de page : c'est le filet qui montre leur forme.
  it('un filet les détache du fond de page', () => {
    expect(rule(BUTTON, '.ak-button')).toContain('border: 1px solid');
    expect(rule(BUTTON, '.ak-button--primary')).toContain('border-color: var(--line-strong)');
    expect(contrast(token('line-strong'), page)).toBeGreaterThanOrEqual(3);
  });
});

describe('le contraste du texte sur un fond surélevé', () => {
  it.each([
    'ink',
    'ink-2',
    'ink-3',
    'brand-violet-text',
    'accent',
    'positive',
    'negative',
    'tier-elite-text',
    'tier-gold-text',
    'tier-silver-text',
    'tier-bronze-text',
  ])('--%s y atteint 4,5:1', (name) => {
    expect(contrast(token(name), token('surface-raised'))).toBeGreaterThanOrEqual(4.5);
  });
});
