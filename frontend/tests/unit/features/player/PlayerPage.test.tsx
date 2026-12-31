import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SeasonRatingView } from '#src/features/player/player.ts';
import { withClipboard } from '#support/clipboard.ts';
import {
  aBadge,
  aHistoryGame,
  aHistorySeries,
  aMatch,
  anEntry,
  anUpcomingInhouse,
  aProfile,
  aSeasonPage,
  goBack,
  openSite,
  type PlayerPageDraft,
} from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

/** La note de saison de la fiche de test. */
function aSeason(): SeasonRatingView {
  const { season } = aProfile();
  if (!season) throw new Error('La fiche de test a une saison.');
  return season;
}

const lanterne = { profile: aProfile(), matches: [aMatch()] };

/** Deux saisons jouées : celle en cours, et la première. */
const TWO_SEASONS = [
  { seasonId: 's-3', name: 'Saison 3', rating: aSeason() },
  { seasonId: 's-1', name: 'Saison 1', rating: { ...aSeason(), rating: 71, tier: 'silver' } },
] as const;

describe('le profil d’un joueur', () => {
  it('s’ouvre depuis le classement, à l’adresse de la v1', async () => {
    openSite('/seasons', {
      seasonPage: aSeasonPage({ players: [anEntry({ playerId: 'p-lanterne' })] }),
      players: { 'p-lanterne': lanterne },
    });

    fireEvent.click(
      within(await screen.findByRole('table')).getByRole('link', { name: 'Lanterne' }),
    );

    expect(screen.getByTestId('address').textContent).toBe('/player/p-lanterne');
    expect(await screen.findByRole('heading', { level: 1, name: 'Lanterne' })).toBeDefined();
  });

  it('montre sur la carte la note, les sous-notes, le palier, le rôle, l’équipe et les champions', async () => {
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    const card = (await screen.findByRole('img', { name: 'Ornn' })).closest('.pch-frame');
    expect(card?.getAttribute('data-rank')).toBe('or');
    expect(card?.querySelector('.pch-ovr')?.textContent).toBe('80');
    expect([...(card?.querySelectorAll('.pch-stat .v') ?? [])].map((v) => v.textContent)).toEqual([
      '93',
      '68',
      '80',
    ]);
    expect(card?.querySelector('.pch-team-name')?.textContent).toBe('Les Phares');
    expect(card?.querySelector('.pch-season')?.textContent).toBe('Saison 3');
    // La seule grande carte du site : elle seule a ses effets.
    expect(card?.classList).not.toContain('pch-static');
    expect(card?.querySelector('.pch-role')?.textContent).toContain('JGL');
    expect(
      [...(card?.querySelectorAll('.pch-champ-img') ?? [])].map((c) => c.getAttribute('alt')),
    ).toEqual(['Ornn', 'Gnar', 'Garen']);
  });

  it('montre le palier et le rôle dominant, puis l’écu et le nom de son équipe', async () => {
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
    expect(document.querySelector('.pp-identity')?.textContent).toBe('OrJungle');
    expect(document.querySelector('.pp-crew-team')?.textContent).toBe('PHALes PharesSon équipe');
  });

  it.each([
    ['sans équipe', null, null, 'AArrakisSans équipe'],
    ['dont l’équipe n’a pas de nom', 'PHA', null, 'PHAPHASon équipe'],
  ])('ne laisse pas de trou pour un joueur %s', async (_case, teamTag, teamName, expected) => {
    openSite('/player/p-lanterne', {
      players: { 'p-lanterne': { profile: aProfile({ teamTag, teamName }), matches: [] } },
    });

    await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
    expect(document.querySelector('.pp-crew-team')?.textContent).toBe(expected);
  });

  it('mène à la galerie des joueurs par le fil d’Ariane', async () => {
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
    const trail = screen.getByRole('navigation', { name: 'Fil d’Ariane' });
    expect(within(trail).getByRole('link', { name: 'Joueurs' }).getAttribute('href')).toBe(
      '/players',
    );
    expect(within(trail).getByText('Lanterne').getAttribute('aria-current')).toBe('page');
  });

  it('dit qu’un joueur n’a pas encore joué cette saison, sans erreur', async () => {
    openSite('/player/p-vigie', {
      players: {
        'p-vigie': { profile: aProfile({ nickname: 'Vigie', season: null }), matches: [] },
      },
    });

    expect(await screen.findByText(/Pas encore de partie cette saison/)).toBeDefined();
    expect(document.querySelector('.pch-frame')).toBeNull();
    expect(document.querySelector('.pp-identity')).toBeNull();
    expect(document.querySelector('.pp-crew-team')?.textContent).toBe('PHALes PharesSon équipe');
  });

  it('entre deux saisons, dit qu’aucune saison n’est en cours', async () => {
    openSite('/player/p-vigie', {
      leaderboard: { seasonName: null, entries: [], teamColors: [] },
      players: {
        'p-vigie': { profile: aProfile({ seasonName: null, season: null }), matches: [] },
      },
    });

    expect(await screen.findByText('Aucune saison en cours')).toBeDefined();
    expect(screen.queryByText(/Pas encore/)).toBeNull();
  });

  it('montre les trois premières lettres d’un champion dont l’image ne charge pas', async () => {
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    fireEvent.error(await screen.findByRole('img', { name: 'Gnar' }));

    expect(screen.getByText('GNA')).toBeDefined();
  });

  it('mène l’ancien lien d’un joueur fusionné vers le joueur qui le remplace', async () => {
    openSite('/player/p-ancien', {
      players: { 'p-lanterne': lanterne },
      merged: { 'p-ancien': 'p-lanterne' },
    });

    expect(await screen.findByRole('heading', { level: 1, name: 'Lanterne' })).toBeDefined();
    expect(screen.getByTestId('address').textContent).toBe('/player/p-lanterne');
  });

  it('garde la saison demandée en menant au joueur qui le remplace', async () => {
    openSite('/player/p-ancien?season=s-1', {
      players: { 'p-lanterne': { ...lanterne, seasons: TWO_SEASONS } },
      merged: { 'p-ancien': 'p-lanterne' },
    });

    expect(
      await screen.findByRole('region', { name: 'D’où viennent ses 71 points' }),
    ).toBeDefined();
    expect(screen.getByTestId('address').textContent).toBe('/player/p-lanterne?season=s-1');
  });

  it('le bouton Retour revient à la page d’avant, pas sur l’ancien lien', async () => {
    openSite('/event/e-1', {
      players: { 'p-lanterne': lanterne },
      merged: { 'p-ancien': 'p-lanterne' },
      editions: {
        'e-1': {
          ...anUpcomingInhouse({ type: 'external_lan', date: '2026-01-10' }),
          participants: [{ playerId: 'p-ancien', nickname: 'Vieux pseudo' }],
        },
      },
    });
    fireEvent.click(await screen.findByRole('link', { name: 'Vieux pseudo' }));
    await screen.findByRole('heading', { level: 1, name: 'Lanterne' });

    goBack();

    expect(screen.getByTestId('address').textContent).toBe('/event/e-1');
  });

  it.each([
    ['vers lui-même', { 'p-a': 'p-a' }],
    ['en rond', { 'p-a': 'p-b', 'p-b': 'p-a' }],
  ])('un renvoi %s donne « introuvable », sans boucle', async (_case, merged) => {
    openSite('/player/p-a', { merged });

    expect(await screen.findByRole('heading', { name: 'Joueur introuvable' })).toBeDefined();
  });

  it('un renvoi vers un joueur archivé donne « introuvable »', async () => {
    openSite('/player/p-ancien', { merged: { 'p-ancien': 'p-archive' } });

    expect(await screen.findByRole('heading', { name: 'Joueur introuvable' })).toBeDefined();
  });

  it('dit qu’un lien ne mène à aucun joueur', async () => {
    openSite('/player/inconnu', { players: {} });

    expect(await screen.findByRole('heading', { name: 'Joueur introuvable' })).toBeDefined();
  });

  it('dit quand le profil n’a pas pu être chargé', async () => {
    openSite('/player/p-lanterne', { players: 'fails' });

    expect((await screen.findByRole('alert')).textContent).toContain('n’a pas pu être chargé');
  });

  it('existe aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    expect(await screen.findByRole('region', { name: 'Trophies and players met' })).toBeDefined();
  });
});

