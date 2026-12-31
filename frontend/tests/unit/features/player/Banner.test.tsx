import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LineupPlayer, SeasonRanking } from '#src/features/player/player.ts';
import { aMatch, aPlayerPage, aProfile, openSite, type PlayerPageDraft } from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const team = (id: string, tag: string, name: string) => ({
  id,
  tag,
  name,
  color: null,
  divisions: [],
  archived: false,
});
const TEAMS = [team('t-PHA', 'PHA', 'Les Phares'), team('t-MAR', 'MAR', 'Marées')];

const aLine = (matchId: string, playerId: string, side: 'A' | 'B' = 'A'): LineupPlayer => ({
  matchId,
  side,
  playerId,
  nickname: playerId === 'p-lanterne' ? 'Lanterne' : playerId,
  team: side === 'A' ? 'PHA' : 'MAR',
  role: playerId === 'Hauban' ? 'TOP' : 'SUP',
  result: 'win',
});

const RANKING: SeasonRanking = {
  position: { rank: 3, rankedCount: 20 },
  players: new Map([
    ['Hauban', { tier: 'gold', archived: false }],
    ['Vigie', { tier: 'silver', archived: true }],
    ['Récif', { tier: 'gold', archived: false }],
  ]),
};

const season = aProfile().season;
if (season === null) throw new Error('La fiche de test a une saison.');

/** La saison 3 en cours avec Les Phares, une In House hors saison, et la saison 1 avec Marées. */
const page = (overrides: Partial<PlayerPageDraft> = {}): PlayerPageDraft => ({
  profile: aProfile({ teamId: 't-PHA' }),
  matches: [
    aMatch({ champion: 'Vi' }),
    aMatch({ matchId: 'm-2', result: 'loss', champion: 'Vi' }),
    aMatch({ matchId: 'm-3', champion: 'Ahri' }),
    aMatch({ matchId: 'm-off', editionType: 'inhouse', team: 'Zaun', seasonId: null }),
    aMatch({ matchId: 'm-0', editionId: 'e-0', seasonId: 's-1', team: 'MAR', champion: 'Zyra' }),
  ],
  seasons: [
    { seasonId: 's-3', name: 'Saison 3', rating: season, ranking: RANKING },
    { seasonId: 's-1', name: 'Saison 1', rating: season, ranking: RANKING },
  ],
  teams: TEAMS,
  story: {
    titles: [
      { editionId: 'e-1', name: 'Tournoi de Noël', seasonId: 's-3', teamTag: 'PHA' },
      { editionId: 'e-lan', name: 'LAN d’été', seasonId: null, teamTag: null },
      { editionId: 'e-0', name: 'Ligue de printemps', seasonId: 's-1', teamTag: 'MAR' },
    ],
    lineups: [
      aLine('m-1', 'p-lanterne'),
      aLine('m-1', 'Vigie'),
      aLine('m-1', 'Hauban'),
      aLine('m-1', 'Écume', 'B'),
      aLine('m-0', 'p-lanterne'),
      aLine('m-0', 'Récif'),
    ],
  },
  ...overrides,
});
const open = async (query = '', data = page()) => {
  openSite(`/player/p-lanterne${query}`, { players: { 'p-lanterne': data } });
  await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
};
const text = (selector: string) =>
  document.querySelector(selector)?.textContent.replace(/\s/g, ' ');
const names = (list: HTMLElement) =>
  within(list)
    .queryAllByRole('link')
    .map((link) => link.getAttribute('aria-label') ?? link.textContent);
const figures = () =>
  [...document.querySelectorAll('.pp-banner .ak-key-figure')].map((f) =>
    f.textContent.replace(/\s/g, ' '),
  );

