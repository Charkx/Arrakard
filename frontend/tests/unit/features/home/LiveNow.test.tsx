import type { LiveStream } from '@arrakis/backend/domain';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HomeEdition } from '#src/features/home/home.ts';
import type { ScheduledMatch } from '#src/shared/scheduled-matches.ts';
import { aHeader, anEntry, aScheduledMatch, openSite } from '#support/render.tsx';

const MINUTE = 60_000;
const LIVE: LiveStream = { channel: 'phares_tv', title: 'Ligue des Marées · J3' };
/** Une chaîne mieux placée que `LIVE` dans la liste des admins. */
const FIRST: LiveStream = { channel: 'arrakis_esport', title: 'Finale' };
const TODAY = '2026-12-15';

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['Date', 'setTimeout', 'clearTimeout'],
    now: new Date(`${TODAY}T20:00:00Z`),
  });
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

const STREAMED_TODAY = aHeader({
  editionId: 'e-soir',
  name: 'Soirée des phares',
  type: 'tournament',
  date: TODAY,
  streamed: true,
});
const NEXT = aHeader({ editionId: 'e-ih', name: 'ArrakIn House #6', date: '2026-12-20' });
const LEAGUE = aHeader({
  editionId: 'e-ligue',
  name: 'Ligue des Marées',
  type: 'league_div2',
  date: '2026-12-04',
  streamed: true,
});
const LEAGUE_NIGHT = aScheduledMatch({
  editionId: LEAGUE.editionId,
  startsAt: `${TODAY}T20:00:00.000Z`,
});

/** Laisse arriver les réponses déjà en route. */
const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
/** Minute par minute : React n'affiche une réponse, et n'arme l'attente suivante, qu'entre deux `act`. */
async function wait(ms: number) {
  for (let left = ms; left > 0; left -= MINUTE) {
    await act(() => vi.advanceTimersByTimeAsync(Math.min(left, MINUTE)));
  }
}

/** Ouvre l'accueil, avec un top 3 ; `answer` dit qui est en direct à chaque demande. */
async function openHome(
  answer: () => Promise<readonly LiveStream[]>,
  editions: readonly HomeEdition[] = [NEXT],
  scheduledMatches: readonly ScheduledMatch[] = [],
) {
  const loadLiveStatus = vi.fn(answer);
  const site = openSite('/', {
    home: { editions, scheduledMatches, players: [anEntry({ nickname: 'Amarre' })] },
    source: { loadLiveStatus },
  });
  await settle();
  return { ...site, loadLiveStatus };
}

const isLive = () => Promise.resolve([LIVE]);
const nobody = () => Promise.resolve([]);
const fails = () => Promise.reject(new Error('Fonction absente'));

const block = () => screen.queryByRole('region', { name: 'En direct' });
const theBlock = () => screen.getByRole('region', { name: 'En direct' });
const top3 = () => screen.queryByRole('region', { name: 'Le top 3 de la saison' });
const player = () => document.querySelector('iframe');
const launch = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Lancer la vidéo' }));
};

