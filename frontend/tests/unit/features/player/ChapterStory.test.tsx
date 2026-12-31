import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  LineupPlayer,
  PlayedMatch,
  PlayerSeason,
  WonTitle,
} from '#src/features/player/player.ts';
import { aBadge, aMatch, aProfile, openSite, type PlayerPageDraft } from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const season = aProfile().season;
if (season === null) throw new Error('La fiche de test a une saison.');

const aTeam = (id: string, tag: string, name: string) => ({
  id,
  tag,
  name,
  color: null,
  divisions: [],
  archived: false,
});
const aLine = (matchId: string, side: 'A' | 'B', playerId: string, team: string): LineupPlayer => ({
  matchId,
  side,
  playerId,
  nickname: playerId === 'p-lanterne' ? 'Lanterne' : playerId,
  team,
  role: 'SUP',
  result: 'win',
});
const SPRING: WonTitle = {
  editionId: 'e-0',
  name: 'Ligue de printemps',
  seasonId: 's-1',
  teamTag: 'MAR',
};

/** Ses débuts en saison 1 avec Marées, un titre gagné, puis deux parties en saison 3, en cours. */
const FIRST = { editionId: 'e-0', editionName: 'Ligue de printemps', editionDate: '2025-03-14' };
const MATCHES: readonly PlayedMatch[] = [
  aMatch({ ...FIRST, matchId: 'm-0', seasonId: 's-1', team: 'MAR', champion: 'Vi' }),
  aMatch({ matchId: 'm-1', champion: 'Vi', kills: 9, deaths: 0, assists: 13 }),
  aMatch({ matchId: 'm-2', champion: 'Vi', result: 'loss', kills: 14, deaths: 9, assists: 1 }),
  aMatch({ matchId: 'm-3', champion: 'Ahri', result: 'loss', kills: 0, deaths: 5, assists: 0 }),
];
/** De la plus récente à la première. */
const SEASONS: readonly PlayerSeason[] = [
  {
    seasonId: 's-3',
    name: 'Saison 3',
    rating: season,
    ranking: { position: { rank: 3, rankedCount: 20 }, players: new Map() },
  },
  {
    seasonId: 's-1',
    name: 'Saison 1',
    rating: { ...season, rating: 71, tier: 'silver' },
    ranking: { position: { rank: 1, rankedCount: 12 }, players: new Map() },
  },
];
const page = (overrides: Partial<PlayerPageDraft> = {}): PlayerPageDraft => ({
  profile: aProfile(),
  matches: MATCHES,
  seasons: SEASONS,
  badges: [aBadge({ editionId: 'e-1', kind: 'attendee' })],
  teams: [aTeam('t-PHA', 'PHA', 'Les Phares'), aTeam('t-MAR', 'MAR', 'Marées')],
  story: {
    titles: [SPRING],
    lineups: [aLine('m-1', 'A', 'p-lanterne', 'PHA'), aLine('m-1', 'B', 'Récif', 'MAR')],
  },
  ...overrides,
});

const open = async (query = '', data = page()) => {
  openSite(`/player/p-lanterne${query}`, { players: { 'p-lanterne': data } });
  await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
};
const chapter = (name: string) => screen.getByRole('region', { name });
const sentence = () => document.querySelector('.pp-story-text')?.textContent.replace(/\s/g, ' ');
const tiles = () =>
  [...document.querySelectorAll('.pp-moments > li')].map((li) => [
    ...[...li.querySelectorAll('.pp-moment > :not(img)')].map((e) =>
      e.textContent.replace(/\s/g, ' '),
    ),
    li.querySelector('a')?.getAttribute('href') ?? null,
  ]);

