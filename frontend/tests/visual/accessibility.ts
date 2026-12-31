import type { Page } from '@playwright/test';

/** Un texte affiché : sa couleur, et les rectangles qu'il occupe. */
interface ShownText {
  readonly text: string;
  readonly color: readonly number[];
  readonly boxes: readonly (readonly [x: number, y: number, width: number, height: number])[];
}

/**
 * Ce qui gêne un lecteur d'écran, le clavier ou une vue faible sur la page affichée :
 * une phrase par défaut, aucune si tout va bien. Des contrôles simples, sans outil
 * dédié : ils ne remplacent pas un essai avec un vrai lecteur d'écran.
 */
export async function accessibilityProblems(page: Page): Promise<string[]> {
  // Ce qui est replié se lit aussi, dont le détail d'un match : on ouvre tout le temps de la mesure.
  const setOpen = async (open: boolean) => {
    await page.locator('main details').evaluateAll((all, value) => {
      for (const details of all) (details as HTMLDetailsElement).open = value;
    }, open);
    await page.locator(`.ak-series-toggle[aria-expanded="${String(!open)}"]`).evaluateAll((all) => {
      for (const toggle of all) (toggle as HTMLButtonElement).click();
    });
  };
  await setOpen(true);
  // La barre du haut suit la fenêtre : en haut de page, elle ne couvre aucun texte.
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  const problems = [...(await structureProblems(page)), ...(await contrastProblems(page))];
  await setOpen(false);
  return problems;
}

/** Les titres, les noms des contrôles et des repères, la taille des cibles. */
async function structureProblems(page: Page): Promise<string[]> {
  const problems = await page.evaluate(() => {
    const found: string[] = [];
    const shown = (element: Element) => element.checkVisibility({ visibilityProperty: true });

    let level = 0;
    for (const heading of document.querySelectorAll('h1, h2, h3, h4, h5, h6')) {
      if (!shown(heading)) continue;
      const next = Number(heading.tagName.slice(1));
      if (next > level + 1) {
        found.push(`Titre h${String(next)} après h${String(level)} : ${heading.textContent}`);
      }
      level = next;
    }
    const mainTitles = document.querySelectorAll('h1').length;
    if (mainTitles !== 1) found.push(`${String(mainTitles)} titres h1`);

    for (const landmark of document.querySelectorAll('nav, aside, table')) {
      if (shown(landmark) && !landmark.matches('[aria-label], [aria-labelledby]')) {
        found.push(`Sans nom : ${landmark.tagName.toLowerCase()}.${landmark.className}`);
      }
    }

    // 24 px, ou assez de place autour (WCAG 2.5.8) : un doigt n'en touche pas deux.
    const targets = [
      ...document.querySelectorAll('main :is(a, button, input, select, textarea, summary)'),
    ]
      .map((element) => element.closest('label') ?? element)
      .filter(shown)
      .map((element) => ({ element, box: element.getBoundingClientRect() }));
    for (const { element, box } of targets) {
      if (box.width >= 24 && box.height >= 24) continue;
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      const near = targets.find(
        (other) =>
          other.element !== element &&
          !other.element.contains(element) &&
          !element.contains(other.element) &&
          Math.hypot(
            Math.max(other.box.left - x, 0, x - other.box.right),
            Math.max(other.box.top - y, 0, y - other.box.bottom),
          ) < 12,
      );
      if (near) found.push(`Trop près pour le doigt : ${element.textContent}`);
    }
    return found;
  });

  // Le nom calculé par le navigateur, celui qu'annonce un lecteur d'écran.
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  for (const { ignored, role, name, properties } of nodes) {
    const focusable = properties?.some((p) => p.name === 'focusable' && p.value.value === true);
    const kind = String(role?.value);
    if (ignored || !focusable || ['RootWebArea', 'main', 'generic'].includes(kind)) continue;
    if (!name?.value) problems.push(`Contrôle sans nom : ${kind}`);
  }
  return problems;
}

/**
 * Le contraste de chaque texte, mesuré sur l'image de la page : la couleur du texte
 * face aux pixels qui sont vraiment derrière lui, dégradés et transparences compris.
 */
async function contrastProblems(page: Page): Promise<string[]> {
  // La barre du bas suit la fenêtre et couvre le contenu : chacun se mesure à part.
  const bar = await measureTexts(page, '.bottom-bar', '');
  const rest = await measureTexts(page, 'body', '.bottom-bar');
  return [...bar, ...rest];
}

async function measureTexts(page: Page, zone: string, hidden: string): Promise<string[]> {
  const texts = await page.evaluate(readTexts, { zone, hidden });
  if (texts.length === 0) return [];
  // `-webkit-text-fill-color` cache les lettres sans toucher à `currentColor`.
  const hideTexts = await page.addStyleTag({
    content: `*, *::before, *::after, *::placeholder {
      -webkit-text-fill-color: transparent !important; text-shadow: none !important; }
      svg text { fill: transparent !important; }
      ${hidden || 'no-element'} { visibility: hidden !important; }`,
  });
  const image = await page.screenshot({ fullPage: true, animations: 'disabled' });
  await hideTexts.evaluate((style) => {
    (style as HTMLStyleElement).remove();
  });
  return page.evaluate(measureContrast, { image: image.toString('base64'), texts });
}