describe('partager une fiche', () => {
  const LINK = `${window.location.origin}/player/p-lanterne`;
  const share = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Partager' }));
    await act(() => Promise.resolve());
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('copie l’adresse de la fiche, sans les filtres de l’historique, et le dit', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    withClipboard({ writeText });
    openSite('/player/p-lanterne?type=league', { players: { 'p-lanterne': lanterne } });

    await share();

    expect(writeText).toHaveBeenCalledWith(LINK);
    const news = await screen.findByText('Lien copié.');
    expect(news.closest('[aria-live="polite"]')).not.toBeNull();
  });

  it('montre l’adresse, sélectionnée, si la copie échoue', async () => {
    withClipboard(undefined);
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    await share();

    const field = await screen.findByRole<HTMLInputElement>('textbox', {
      name: /^La copie n’a pas marché. Copie ce lien/,
    });
    expect(field.value).toBe(LINK);
    expect(document.activeElement).toBe(field);
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, LINK.length]);
  });

  it('se propose une seule fois, même sans note cette saison, donc sans carte', async () => {
    openSite('/player/p-vigie', {
      players: {
        'p-vigie': { profile: aProfile({ nickname: 'Vigie', season: null }), matches: [] },
      },
    });

    expect(await screen.findAllByRole('button', { name: 'Partager' })).toHaveLength(1);
    expect(document.querySelector('.pch-frame')).toBeNull();
  });

  it('se propose aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    openSite('/player/p-lanterne', { players: { 'p-lanterne': lanterne } });

    expect(await screen.findByRole('button', { name: 'Share' })).toBeDefined();
  });
});