/** L'onglet passe au second plan, ou revient. */
function showTab(visibility: 'visible' | 'hidden') {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(visibility);
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

describe('l’accueil pendant un direct', () => {
  it('remplace la prochaine édition et le top 3 par le direct', async () => {
    await openHome(isLive);

    const zone = theBlock();
    expect(within(zone).getByRole('heading', { level: 2 }).textContent).toBe(LIVE.title);
    expect(zone.textContent).toContain('phares_tv');
    expect(
      within(zone).getByRole('link', { name: 'Regarder sur Twitch' }).getAttribute('href'),
    ).toBe('https://www.twitch.tv/phares_tv');
    expect(top3()).toBeNull();
    expect(screen.queryByRole('region', { name: NEXT.name })).toBeNull();
  });

  it('garde la prochaine édition en tête de l’agenda', async () => {
    const lan = aHeader({ editionId: 'e-lan', name: 'LAN', type: 'lan', date: '2027-02-13' });
    await openHome(isLive, [lan, NEXT]);

    const links = within(screen.getByRole('list', { name: 'Ensuite' })).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['ArrakIn House #6', '/event/e-ih'],
      ['LAN', '/event/e-lan'],
    ]);
  });

  it('range l’édition du jour parmi celles en cours', async () => {
    await openHome(isLive, [STREAMED_TODAY]);

    expect(screen.getByRole('list', { name: 'En cours' }).textContent).toContain(
      'Soirée des phares',
    );
  });

  it('sans titre, nomme la chaîne', async () => {
    await openHome(() => Promise.resolve([{ ...LIVE, title: '' }]));

    expect(within(theBlock()).getByRole('heading', { level: 2 }).textContent).toBe('phares_tv');
  });

  it('écrit le titre comme du texte, jamais comme du HTML', async () => {
    const title = '<img src=x onerror=alert(1)>';
    await openHome(() => Promise.resolve([{ ...LIVE, title }]));

    expect(within(theBlock()).getByRole('heading', { level: 2 }).textContent).toBe(title);
    expect(document.querySelector('img[src=x]')).toBeNull();
  });

  it('mène au match quand une seule édition diffusée a lieu ce jour-là', async () => {
    await openHome(isLive, [LEAGUE, NEXT], [LEAGUE_NIGHT]);

    const link = within(theBlock()).getByRole('link', { name: 'Le match : Ligue des Marées' });
    expect(link.textContent).toBe('Le match');
    expect(link.getAttribute('href')).toBe('/event/e-ligue');
  });

  it.each([
    ['la ligue du soir n’est pas diffusée', [{ ...LEAGUE, streamed: false }], [LEAGUE_NIGHT]],
    ['la ligue en cours ne joue pas ce soir', [LEAGUE], []],
    ['deux éditions diffusées ont lieu', [LEAGUE, STREAMED_TODAY], [LEAGUE_NIGHT]],
  ])('ne propose pas « Le match » quand %s', async (_case, editions, scheduled) => {
    await openHome(isLive, editions, scheduled);

    expect(within(theBlock()).queryByText('Le match')).toBeNull();
  });
});