describe('la bannière d’un joueur', () => {
  it('donne son rang dans la saison en cours', async () => {
    await open();

    expect(text('.pp-rank')).toBe('N° 3 sur 20');
  });

  it('dit de quelle saison est le rang d’une saison passée', async () => {
    await open('?season=s-1');

    expect(text('.pp-rank')).toBe('N° 3 en Saison 1');
  });

  it('mène de son rang au classement de la saison montrée', async () => {
    const link = () => document.querySelector('.pp-rank a')?.getAttribute('href');
    await open();
    expect(link()).toBe('/seasons');

    cleanup();
    await open('?season=s-1');
    expect(link()).toBe('/seasons/s-1');
  });

  it('prend la couleur de son équipe, si elle en a une', async () => {
    const color = () =>
      document.querySelector<HTMLElement>('.pp-banner')?.style.getPropertyValue('--banner-color');
    await open('', page({ profile: aProfile({ teamColor: '#2dd4bf' }) }));
    expect(color()).toBe('#2dd4bf');

    cleanup();
    await open('', page({ profile: aProfile({ teamColor: null }) }));
    expect(color()).toBe('');
  });

  it('ne donne pas de rang à qui n’est pas classé', async () => {
    const [first] = aPlayerPage(page()).seasons;
    if (first === undefined) throw new Error('La fiche de test a une saison.');
    await open('', page({ seasons: [{ ...first, ranking: { ...RANKING, position: null } }] }));

    expect(document.querySelector('.pp-rank')).toBeNull();
  });

  it('montre derrière lui le champion qu’il joue le plus dans ce qu’elle raconte', async () => {
    await open();
    expect(document.querySelector('.ak-page-backdrop img')?.getAttribute('src')).toContain('Vi_0');

    cleanup();
    await open('?season=s-1');
    expect(document.querySelector('.ak-page-backdrop img')?.getAttribute('src')).toContain(
      'Zyra_0',
    );
  });
});

describe('les titres d’un joueur', () => {
  const titles = () => screen.getByRole('list', { name: 'Titres gagnés' });

  it('se limitent d’abord aux deux derniers', async () => {
    await open();

    expect(names(titles())).toEqual(['Tournoi de Noël', 'LAN d’été']);
  });

  it('mènent à leur édition', async () => {
    await open();

    expect(
      within(titles()).getByRole('link', { name: 'Tournoi de Noël' }).getAttribute('href'),
    ).toBe('/event/e-1');
  });

  it('se voient tous d’un clic', async () => {
    await open();

    const more = screen.getByRole('button', { name: 'Voir l’autre titre' });
    fireEvent.click(more);
    expect(names(titles())).toHaveLength(3);
    expect(more.getAttribute('aria-expanded')).toBe('true');
  });

  it('sont ceux de la saison choisie', async () => {
    await open('?season=s-1');

    expect(names(titles())).toEqual(['Ligue de printemps']);
  });

  it('ne laissent pas de place vide à qui n’en a pas', async () => {
    await open('', page({ story: { titles: [], lineups: [] } }));

    expect(screen.queryByRole('list', { name: 'Titres gagnés' })).toBeNull();
  });
});