describe('un ancien lien vers un onglet du profil', () => {
  it.each(['note', 'timeline', 'matches', 'statistics', 'trophies', 'inconnu'])(
    'ouvre la page, où tout se lit sans onglet (?tab=%s)',
    async (tab) => {
      openSite(`/player/p-lanterne?tab=${tab}`, { players: { 'p-lanterne': lanterne } });

      await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
      expect(screen.queryByRole('alert')).toBeNull();
      expect(document.querySelector('.ak-tablist')).toBeNull();
      expect(screen.getByRole('region', { name: 'Sa note' })).toBeDefined();
      expect(screen.getByRole('region', { name: 'Trophées et rencontres' })).toBeDefined();
    },
  );
});

describe('les saisons d’un joueur', () => {
  const MAREES = {
    id: 't-MAR',
    tag: 'MAR',
    name: 'Marées',
    color: null,
    divisions: [],
    archived: false,
  };
  /** Deux saisons jouées : la 3, en cours, avec Les Phares ; la 1, close, avec Marées. */
  const page = (overrides: Partial<PlayerPageDraft> = {}): PlayerPageDraft => ({
    profile: aProfile(),
    matches: [
      aMatch(),
      aMatch({ matchId: 'm-0', editionId: 'e-0', seasonId: 's-1', team: 'MAR', champion: 'Ahri' }),
    ],
    seasons: TWO_SEASONS,
    teams: [MAREES],
    badges: [aBadge(), aBadge({ kind: 'flawless', editionId: 'e-0', seasonId: 's-1' })],
    ...overrides,
  });
  const open = async (query = '', data = page()) => {
    openSite(`/player/p-lanterne${query}`, {
      players: { 'p-lanterne': data },
      histories: {
        'p-lanterne': [
          aHistorySeries({ id: 'h-3', opponent: 'Piltover', games: [aHistoryGame()] }),
          aHistorySeries({
            id: 'h-1',
            opponent: 'Zaun',
            games: [aHistoryGame({ matchId: 'm-0', seasonId: 's-1' })],
          }),
        ],
      },
    });
    await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
  };
  const nav = () => within(screen.getByRole('navigation', { name: 'Saisons' }));
  const current = () =>
    nav()
      .getAllByRole('link')
      .find((link) => link.getAttribute('aria-current') === 'page')?.textContent;
  const card = (selector: string) => document.querySelector(`.pch-frame ${selector}`)?.textContent;

  it('se choisissent sous son nom, la carrière d’abord, puis de la plus récente à la première', async () => {
    await open();

    expect(
      nav()
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['Carrière', '/player/p-lanterne'],
      ['Saison 3', '/player/p-lanterne?season=s-3'],
      ['Saison 1', '/player/p-lanterne?season=s-1'],
    ]);
    expect(current()).toBe('Carrière');
  });

  describe('dans la barre des sections de la page', () => {
    const parts = (name = 'Dans cette page') =>
      within(screen.getByRole('navigation', { name })).getAllByRole('button');
    const labels = (name?: string) => parts(name).map((button) => button.textContent);
    const FIVE_GAMES = ['a', 'b', 'c', 'd', 'e'].map((matchId) => aMatch({ matchId }));

    it('sont la première section d’une carrière, et chaque bouton mène à la sienne', async () => {
      await open();

      expect(labels()).toEqual(['Saisons', 'Note', 'Jeu', 'Trophées', 'Historique']);
      const reached = parts().map((button) => {
        fireEvent.click(button);
        return document.activeElement?.querySelector('h2')?.textContent;
      });
      expect(reached.join(' | ')).toBe(
        'Ses saisons | Sa note, saison après saison | Son jeu | Trophées et rencontres | Historique',
      );
    });

    it.each([
      ['sur la page d’une saison', '?season=s-1', page()],
      [
        'pour une seule saison',
        '',
        page({ seasons: TWO_SEASONS.slice(0, 1), matches: FIVE_GAMES }),
      ],
    ])('n’y sont pas %s', async (_case, query, data) => {
      await open(query, data);

      expect(labels()).toEqual(['Note', 'Jeu', 'Trophées', 'Historique']);
    });

    it('n’y mènent pas à « Son jeu » après trop peu de parties', async () => {
      await open('', page({ seasons: TWO_SEASONS.slice(0, 1), matches: [aMatch()] }));

      expect(screen.queryByRole('region', { name: 'Son jeu' })).toBeNull();
      expect(labels()).toEqual(['Note', 'Trophées', 'Historique']);
    });

    it('y sont aussi en anglais', async () => {
      vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
      await open();

      expect(labels('On this page').join(' | ')).toBe(
        'Seasons | Rating | Gameplay | Trophies | Match history',
      );
    });
  });

  it('ne se choisissent pas quand il n’y en a qu’une', async () => {
    await open('?season=s-3', page({ seasons: TWO_SEASONS.slice(0, 1) }));

    expect(screen.queryByRole('navigation', { name: 'Saisons' })).toBeNull();
  });

  it('s’ouvrent par leur lien : la carte, l’équipe et la note de cette saison', async () => {
    await open('?season=s-1');

    expect(current()).toBe('Saison 1');
    expect(card('.pch-season')).toBe('Saison 1');
    expect(card('.pch-ovr')).toBe('71');
    expect(card('.pch-team-name')).toBe('Marées');
    expect(document.querySelector('.pp-crew-team')?.textContent).toContain('Marées');
  });

  it('un lien vers une saison qu’il n’a pas jouée ouvre sa carrière', async () => {
    await open('?season=s-2');

    expect(current()).toBe('Carrière');
    expect(card('.pch-season')).toBe('Saison 3');
  });

  it('un joueur absent cette saison garde la carte de sa dernière saison', async () => {
    await open('', page({ profile: aProfile({ season: null }), seasons: TWO_SEASONS.slice(1) }));

    expect(card('.pch-season')).toBe('Saison 1');
    expect(screen.queryByText(/Pas encore de partie cette saison/)).toBeNull();
  });

  /** La page de Lanterne en saison 1, avec ce classement final. */
  const openRanked = (neighbour: { readonly archived: boolean }) => {
    const loadSeasonPage = vi.fn(() =>
      Promise.resolve({
        seasons: [],
        season: null,
        events: null,
        previous: null,
        players: [
          { ...anEntry({ rating: 71 }), archived: false },
          { ...anEntry({ playerId: 'p-2', nickname: 'Vigie' }), ...neighbour },
        ],
        teamColors: [],
        rewards: [],
        winners: new Map(),
      }),
    );
    openSite('/player/p-lanterne?season=s-1', {
      players: { 'p-lanterne': page() },
      source: { loadSeasonPage },
    });
    return loadSeasonPage;
  };

  it('situent le joueur au classement de cette saison', async () => {
    const loadSeasonPage = openRanked({ archived: false });

    expect(await screen.findByText('2e sur 2')).toBeDefined();
    expect(loadSeasonPage).toHaveBeenCalledWith('s-1');
  });

  it('mènent aux voisins de classement dans cette même saison', async () => {
    openRanked({ archived: false });

    const link = await screen.findByRole('link', { name: 'Vigie' });
    expect(link.getAttribute('href')).toBe('/player/p-2?season=s-1');
  });

  it('comptent un joueur archivé au classement, et le nomment sans lien : il n’a plus de page', async () => {
    openRanked({ archived: true });

    expect(await screen.findByText('2e sur 2')).toBeDefined();
    expect(screen.getByText('Vigie')).toBeDefined();
    expect(screen.queryByRole('link', { name: 'Vigie' })).toBeNull();
  });

  it('dit qu’il n’a pas été classé dans une saison close', async () => {
    await open('?season=s-1');

    expect(
      await screen.findByText('Non classé : il fallait 5 parties dans la saison.'),
    ).toBeDefined();
  });

  it('la carte d’une saison close porte ses badges d’alors, sans les choix d’aujourd’hui', async () => {
    const customization = {
      look: { title: 'shadowblade' as const, background: 'void' as const },
      chosenBadges: ['executioner'],
      mainRiotId: null,
      career: {
        games: 90,
        wins: 60,
        kills: 900,
        deaths: 90,
        assists: 900,
        roles: ['JGL' as const],
        teams: ['PHA'],
        eventMvps: 5,
        seasonRating: aSeason(),
      },
    };
    await open('?season=s-1', page({ customization }));

    expect(document.querySelector('.pch-frame')?.textContent).toContain('Sans Faille');
    expect(document.querySelector('.pch-frame')?.textContent).not.toContain('Bourreau');
    expect(card('.pch-title')).toBeUndefined();
  });

  it('ne gardent que les trophées de cette saison, sans ceux qui restent à gagner', async () => {
    await open('?season=s-1');

    const list = await screen.findByRole('list', { name: 'Ses trophées' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(screen.queryByText(/encore à gagner/)).toBeNull();
  });

  it('ne disent pas « aucun badge » quand la saison des badges n’est pas connue', async () => {
    await open('?season=s-1', page({ badges: [aBadge({ seasonId: null })] }));

    expect(await screen.findByText(/Les trophées ne sont pas disponibles/)).toBeDefined();
    expect(screen.queryByText(/Aucun badge/)).toBeNull();
  });

  it('ne gardent que l’historique de cette saison, et le disent', async () => {
    await open('?season=s-1');

    const history = within(await screen.findByRole('region', { name: 'Historique · Saison 1' }));
    expect(await history.findByText(/contre Zaun/)).toBeDefined();
    expect(history.queryByText(/contre Piltover/)).toBeNull();
  });

  it('changer de saison ne garde ni la page ni les filtres de l’historique', async () => {
    await open('?page=2&type=inhouse');

    fireEvent.click(nav().getByRole('link', { name: 'Saison 1' }));

    expect(screen.getByTestId('address').textContent).toBe('/player/p-lanterne?season=s-1');
    goBack();
    expect(current()).toBe('Carrière');
  });

  it('se partagent avec leur lien', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    withClipboard({ writeText });
    await open('?season=s-1');

    fireEvent.click(screen.getByRole('button', { name: 'Partager' }));
    await act(() => Promise.resolve());

    expect(writeText).toHaveBeenCalledWith(
      `${window.location.origin}/player/p-lanterne?season=s-1`,
    );
    vi.unstubAllGlobals();
  });

  it('se nomment aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    openSite('/player/p-lanterne', { players: { 'p-lanterne': page() } });

    const seasons = within(await screen.findByRole('navigation', { name: 'Seasons' }));
    expect(seasons.getByRole('link', { name: 'Career' })).toBeDefined();
  });
});