describe('l’histoire d’un joueur, à côté de sa carte', () => {
  it('résume sa carrière : saisons, événements, titres et notes, de la première à la dernière', async () => {
    await open();

    expect(chapter('Toute son histoire')).toBeDefined();
    expect(sentence()).toBe(
      'Deux saisons, 2 événements, un titre : Ligue de printemps. Sa note, saison après saison : 71 et 80.',
    );
  });

  it('résume une saison : parties, victoires et champion le plus joué', async () => {
    await open('?season=s-3');

    expect(chapter('Le chapitre en cours')).toBeDefined();
    expect(sentence()).toBe('3 parties, 1 victoire, surtout sur Vi.');
  });

  it('nomme le titre d’une saison gagnée', async () => {
    await open('?season=s-1');

    expect(chapter('L’année du titre')).toBeDefined();
    expect(sentence()).toBe('1 partie, 1 victoire, sur Vi. Un titre : Ligue de printemps.');
  });

  it('ne donne pas de champion préféré à égalité', async () => {
    await open('?season=s-3', page({ matches: MATCHES.slice(2) }));

    expect(sentence()).toBe('2 parties, 0 victoire.');
  });

  it('raconte une seule soirée, et avec qui il jouait', async () => {
    const night = { editionType: 'inhouse', team: 'Zaun', editionDate: '2025-11-14' } as const;
    await open(
      '',
      page({
        matches: [aMatch(night), aMatch({ ...night, matchId: 'm-2' })],
        badges: [aBadge({ ...night, editionId: 'e-1', kind: 'attendee' })],
        seasons: SEASONS.slice(0, 1),
        story: {
          titles: [],
          lineups: ['p-lanterne', 'Grappin', 'Misaine'].map((id) => aLine('m-1', 'A', id, 'Zaun')),
        },
      }),
    );

    expect(chapter('Une soirée avec Arrakis')).toBeDefined();
    expect(sentence()).toBe('C’était le 14 novembre 2025, aux côtés de Grappin et Misaine.');
  });

  it.each([
    ['ne se lisent pas', undefined],
    ['restent à calculer', []],
  ])(
    'compte ses parties quand ses badges %s : un événement externe peut manquer',
    async (_case, badges) => {
      const matches = [aMatch({ editionType: 'inhouse', team: 'Zaun' })];
      await open('', page({ matches, seasons: SEASONS.slice(0, 1), badges, story: undefined }));

      expect(chapter('Toute son histoire')).toBeDefined();
      expect(sentence()).toBe('Une saison, 1 partie.');
    },
  );

  it('ne dit pas « les débuts » d’une saison qu’un match hors saison a précédée', async () => {
    const before = aMatch({
      matchId: 'm-9',
      editionId: 'e-9',
      editionDate: '2025-01-02',
      seasonId: null,
    });
    await open('?season=s-1', page({ matches: [before, ...MATCHES], story: undefined }));

    expect(chapter('Une saison de plus')).toBeDefined();
  });

  it('nomme l’équipe d’un soir en face, même homonyme d’une équipe permanente (ADR 0068)', async () => {
    const matches = [aMatch({ editionType: 'inhouse', team: 'Zaun' })];
    const lineups = [aLine('m-1', 'A', 'p-lanterne', 'Zaun'), aLine('m-1', 'B', 'Récif', 'MAR')];
    await open('', page({ matches, story: { titles: [], lineups } }));

    expect(tiles()[1]?.[2]).toBe('contre MAR, Ligue D1 #2');
  });

  it('compte aussi un événement externe, que disent ses badges', async () => {
    const badge = aBadge({ editionId: 'e-lan', editionType: 'external_lan', kind: 'attendee' });
    await open('', page({ badges: [badge] }));

    expect(sentence()).toContain('3 événements');
  });

  it('montre quatre moments, chacun avec son match ou son événement', async () => {
    await open();

    expect(tiles()).toEqual([
      ['Le titre', 'Victoire : Ligue de printemps', '1 V – 0 D', '/event/e-0'],
      [
        'Tout premier match',
        'Ses débuts avec Vi',
        'Ligue de printemps, le 14 mars 2025',
        '/event/e-0?match=m-0',
      ],
      [
        'La plus belle partie',
        '9 / 0 / 13 avec Vi',
        'contre Marées, Ligue D1 #2',
        '/event/e-1?match=m-1',
      ],
      ['Le plus de kills', '14 kills en une partie', 'Ligue D1 #2', '/event/e-1?match=m-2'],
    ]);
  });

  it('dit sa polyvalence, sans lien : elle couvre plusieurs matchs', async () => {
    const champions = ['Vi', 'Viego', 'Vi', 'Sejuani'];
    const matches = champions.map((champion, i) =>
      aMatch({ matchId: `m-${String(i)}`, champion, kills: 0, assists: 0, durationSeconds: 0 }),
    );
    await open('', page({ matches, story: { titles: [], lineups: [] } }));

    expect(tiles().at(-1)).toEqual(['Polyvalent', '3 champions différents', 'en 4 parties', null]);
  });

  it('un titre externe n’a ni bilan ni illustration', async () => {
    const title = { editionId: 'e-lan', name: 'LAN d’été', seasonId: null, teamTag: null };
    await open('', page({ story: { titles: [title, SPRING], lineups: [] } }));

    expect(tiles()[0]).toEqual(['Le dernier titre', 'Victoire : LAN d’été', '/event/e-lan']);
    expect(document.querySelector('.pp-moments li:first-child img')).toBeNull();
  });

  it('se passe des titres et des adversaires quand ils ne se lisent pas', async () => {
    await open('', page({ story: undefined }));

    expect(sentence()).toBe('Deux saisons, 2 événements. Sa note, saison après saison : 71 et 80.');
    expect(tiles().flat().join()).not.toContain('contre');
    expect(tiles()[0]?.[0]).toBe('Tout premier match');
  });

  it('ne dit ni zéro ni phrase fausse sans aucun match lu', async () => {
    await open('', page({ matches: [], badges: [], story: undefined }));

    expect(chapter('Toute son histoire')).toBeDefined();
    expect(sentence()).toBeUndefined();
    expect(tiles()).toEqual([]);
  });

  it('se lit aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    await open();

    expect(chapter('The whole story')).toBeDefined();
    expect(sentence()).toBe(
      'Two seasons, 2 events, one title: Ligue de printemps. Rating, season after season: 71 and 80.',
    );
    expect(tiles()[1]?.slice(0, 3)).toEqual([
      'Very first match',
      'A debut with Vi',
      'Ligue de printemps, on 14 March 2025',
    ]);
  });
});