describe('l’équipe et les coéquipiers d’un joueur', () => {
  it('sont ceux de la saison en cours, de TOP à SUP, sans lien vers un archivé', async () => {
    await open();

    expect(text('.pp-crew-team')).toBe('PHALes PharesSon équipe · 1 titre');
    const mates = screen.getByRole('list', { name: 'Ses coéquipiers' });
    expect(within(mates).getAllByRole('listitem')).toHaveLength(2);
    expect(names(mates)).toEqual(['Hauban, Top']);
    expect(within(mates).getByRole('img', { name: 'Vigie, Support' })).toBeDefined();
  });

  it('sont ceux de la saison choisie, et leur lien y reste', async () => {
    await open('?season=s-1');

    expect(text('.pp-crew-team')).toBe('MARMaréesÉquipe, Saison 1 · 1 titre');
    const mates = screen.getByRole('list', { name: 'Ses coéquipiers' });
    expect(within(mates).getByRole('link').getAttribute('href')).toBe('/player/Récif?season=s-1');
  });

  it('restent sans lien quand on ne sait pas s’ils ont encore une page', async () => {
    // Écume n'a pas de note dans cette saison ; ensuite, le classement entier manque.
    const unrated = page({
      story: { titles: [], lineups: [aLine('m-1', 'p-lanterne'), aLine('m-1', 'Écume')] },
    });
    await open('', unrated);
    const mates = () => screen.getByRole('list', { name: 'Ses coéquipiers' });
    expect(within(mates()).getByRole('img', { name: 'Écume, Support' })).toBeDefined();
    expect(names(mates())).toEqual([]);

    cleanup();
    await open('', page({ seasons: [{ seasonId: 's-3', name: 'Saison 3', rating: season }] }));
    expect(within(mates()).getAllByRole('listitem')).toHaveLength(2);
    expect(names(mates())).toEqual([]);
  });

  it('gardent leur lien quand une autre saison dit qu’ils ont encore une page', async () => {
    const lineups = [aLine('m-1', 'p-lanterne'), aLine('m-1', 'Récif')];
    const [current, past] = aPlayerPage(page()).seasons;
    if (current === undefined || past === undefined) throw new Error('Il faut deux saisons.');
    const seasons = [{ ...current, ranking: { position: null, players: new Map() } }, past];
    await open('', page({ story: { titles: [], lineups }, seasons }));

    const mates = screen.getByRole('list', { name: 'Ses coéquipiers' });
    expect(names(mates)).toEqual(['Récif, Support']);
    expect(mates.querySelector('.ak-avatar--unrated')).not.toBeNull();
  });

  it('disent combien de titres il a gagnés avec cette équipe', async () => {
    const [won] = page().story?.titles ?? [];
    if (won === undefined) throw new Error('La fiche de test a un titre.');
    await open();
    expect(text('.pp-crew-team')).toBe('PHALes PharesSon équipe · 1 titre');

    cleanup();
    const titles = [won, { ...won, editionId: 'e-9' }];
    await open('', page({ story: { titles, lineups: [] } }));
    expect(text('.pp-crew-team')).toBe('PHALes PharesSon équipe · 2 titres');
  });

  it('sans équipe ni note, sont ceux de toutes ses parties', async () => {
    await open(
      '',
      page({
        profile: aProfile({ teamTag: null, teamName: null, season: null }),
        matches: [aMatch({ editionType: 'inhouse', team: 'Zaun', seasonId: null })],
        seasons: [],
      }),
    );

    expect(text('.pp-crew-team')).toBe('AArrakisJoue en In House');
    const mates = screen.getByRole('list', { name: 'A joué avec' });
    expect(within(mates).getAllByRole('listitem')).toHaveLength(2);
  });

  it('sans équipe, ceux avec qui il a joué, et la page le dit', async () => {
    await open(
      '',
      page({
        profile: aProfile({ teamTag: null, teamName: null }),
        matches: [aMatch({ editionType: 'inhouse', team: 'Zaun' })],
      }),
    );

    expect(text('.pp-crew-team')).toBe('AArrakisJoue en In House');
    expect(names(screen.getByRole('list', { name: 'A joué avec' }))).toEqual(['Hauban, Top']);
  });

  it('ne présentent pas des partenaires d’un soir comme ceux de son équipe', async () => {
    await open('', page({ matches: [aMatch({ editionType: 'inhouse', team: 'Zaun' })] }));

    expect(text('.pp-crew-team')).toBe('PHALes PharesSon équipe · 1 titre');
    expect(screen.getByRole('list', { name: 'A joué avec' })).toBeDefined();
    expect(screen.getByText('A joué avec')).toBeDefined();
  });

  it('manquent sans bloquer la page quand ses matchs ne se lisent pas', async () => {
    await open('', page({ story: undefined }));

    expect(text('.pp-crew-team')).toBe('PHALes PharesSon équipe');
    expect(screen.queryByRole('list', { name: 'Ses coéquipiers' })).toBeNull();
  });
});

describe('les totaux de carrière d’un joueur', () => {
  it('comptent toutes ses parties, hors saison comprises', async () => {
    await open();

    expect(figures()).toEqual(['Parties5', 'Victoires80 %', 'KDA10,0', 'Saisons2']);
  });

  it('arrondissent le KDA au dixième depuis sa valeur exacte', async () => {
    await open('', page({ matches: [aMatch({ kills: 10, deaths: 11, assists: 7 })] }));

    expect(figures()).toContain('KDA1,5');
  });

  it('restent ceux de sa carrière sous une saison, et le disent', async () => {
    await open('?season=s-1');

    expect(figures()[0]).toBe('Parties5');
    expect(screen.getByText('Toute sa carrière')).toBeDefined();
  });

  it('sous cinq parties, comptent ses champions au lieu d’un pourcentage', async () => {
    await open('', page({ matches: [aMatch(), aMatch({ matchId: 'm-2', champion: 'Vi' })] }));

    expect(figures().slice(0, 2)).toEqual(['Parties2', 'Champions2']);
  });

  it('manquent à qui n’a jamais joué', async () => {
    await open('', page({ matches: [], seasons: [], profile: aProfile({ season: null }) }));

    expect(figures()).toEqual([]);
  });

  it('se lisent aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    await open('?season=s-1');

    expect(text('.pp-rank')).toBe('No. 3 in Saison 1');
    expect(screen.getByRole('list', { name: 'Titles won' })).toBeDefined();
    expect(screen.getByText('Whole career')).toBeDefined();
  });
});
