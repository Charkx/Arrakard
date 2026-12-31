import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlayedMatch, PlayerPageData } from '#src/features/player/player.ts';
import { aMatch, aProfile, openSite, type PlayerPageDraft } from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const rating = aProfile().season;
if (rating === null) throw new Error('La fiche de test a une saison.');

/** Il n'a pas joué la saison 2. */
const SEASONS: PlayerPageData['seasons'] = [
  { seasonId: 's-3', name: 'Saison 3', rating },
  { seasonId: 's-1', name: 'Saison 1', rating },
];
/** Des parties qui se suivent dans une saison. */
const games = (seasonId: string, ...all: readonly Partial<PlayedMatch>[]) =>
  all.map((game, i) =>
    aMatch({
      matchId: `${seasonId}-${String(i)}`,
      editionId: seasonId,
      matchNumber: i,
      seasonId,
      ...game,
    }),
  );
/** 4,2 de KDA et 67 % en saison 3 ; 5,0 et 50 % en saison 1. */
const MATCHES = [
  ...games(
    's-3',
    { kills: 5, deaths: 3, assists: 8 },
    { kills: 9, deaths: 1, assists: 6, champion: 'Vi' },
    { kills: 2, deaths: 5, assists: 8, result: 'loss' },
  ),
  ...games(
    's-1',
    { kills: 5, deaths: 2, assists: 5, champion: 'Vi' },
    { kills: 5, deaths: 2, assists: 5, champion: 'Vi', result: 'loss' },
  ),
];
const page = (overrides: Partial<PlayerPageDraft> = {}): PlayerPageDraft => ({
  profile: aProfile(),
  matches: MATCHES,
  seasons: SEASONS,
  ...overrides,
});
const open = async (query = '', data = page()) => {
  openSite(`/player/p-lanterne${query}`, { players: { 'p-lanterne': data } });
  await screen.findByRole('heading', { level: 1, name: 'Lanterne' });
};
const plain = (element: Element) => element.textContent.replace(/\s/g, ' ');
const averages = () =>
  [
    ...screen.getByRole('region', { name: 'En moyenne par partie' }).querySelectorAll('dl > div'),
  ].map(plain);
const champions = () =>
  within(screen.getByRole('region', { name: 'Ses champions' }))
    .getAllByRole('listitem')
    .map(plain);

describe('la section « Son jeu »', () => {
  it('dans la carrière, fait la moyenne de toutes ses parties, sans écart', async () => {
    await open();

    expect(averages()).toEqual([
      'Kills / morts / assists5,2 / 2,6 / 6,4',
      'KDA4,5',
      'Victoires60 %',
      'Or par minute400',
      'Durée30 min',
    ]);
    expect(screen.queryByText(/En couleur/)).toBeNull();
  });

  it('sous une saison, dit l’écart avec celle d’avant dans sa liste, et ses victoires de suite', async () => {
    await open('?season=s-3');

    expect(averages()).toEqual([
      'Kills / morts / assists5,3 / 3,0 / 7,3',
      'KDA4,2−0,8',
      'Victoires67 %+17 pts',
      'Victoires de suite2',
      'Or par minute400',
      'Durée30 min',
    ]);
    expect(screen.getByText(/^En couleur/).textContent).toBe(
      'En couleur\u00a0: l’écart avec Saison 1',
    );
  });

  it('sous sa première saison, n’a rien à quoi se comparer', async () => {
    await open('?season=s-1');

    expect(averages().slice(1, 3)).toEqual(['KDA5,0', 'Victoires50 %']);
    expect(screen.queryByText(/En couleur/)).toBeNull();
  });

  it('entre deux saisons pareilles, n’annonce pas d’écart', async () => {
    const same = [{ kills: 3 }, { kills: 3 }, { kills: 3 }];
    await open(
      '?season=s-3',
      page({ matches: [...games('s-3', ...same), ...games('s-1', ...same)] }),
    );

    expect(averages()[1]).toBe('KDA10,0');
    expect(screen.queryByText(/En couleur/)).toBeNull();
  });

  it('tait l’or et la durée qu’aucune partie ne donne', async () => {
    await open('', page({ matches: MATCHES.map((m) => ({ ...m, gold: 0, durationSeconds: 0 })) }));

    expect(averages()).toHaveLength(3);
  });

  it('montre ses quatre champions les plus joués, avec leur bilan', async () => {
    const others = ['Ahri', 'Zyra', 'Gnar'].map((champion) => ({ champion }));
    await open('', page({ matches: [...MATCHES, ...games('s-2', ...others)] }));

    expect(champions()).toEqual([
      'Vi3 parties2 V – 1 D',
      'Ornn2 parties1 V – 1 D',
      'Ahri1 partie1 V – 0 D',
      'Gnar1 partie1 V – 0 D',
    ]);
  });

  it('ne paraît pas pour quelques parties d’une seule saison : ses champions vont dans « Sa note »', async () => {
    await open('', page({ matches: MATCHES.slice(0, 4), seasons: SEASONS.slice(0, 1) }));

    expect(screen.queryByRole('region', { name: 'Son jeu' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Où se situe Lanterne' })).toBeNull();
    expect(
      within(screen.getByRole('region', { name: 'Sa note' })).getByRole('region', {
        name: 'Ses champions',
      }),
    ).toBeDefined();
    expect(champions()).toEqual(['Ornn2 parties', 'Vi2 parties']);
  });

  it('paraît dès cinq parties dans une seule saison', async () => {
    await open('', page({ seasons: SEASONS.slice(0, 1) }));

    expect(averages()).toContain('Victoires de suite2');
    expect(screen.getByRole('region', { name: 'Où se situe Lanterne' })).toBeDefined();
  });

  it('sans saison, tait les pourcentages sous cinq parties : une seule ferait 100 %', async () => {
    const outOfSeason = MATCHES.slice(0, 1).map((match) => ({ ...match, seasonId: null }));
    await open(
      '',
      page({ profile: aProfile({ season: null }), matches: outOfSeason, seasons: [] }),
    );

    expect(averages()).toEqual([
      'Kills / morts / assists5,0 / 3,0 / 8,0',
      'KDA4,3',
      'Victoires de suite1',
      'Or par minute400',
      'Durée30 min',
    ]);
    expect(champions()).toEqual(['Ornn1 partie']);
  });

  it('ne paraît pas pour qui n’a pas joué', async () => {
    await open('', { profile: aProfile({ season: null }), matches: [] });

    expect(screen.queryByRole('region', { name: 'Son jeu' })).toBeNull();
  });

  it('existe aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    await open('?season=s-3');

    const section = within(screen.getByRole('region', { name: 'Gameplay' }));
    expect(section.getByText('Kills / deaths / assists')).toBeDefined();
    expect(section.getByText('In colour: the change since Saison 1')).toBeDefined();
  });
});