describe('« Ses saisons »', () => {
  const seasonTiles = () =>
    within(screen.getByRole('region', { name: 'Ses saisons' })).getAllByRole('listitem');
  const details = (tile: HTMLElement | undefined) =>
    [...(tile?.querySelectorAll('p') ?? [])].map((p) => p.textContent.replace(/\s/g, ' '));

  it('vont de la première à la dernière, et mènent chacune à sa page', async () => {
    await open();

    expect(
      seasonTiles().map((tile) => {
        const link = within(tile).getByRole('link');
        return [link.textContent, link.getAttribute('href')];
      }),
    ).toEqual([
      ['Saison 1', '/player/p-lanterne?season=s-1'],
      ['Saison 3', '/player/p-lanterne?season=s-3'],
    ]);
  });

  it('disent l’équipe d’alors, les parties, le rang et le titre gagné', async () => {
    await open();

    const [first, last] = seasonTiles();
    expect(details(first)).toEqual([
      'MARMarées',
      '1 partie, 1 victoire',
      '1er sur 12',
      'Titre gagné : Ligue de printemps',
    ]);
    expect(details(last)).toEqual(['PHALes Phares', '3 parties, 1 victoire', '3e sur 20']);
    expect(first?.querySelector('.pch-ovr')?.textContent).toBe('71');
  });

  it('ne montrent le titre et les badges choisis que sur la carte d’aujourd’hui', async () => {
    const customization = {
      look: { title: 'shadowblade' as const, background: null },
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
        seasonRating: season,
      },
    };
    await open('', page({ customization, badges: [aBadge()] }));

    const [first, last] = seasonTiles();
    expect(first?.querySelector('.pch-title')).toBeNull();
    expect(first?.textContent).not.toContain('Bourreau');
    expect(last?.querySelector('.pch-title')).not.toBeNull();
  });

  it('taisent le rang d’une saison où il n’est pas classé', async () => {
    const seasons = SEASONS.map((s) => ({ ...s, ranking: undefined }));
    await open('', page({ seasons }));

    expect(details(seasonTiles()[1])).toEqual(['PHALes Phares', '3 parties, 1 victoire']);
  });

  it('ne paraissent ni sous une saison, ni pour qui n’en a joué qu’une', async () => {
    await open('?season=s-3');
    expect(screen.queryByRole('region', { name: 'Ses saisons' })).toBeNull();

    cleanup();
    await open('', page({ seasons: SEASONS.slice(0, 1) }));
    expect(screen.queryByRole('region', { name: 'Ses saisons' })).toBeNull();
  });
});
