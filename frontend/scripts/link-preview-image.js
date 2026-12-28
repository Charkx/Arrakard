// Les images fixes des aperçus de lien (ADR 0057), celle d'un récap et celle du site, pour une
// fiche de joueur, photographiées dans le navigateur de Playwright. À relancer si la charte change :
// `pnpm --filter @arrakis/frontend link-preview-image`.
//
// Le dépôt est public et ces images partent sur Discord : ni donnée, ni nom de joueur.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const WIDTH = 1200;
const HEIGHT = 630;
const root = join(import.meta.dirname, '..');

/** Chaque image de `public/`, et ce qui s'écrit sous « ARRAKARD ». */
const IMAGES = [
  { file: 'recap-link-preview.png', subtitle: '<p>RÉCAP</p>' },
  { file: 'link-preview.png', subtitle: '' },
];

/** Les couleurs et les polices de la charte, lues dans la feuille de style du site (ADR 0041). */
const [tokens] = /:root \{.*?\n\}/s.exec(readFileSync(join(root, 'src/styles.css'), 'utf8')) ?? [];
if (tokens === undefined) throw new Error('Charte introuvable dans src/styles.css.');

const font = (family, file) =>
  `@font-face { font-family: '${family}'; src: url(data:font/woff2;base64,${readFileSync(
    join(root, 'public/fonts', file),
  ).toString('base64')}); font-weight: 400 700; }`;

/** Un tirage toujours identique : relancer le script redonne la même image. */
let seed = 7;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Le fond Flux du site, arrêté : des points, et un trait entre les plus proches.
const dots = Array.from({ length: 110 }, () => ({
  x: random() * WIDTH,
  y: random() * HEIGHT,
  radius: random() * 2.6 + 1,
}));
const LINK_DISTANCE = 125;
const links = dots.flatMap((a, i) =>
  dots.slice(i + 1).flatMap((b) => {
    const distance = Math.hypot(a.x - b.x, a.y - b.y);
    if (distance > LINK_DISTANCE) return [];
    const opacity = (0.4 * (1 - distance / LINK_DISTANCE)).toFixed(2);
    return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke-opacity="${opacity}"/>`;
  }),
);
const points = dots.map(({ x, y, radius }) => `<circle cx="${x}" cy="${y}" r="${radius}"/>`);

const htmlOf = (subtitle) => `<!doctype html><html lang="fr"><meta charset="utf-8"><style>
${font('Bebas Neue', 'bebas-neue-latin.woff2')}
${font('DM Sans', 'dm-sans-latin.woff2')}
${tokens}
body {
  position: relative; margin: 0; width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden;
  background:
    radial-gradient(circle at 78% 12%, color-mix(in srgb, var(--brand-violet) 38%, transparent), transparent 70%),
    var(--surface-page);
}
svg { position: absolute; inset: 0; stroke: var(--brand-violet); }
circle { stroke: none; fill: color-mix(in srgb, var(--brand-violet-text) 60%, var(--surface-page)); }
main {
  --corner: 72px;
  box-sizing: border-box; padding-top: 24px;
  position: absolute; inset: 64px; display: flex; flex-direction: column;
  align-items: center; justify-content: center; text-align: center;
  background:
    linear-gradient(var(--accent), var(--accent)) top left / var(--corner) 6px no-repeat,
    linear-gradient(var(--accent), var(--accent)) top left / 6px var(--corner) no-repeat,
    linear-gradient(var(--brand-violet), var(--brand-violet)) bottom right / var(--corner) 6px no-repeat,
    linear-gradient(var(--brand-violet), var(--brand-violet)) bottom right / 6px var(--corner) no-repeat,
    var(--surface);
  box-shadow: inset 0 0 0 2px var(--line);
}
h1 { margin: 0; font: 400 258px / 0.86 var(--font-display); letter-spacing: 0.03em; color: var(--ink); }
h1 span { color: var(--brand-violet-text); }
p {
  margin: 26px 0 0; padding-left: 0.3em;
  font: 400 92px / 1 var(--font-display); letter-spacing: 0.3em; color: var(--accent);
}
</style>
<svg viewBox="0 0 ${WIDTH} ${HEIGHT}">${links.join('')}${points.join('')}</svg>
<main><h1><span>A</span>RRAKARD</h1>${subtitle}</main></html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  for (const { file, subtitle } of IMAGES) {
    await page.setContent(htmlOf(subtitle));
    await page.evaluate('document.fonts.ready');
    await page.screenshot({ path: join(root, 'public', file) });
  }
} finally {
  await browser.close();
}