describe('l’accueil hors direct', () => {
  it.each([
    ['personne n’est en direct', nobody],
    ['la question échoue', fails],
    ['la réponse n’arrive pas', () => new Promise<never>(() => undefined)],
  ])('montre la prochaine édition et le top 3 quand %s, sans erreur', async (_case, answer) => {
    await openHome(answer);

    expect(block()).toBeNull();
    expect(top3()).not.toBeNull();
    expect(screen.getByRole('region', { name: NEXT.name })).toBeDefined();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('pose la question sans attendre les données de l’accueil', () => {
    const loadLiveStatus = vi.fn(nobody);
    openSite('/', { source: { loadHome: () => new Promise(() => undefined), loadLiveStatus } });

    expect(loadLiveStatus).toHaveBeenCalledTimes(1);
  });
});

describe('le lecteur Twitch', () => {
  it('ne se charge qu’au clic : avant, rien ne vient de Twitch', async () => {
    const { container } = await openHome(isLive);

    expect(player()).toBeNull();
    // Le lien « Regarder sur Twitch » ne charge rien ; le reste de la page ne cite pas Twitch.
    expect(container.querySelectorAll('[src*="twitch"], [srcset*="twitch"]')).toHaveLength(0);
    expect(screen.getByText(/Twitch, qui pose alors des cookies/)).toBeDefined();
  });

  it('au clic, s’ouvre sur la chaîne, coupé du son, avec un nom, et prend le focus', async () => {
    await openHome(isLive);

    launch();

    const url = new URL(player()?.src ?? '');
    expect(url.origin + url.pathname).toBe('https://player.twitch.tv/');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      channel: 'phares_tv',
      parent: location.hostname,
      muted: 'true',
    });
    expect(player()?.title).toBe('Lecteur Twitch de phares_tv');
    expect(document.activeElement).toBe(player());
    expect(screen.queryByRole('button', { name: 'Lancer la vidéo' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Regarder sur Twitch' })).toBeDefined();
  });

  it('encode le nom de la chaîne dans les adresses', async () => {
    await openHome(() => Promise.resolve([{ ...LIVE, channel: 'a&b/c' }]));

    launch();

    expect(new URL(player()?.src ?? '').searchParams.get('channel')).toBe('a&b/c');
    expect(screen.getByRole('link', { name: 'Regarder sur Twitch' }).getAttribute('href')).toBe(
      'https://www.twitch.tv/a%26b%2Fc',
    );
  });

  it('continue quand la question est reposée, même si le titre change', async () => {
    let title = 'Demi-finale';
    await openHome(() => Promise.resolve([{ ...LIVE, title }]));
    launch();
    const before = player();

    title = 'Finale';
    await wait(2 * MINUTE);

    expect(within(theBlock()).getByRole('heading', { level: 2 }).textContent).toBe('Finale');
    expect(player()).toBe(before);
  });

  it('reste sur la chaîne lancée quand une chaîne mieux placée démarre', async () => {
    let live = [LIVE];
    await openHome(() => Promise.resolve(live));
    launch();
    const before = player();

    live = [FIRST, LIVE];
    await wait(2 * MINUTE);

    expect(player()).toBe(before);
    expect(within(theBlock()).getByRole('heading', { level: 2 }).textContent).toBe(LIVE.title);
  });

  it('sans vidéo lancée, la chaîne mieux placée passe devant', async () => {
    let live = [LIVE];
    await openHome(() => Promise.resolve(live));

    live = [FIRST, LIVE];
    await wait(2 * MINUTE);

    expect(within(theBlock()).getByRole('heading', { level: 2 }).textContent).toBe(FIRST.title);
  });

  it('s’arrête avec la chaîne lancée, revient à l’image fixe, et ne repart pas seule', async () => {
    let live = [FIRST, LIVE];
    await openHome(() => Promise.resolve(live));
    launch();

    live = [LIVE];
    await wait(2 * MINUTE);
    expect(player()).toBeNull();
    expect(screen.getByRole('button', { name: 'Lancer la vidéo' })).toBeDefined();

    live = [FIRST, LIVE];
    await wait(2 * MINUTE);
    expect(player()).toBeNull();
  });

  it('n’existe pas sur un écran trop étroit : il reste « Regarder sur Twitch »', async () => {
    const wide = window.matchMedia.bind(window);
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      Object.assign(wide(query), { matches: query === '(max-width: 447px)' }),
    );
    await openHome(isLive);

    expect(screen.queryByRole('button', { name: 'Lancer la vidéo' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Regarder sur Twitch' })).toBeDefined();
  });

  it('s’arrête quand l’écran devient trop étroit, au lieu de jouer caché', async () => {
    let matches = false;
    const listeners = new Set<() => void>();
    vi.spyOn(window, 'matchMedia').mockImplementation(
      () =>
        ({
          get matches() {
            return matches;
          },
          addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
          removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
        }) as unknown as MediaQueryList,
    );
    await openHome(isLive);
    launch();
    expect(player()).not.toBeNull();

    matches = true;
    act(() => {
      for (const listener of listeners) listener();
    });
    expect(player()).toBeNull();

    // Le téléphone retourné ne relance pas la vidéo.
    matches = false;
    act(() => {
      for (const listener of listeners) listener();
    });
    expect(player()).toBeNull();
  });
});

describe('reposer la question', () => {
  it('ne se fait pas quand personne n’est en direct, un jour sans édition diffusée', async () => {
    const { loadLiveStatus } = await openHome(nobody);

    await wait(10 * MINUTE);

    expect(loadLiveStatus).toHaveBeenCalledTimes(1);
  });

  it('se fait toutes les deux minutes pendant un direct, jusqu’à sa fin', async () => {
    const answers = [[LIVE], [LIVE], []];
    const { loadLiveStatus } = await openHome(() => Promise.resolve(answers.shift() ?? []));

    await wait(2 * MINUTE - 1);
    expect(loadLiveStatus).toHaveBeenCalledTimes(1);
    await wait(1);
    expect(loadLiveStatus).toHaveBeenCalledTimes(2);
    await wait(2 * MINUTE);
    expect(loadLiveStatus).toHaveBeenCalledTimes(3);
    expect(block()).toBeNull();
    expect(top3()).not.toBeNull();

    await wait(10 * MINUTE);
    expect(loadLiveStatus).toHaveBeenCalledTimes(3);
  });

  it('se fait un jour d’édition diffusée, et montre un direct qui commence', async () => {
    const answers = [[], [LIVE]];
    await openHome(() => Promise.resolve(answers.shift() ?? []), [STREAMED_TODAY]);
    expect(block()).toBeNull();

    await wait(2 * MINUTE);

    expect(block()).not.toBeNull();
  });

  it.each([
    // 0 h 30 à Paris le 16 : la veille en heure universelle.
    ['ce soir', LEAGUE, '2026-12-15T20:00:00.000Z', 2],
    ['demain, à Paris', LEAGUE, '2026-12-15T23:30:00.000Z', 1],
    ['ce soir, sans diffusion', { ...LEAGUE, streamed: false }, '2026-12-15T20:00:00.000Z', 1],
  ])('une ligue commencée, avec un match %s', async (_case, league, startsAt, asked) => {
    const { loadLiveStatus } = await openHome(
      nobody,
      [league],
      [aScheduledMatch({ editionId: league.editionId, startsAt })],
    );

    await wait(2 * MINUTE);

    expect(loadLiveStatus).toHaveBeenCalledTimes(asked);
  });

  it('un match de ce soir annulé n’en fait pas un jour de diffusion', async () => {
    const cancelled = { ...LEAGUE_NIGHT, ruling: { kind: 'cancelled' } } as const;
    const { loadLiveStatus } = await openHome(nobody, [LEAGUE], [cancelled]);

    await wait(2 * MINUTE);

    expect(loadLiveStatus).toHaveBeenCalledTimes(1);
  });

  it('se fait aussi après un échec, un jour d’édition diffusée', async () => {
    const { loadLiveStatus } = await openHome(fails, [STREAMED_TODAY]);

    await wait(4 * MINUTE);

    expect(loadLiveStatus).toHaveBeenCalledTimes(3);
  });

  it('attend qu’un onglet caché redevienne visible, puis se fait aussitôt', async () => {
    const { loadLiveStatus } = await openHome(isLive);
    showTab('hidden');
    await wait(10 * MINUTE);
    expect(loadLiveStatus).toHaveBeenCalledTimes(1);

    showTab('visible');
    await settle();

    expect(loadLiveStatus).toHaveBeenCalledTimes(2);
  });

  it('ne se fait pas plus tôt parce que l’onglet revient', async () => {
    const { loadLiveStatus } = await openHome(isLive);
    await wait(MINUTE);

    showTab('hidden');
    showTab('visible');
    await settle();

    expect(loadLiveStatus).toHaveBeenCalledTimes(1);
  });

  it('un échec isolé ne coupe pas le direct ; un second de suite le retire', async () => {
    let answer: () => Promise<readonly LiveStream[]> = isLive;
    await openHome(() => answer());
    launch();

    answer = fails;
    await wait(2 * MINUTE);
    expect(player()).not.toBeNull();

    await wait(2 * MINUTE);
    expect(block()).toBeNull();
    expect(top3()).not.toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('un direct retiré par deux échecs revient quand la panne se termine', async () => {
    const answers = [isLive, fails, fails, fails, isLive];
    await openHome(() => (answers.shift() ?? isLive)());

    await wait(6 * MINUTE);
    expect(block()).toBeNull();
    await wait(2 * MINUTE);
    expect(block()).not.toBeNull();
  });

  it('une réponse entre deux échecs remet le compte à zéro', async () => {
    const answers = [isLive, fails, isLive, fails];
    await openHome(() => (answers.shift() ?? fails)());

    await wait(6 * MINUTE);

    expect(block()).not.toBeNull();
  });

  it('s’arrête quand on quitte l’accueil', async () => {
    const { loadLiveStatus, unmount } = await openHome(isLive);

    unmount();
    await vi.advanceTimersByTimeAsync(10 * MINUTE);

    expect(loadLiveStatus).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});
