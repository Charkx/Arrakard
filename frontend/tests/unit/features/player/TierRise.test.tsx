import { act, cleanup, configure, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Tier } from '@arrakis/backend/domain';
import type { AuthSource, MyCard } from '#src/data/auth-source.ts';
import type { PlayerCustomization } from '#src/features/player/customization.ts';
import { aProfile, NOBODY, openSite } from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

/** Un membre connecté, à qui cette carte est liée. */
const ownerOf = (playerId: string, myCard?: AuthSource['myCard']): AuthSource => ({
  ...NOBODY,
  hasSavedSession: () => true,
  currentUser: () =>
    Promise.resolve({ accountId: 'u-1', name: 'Gardien', role: 'member', adminExpired: false }),
  myCard: myCard ?? (() => Promise.resolve({ playerId, nickname: 'Lanterne', seasonRating: null })),
});

interface Visit {
  readonly auth?: AuthSource;
  readonly seasonId?: string;
  readonly customization?: PlayerCustomization;
}

/** Ouvre la page de Lanterne, avec cette note ; par défaut, c'est sa propre page. */
async function visit(
  rating: number,
  tier: Tier,
  { auth = ownerOf('p-lanterne'), seasonId = 's-3', customization }: Visit = {},
) {
  cleanup();
  const { season } = aProfile();
  if (season === null) throw new Error('La fiche de test a une saison.');
  const profile = aProfile({ seasonId, season: { ...season, rating, tier } });
  openSite('/player/p-lanterne', {
    players: { 'p-lanterne': { profile, matches: [], customization } },
    auth,
  });
  await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
  // Le compte et sa carte se lisent après la page.
  await wait(50);
}

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** Le temps que l'animation finisse : elle dure moins de deux secondes. */
const celebrationEnds = () => wait(2000);

/** Le palier et la note de chaque carte affichée, l'ancienne marquée. */
const cards = () =>
  [...document.querySelectorAll('.pch-frame')].map((card) => {
    const rank = `${String(card.getAttribute('data-rank'))} ${String(card.querySelector('.pch-ovr')?.textContent)}`;
    return card.closest('[aria-hidden="true"][inert]') ? `${rank} (décor)` : rank;
  });
/** La zone d'annonce, celle du harnais (`<output>`) mise à part. */
const announcement = () =>
  screen.queryAllByRole('status').find((zone) => !zone.matches('output'))?.textContent;

describe('une montée de palier, sur sa propre page', () => {
  it('se fête sur la carte, puis se dit', async () => {
    await visit(78, 'silver');

    await visit(80, 'gold');

    expect(cards()).toEqual(['or 80', 'argent 78 (décor)']);
    await celebrationEnds();
    expect(cards()).toEqual(['or 80']);
    expect(announcement()).toBe('Tu passes OrTa note passe de 78 à 80.');
  });

  it('laisse sa place à la barre des sections, pour tenir au-dessus de la barre du bas', async () => {
    const parts = () => screen.queryByRole('navigation', { name: 'Dans cette page' });
    await visit(78, 'silver');
    expect(parts()).not.toBeNull();
    await visit(80, 'gold');
    expect(parts()).toBeNull();
    // Elle ne revient pas à la fermeture : la carte descendrait sous les yeux du joueur.
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(parts()).toBeNull();
  });

  it('garde une zone d’annonce vide pendant l’animation, pour que le lecteur d’écran la connaisse', async () => {
    await visit(78, 'silver');

    await visit(80, 'gold');

    expect(announcement()).toBe('');
    expect(screen.queryByRole('button', { name: 'Fermer' })).not.toBeNull();
  });

  it('ne se rejoue pas quand on recharge la page, même pendant l’animation', async () => {
    await visit(78, 'silver');
    await visit(80, 'gold');

    await visit(80, 'gold');

    expect(cards()).toEqual(['or 80']);
    await celebrationEnds();
    expect(announcement()).toBeUndefined();
  });

  it('se fête une seule fois quand React affiche la page deux fois (mode strict)', async () => {
    configure({ reactStrictMode: true });
    try {
      await visit(78, 'silver');
      await visit(80, 'gold');
      expect(cards()).toEqual(['or 80', 'argent 78 (décor)']);
      await celebrationEnds();
      expect(announcement()).toBe('Tu passes OrTa note passe de 78 à 80.');

      await visit(80, 'gold');
      expect(cards()).toEqual(['or 80']);
    } finally {
      configure({ reactStrictMode: false });
    }
  });

  it('part de la dernière note vue, même si le palier n’avait pas changé', async () => {
    await visit(72, 'silver');
    await visit(78, 'silver');

    await visit(80, 'gold');

    await celebrationEnds();
    expect(announcement()).toContain('de 78 à 80');
  });

  it('se fête de nouveau après une baisse', async () => {
    await visit(80, 'gold');
    await visit(78, 'silver');

    await visit(81, 'gold');

    expect(cards()).toEqual(['or 81', 'argent 78 (décor)']);
  });

  it('existe aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    await visit(78, 'silver');
    await visit(80, 'gold');

    await celebrationEnds();

    expect(announcement()).toBe('You’ve reached GoldYour rating went from 78 to 80.');
    expect(screen.getByRole('button', { name: 'Close' })).toBeDefined();
  });

  it('se dit tout de suite, sans mouvement, quand les animations sont réduites', async () => {
    const matchMedia = window.matchMedia.bind(window);
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      Object.assign(matchMedia(query), { matches: query === '(prefers-reduced-motion: reduce)' }),
    );
    await visit(78, 'silver');

    await visit(80, 'gold');

    expect(cards()).toEqual(['or 80']);
    await wait(100);
    expect(announcement()).toBe('Tu passes OrTa note passe de 78 à 80.');
  });

  it('ne montre pas sur l’ancienne carte un titre que l’ancien palier ne permettait pas', async () => {
    const customization: PlayerCustomization = {
      look: { title: 'regular', background: null },
      mainRiotId: null,
      career: {
        games: 12,
        wins: 6,
        kills: 24,
        deaths: 48,
        assists: 24,
        roles: ['JGL'],
        teams: ['PHA'],
        eventMvps: 0,
        seasonRating: { rating: 72, impact: 60, consistency: 60, clutch: 60 },
      },
    };
    await visit(68, 'bronze');

    await visit(72, 'silver', { customization });

    const titles = [...document.querySelectorAll('.pch-frame')].map(
      (card) => card.querySelector('.pch-title')?.textContent,
    );
    expect(titles).toEqual(['Habitué', undefined]);
  });
});