/** Dans la page : les textes visibles, hors ceux des contrôles inactifs (exclus des WCAG). */
function readTexts({ zone, hidden }: { zone: string; hidden: string }): ShownText[] {
  const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!pen) throw new Error('Pas de canvas.');
  /** La couleur rouge, vert, bleu et opacité, quelle que soit son écriture. */
  const colorOf = (element: Element, pseudo?: string) => {
    pen.clearRect(0, 0, 1, 1);
    const style = getComputedStyle(element, pseudo);
    // Le texte d'un dessin prend sa couleur de `fill`.
    pen.fillStyle = element instanceof SVGElement ? style.fill : style.color;
    pen.fillRect(0, 0, 1, 1);
    const [red = 0, green = 0, blue = 0, alpha = 0] = pen.getImageData(0, 0, 1, 1).data;
    let opacity = alpha / 255;
    for (let e: Element | null = element; e; e = e.parentElement) {
      opacity *= Number(getComputedStyle(e).opacity);
    }
    return [red, green, blue, opacity];
  };
  const boxOf = ({ x, y, width, height }: DOMRect, inset = 0) =>
    [x + scrollX + inset, y + scrollY + inset, width - 2 * inset, height - 2 * inset] as const;

  const isMeasured = (element: Element) =>
    element.closest(zone) !== null &&
    (hidden === '' || element.closest(hidden) === null) &&
    element.checkVisibility({ visibilityProperty: true }) &&
    element.closest('.sr-only, .skip-link, script, style, option, :disabled') === null;

  const texts: ShownText[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const element = walker.currentNode.parentElement;
    const text = walker.currentNode.textContent?.trim() ?? '';
    if (!element || text === '' || !isMeasured(element)) continue;
    const range = document.createRange();
    range.selectNodeContents(walker.currentNode);
    const boxes = [...range.getClientRects()].flatMap((box) => {
      // Coupé par « … » ou par un tableau qui défile, seule sa partie visible compte.
      let { left, right } = box;
      for (let e: Element | null = element; e; e = e.parentElement) {
        if (getComputedStyle(e).overflowX === 'visible') continue;
        const frame = e.getBoundingClientRect();
        left = Math.max(left, frame.left);
        right = Math.min(right, frame.right);
      }
      if (right - left < 2 || box.height < 2) return [];
      return [new DOMRect(left, box.y, right - left, box.height)];
    });
    if (boxes.length > 0) {
      texts.push({ text, color: colorOf(element), boxes: boxes.map((box) => boxOf(box)) });
    }
  }
  for (const field of document.querySelectorAll<HTMLInputElement>(
    // Un sélecteur de couleur montre une pastille, un curseur sa position : sans texte.
    'input:not([type=checkbox], [type=radio], [type=file], [type=color], [type=range]), select, textarea',
  )) {
    if (!isMeasured(field)) continue;
    const empty = field.value === '' && field.placeholder;
    texts.push({
      text: field.value || field.placeholder || field.tagName,
      color: colorOf(field, empty ? '::placeholder' : undefined),
      boxes: [boxOf(field.getBoundingClientRect(), 6)],
    });
  }
  return texts;
}

/** Dans la page : le contraste des WCAG 2, pixel par pixel. */
async function measureContrast({
  image,
  texts,
}: {
  image: string;
  texts: ShownText[];
}): Promise<string[]> {
  const bytes = Uint8Array.from(atob(image), (letter) => letter.charCodeAt(0));
  const picture = await createImageBitmap(new Blob([bytes]));
  const pen = new OffscreenCanvas(picture.width, picture.height).getContext('2d', {
    willReadFrequently: true,
  });
  if (!pen) throw new Error('Pas de canvas.');
  pen.drawImage(picture, 0, 0);
  const linear = (value: number) =>
    value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4;
  const luminance = (red: number, green: number, blue: number) =>
    0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);

  return texts.flatMap(({ text, color: [red = 0, green = 0, blue = 0, opacity = 1], boxes }) => {
    const ratios: number[] = [];
    for (const [x, y, width, height] of boxes) {
      const { data } = pen.getImageData(x, y, Math.max(1, width), Math.max(1, height));
      for (let i = 0; i < data.length; i += 4) {
        const [r = 0, g = 0, b = 0, painted = 0] = data.subarray(i, i + 4);
        if (painted === 0) continue; // Hors de l'image.
        const mix = (top: number, under: number) => top * opacity + under * (1 - opacity);
        const a = luminance(mix(red, r), mix(green, g), mix(blue, b));
        const c = luminance(r, g, b);
        ratios.push((Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05));
      }
    }
    ratios.sort((a, b) => a - b);
    // Les 5 % les plus faibles sont ce qui borde le texte : un filet, une flèche, une étoile.
    const ratio = ratios[Math.floor(ratios.length * 0.05)] ?? 21;
    return ratio < 4.5 ? [`Contraste ${ratio.toFixed(2)} : ${text.slice(0, 40)}`] : [];
  });
}