describe('le message d’une montée de palier', () => {
  it('ne prend pas le focus en arrivant', async () => {
    await visit(78, 'silver');
    await visit(80, 'gold');

    await celebrationEnds();

    expect(document.activeElement).toBe(document.body);
  });

  it('se ferme avec « Fermer », qui rend le focus à la carte', async () => {
    await visit(78, 'silver');
    await visit(80, 'gold');
    await celebrationEnds();
    const button = screen.getByRole('button', { name: 'Fermer' });

    button.focus();
    fireEvent.click(button);

    expect(screen.queryByText('Tu passes')).toBeNull();
    expect(document.activeElement?.className).toBe('pp-card');
  });
});

describe('rien à fêter', () => {
  it.each<[string, () => Promise<void>]>([
    ['à la première visite', () => visit(80, 'gold')],
    [
      'à une baisse',
      async () => {
        await visit(80, 'gold');
        await visit(78, 'silver');
      },
    ],
    [
      'au changement de saison',
      async () => {
        await visit(78, 'silver', { seasonId: 's-2' });
        await visit(80, 'gold', { seasonId: 's-3' });
      },
    ],
    [
      'à un visiteur, sur le même navigateur',
      async () => {
        await visit(78, 'silver');
        await visit(80, 'gold', { auth: NOBODY });
      },
    ],
    [
      'sur la page d’un autre joueur',
      async () => {
        await visit(78, 'silver', { auth: ownerOf('p-brise') });
        await visit(80, 'gold', { auth: ownerOf('p-brise') });
      },
    ],
  ])('%s', async (_case, visits) => {
    await visits();

    expect(cards()).toHaveLength(1);
    await celebrationEnds();
    expect(announcement()).toBeUndefined();
  });

  it.each([
    ['illisible', '{'],
    ['vide', 'null'],
    ['d’un palier inconnu', '{"seasonId":"s-3","tier":"diamond","rating":78}'],
    ['sans note', '{"seasonId":"s-3","tier":"silver"}'],
    ['sans saison', '{"tier":"silver","rating":78}'],
  ])('avec une mémoire %s : c’est une première visite', async (_case, kept) => {
    await visit(78, 'silver');
    const [key] = Object.keys(localStorage);
    if (key === undefined) throw new Error('Rien n’a été retenu.');
    localStorage.setItem(key, kept);

    await visit(80, 'gold');

    expect(cards()).toEqual(['or 80']);
  });

  it('quand le navigateur ne garde rien : la page s’affiche normalement', async () => {
    const closed = () => {
      throw new Error('Stockage fermé.');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(closed);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(closed);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(closed);
    await visit(78, 'silver');

    await visit(80, 'gold');

    expect(cards()).toEqual(['or 80']);
    expect(screen.getByRole('region', { name: 'Sa note' })).toBeDefined();
  });
});

describe('tant que le compte se lit', () => {
  /** Une carte liée qu'on ne connaît qu'au moment choisi. */
  const lateCard = () => {
    const { promise, resolve } = Promise.withResolvers<MyCard | null>();
    return { auth: ownerOf('p-lanterne', () => promise), resolve };
  };

  it('garde l’ancienne carte, puis joue l’animation en entier', async () => {
    await visit(78, 'silver');
    const { auth, resolve } = lateCard();

    await visit(80, 'gold', { auth });
    await celebrationEnds();
    expect(cards()).toEqual(['or 80', 'argent 78 (décor)']);
    expect(announcement()).toBe('');

    resolve({ playerId: 'p-lanterne', nickname: 'Lanterne', seasonRating: null });
    await celebrationEnds();
    expect(cards()).toEqual(['or 80']);
    expect(announcement()).toContain('Tu passes Or');
  });

  it('montre la nouvelle carte sans rien fêter si ce n’est pas la sienne', async () => {
    await visit(78, 'silver');
    const { auth, resolve } = lateCard();
    await visit(80, 'gold', { auth });

    resolve({ playerId: 'p-brise', nickname: 'Brise', seasonRating: null });
    await wait(0);

    expect(cards()).toEqual(['or 80']);
    expect(announcement()).toBeUndefined();
  });
});
