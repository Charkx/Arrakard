import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AlbumData, AlbumSeason } from '#src/features/album/album.ts';
import { anAlbum, anEntry, openSite } from '#support/render.tsx';

const SEASON_2: AlbumSeason = {
  seasonId: 's-2',
  name: 'Saison 2',
  closed: true,
  plannedEndDate: null,
};
const SEASON_3: AlbumSeason = { ...SEASON_2, seasonId: 's-3', name: 'Saison 3', closed: false };

const LANTERNE = anEntry({ playerId: 'p-1', nickname: 'Lanterne', rating: 91, tier: 'elite' });
const HAUBAN = anEntry({ playerId: 'p-2', nickname: 'Hauban', rating: 77, editionsPlayed: 5 });

const WINNERS = new Map([
  ['p-1', { nickname: 'Lanterne', archived: false }],
  ['p-2', { nickname: 'Hauban', archived: false }],
]);

const openAlbum = (album: Partial<AlbumData>, address = '/album') =>
  openSite(address, { album: anAlbum(album) });

/** Le bloc de la récompense de ce nom. */
const reward = async (name: string) => {
  const heading = await screen.findByRole('heading', { level: 3, name });
  const block = heading.closest('li');
  if (block === null) throw new Error(`« ${name} » n'est pas dans la liste.`);
  return within(block);
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-24T12:00:00Z') });
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('la saison de l’album', () => {
  it('nomme la saison close et montre ses cartes figées', async () => {
    openAlbum({ players: [HAUBAN, LANTERNE] });

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Album : Saison 2' }),
    ).toBeDefined();
    const cards = screen.getByRole('list', { name: 'Les cartes figées' });
    expect(
      within(cards)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Lanterne', 'Hauban']);
  });

  it('garde la carte d’un joueur archivé depuis, sans lien vers sa page retirée', async () => {
    openAlbum({ players: [{ ...HAUBAN, archived: true }] });

    const cards = await screen.findByRole('list', { name: 'Les cartes figées' });
    expect(within(cards).getByText('Hauban')).toBeDefined();
    expect(within(cards).queryByRole('link')).toBeNull();
  });

  it('marque la saison en cours comme un aperçu, avec sa fin prévue', async () => {
    const season = { ...SEASON_3, plannedEndDate: '2027-01-04' };
    openAlbum({ seasons: [season, SEASON_2], season });

    expect(
      await screen.findByText(/Aperçu : la saison se clôt le 4 janvier 2027, dans 11 jours\./),
    ).toBeDefined();
    expect(screen.queryByText(/Aucune saison n’est encore close/)).toBeNull();
  });

  it('dit que la saison est en cours quand sa fin n’est pas prévue', async () => {
    openAlbum({ seasons: [SEASON_3], season: SEASON_3 });

    expect(await screen.findByText(/Aperçu : la saison est en cours\./)).toBeDefined();
  });

  it('dit qu’aucune saison n’est encore close', async () => {
    openAlbum({ seasons: [SEASON_3], season: SEASON_3 });

    expect(await screen.findByText(/Aucune saison n’est encore close\./)).toBeDefined();
  });

  it('marque, dans la liste des saisons, celle qui est ouverte', async () => {
    openAlbum({ seasons: [SEASON_3, SEASON_2], season: SEASON_2 }, '/album/s-2');

    const seasons = await screen.findByRole('navigation', { name: 'Saisons' });
    const links = within(seasons).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('aria-current')])).toEqual([
      ['Saison 3', null],
      ['Saison 2', 'page'],
    ]);
  });

  it('mène aux autres saisons', async () => {
    openAlbum({ seasons: [SEASON_3, SEASON_2], season: SEASON_2 }, '/album/s-2');

    fireEvent.click(await screen.findByRole('link', { name: 'Saison 3' }));

    expect(screen.getByTestId('address').textContent).toBe('/album/s-3');
  });

  it('demande la saison de l’adresse', async () => {
    const loadAlbum = vi.fn(() => Promise.resolve(anAlbum()));
    openSite('/album/s-2', { source: { loadAlbum } });

    await screen.findByRole('heading', { level: 1, name: 'Album : Saison 2' });
    expect(loadAlbum).toHaveBeenCalledWith('s-2');
  });

  it('dit qu’une saison inconnue est introuvable, et garde la liste', async () => {
    openAlbum({ season: null }, '/album/inconnue');

    expect(await screen.findByText('Saison introuvable')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Saison 2' })).toBeDefined();
  });

  it('dit qu’il n’y a encore aucune saison', async () => {
    openAlbum({ seasons: [], season: null });

    expect(await screen.findByText('Aucune saison pour l’instant')).toBeDefined();
  });

  it('dit qu’une saison n’a pas de carte', async () => {
    openAlbum({});

    expect(await screen.findByText(/Aucune carte pour cette saison/)).toBeDefined();
  });

  it('dit qu’il n’a pas pu être chargé', async () => {
    openSite('/album', { album: 'fails' });

    expect((await screen.findByRole('alert')).textContent).toContain('L’album n’a pas pu être');
  });
});

describe('les récompenses de l’album', () => {
  const rewarded = (...rewards: NonNullable<AlbumData['rewards']>) => ({
    players: [LANTERNE, HAUBAN],
    winners: WINNERS,
    rewards,
  });

  it('montre la note finale du champion', async () => {
    openAlbum(rewarded({ kind: 'seasonChampion', playerId: 'p-1' }));

    const champion = await reward('Champion de la saison');
    expect(champion.getByText('Note finale 91')).toBeDefined();
    expect(champion.getByRole('link').getAttribute('href')).toBe('/player/p-1');
  });

  it('parle de note actuelle tant que la saison est en cours', async () => {
    openAlbum({
      ...rewarded({ kind: 'seasonChampion', playerId: 'p-1' }),
      seasons: [SEASON_3],
      season: SEASON_3,
    });

    expect((await reward('Champion de la saison')).getByText('Note actuelle 91')).toBeDefined();
  });

  it('montre le chemin de la meilleure progression', async () => {
    openAlbum(
      rewarded({ kind: 'mostImproved', playerId: 'p-2', ratingBefore: 59, ratingAfter: 77 }),
    );

    expect((await reward('Meilleure progression')).getByText('59 → 77')).toBeDefined();
  });

  it('montre la note et les éditions de la révélation', async () => {
    openAlbum(rewarded({ kind: 'breakthrough', playerId: 'p-2' }));

    expect((await reward('Révélation')).getByText('77 en 5 éditions')).toBeDefined();
  });

  it('nomme un roi des MVP qui n’a pas de note de saison', async () => {
    openAlbum({
      ...rewarded({ kind: 'mostEventMvps', playerId: 'p-9', titles: 3 }),
      winners: new Map([['p-9', { nickname: 'Vigie', archived: false }]]),
    });

    const king = await reward('Roi des MVP');
    expect(king.getByRole('link', { name: 'Vigie' }).getAttribute('href')).toBe('/player/p-9');
    expect(king.getByText('3 titres de MVP de soirée')).toBeDefined();
  });

  it.each([
    ['avec sa carte', 'p-2'],
    ['sans carte', 'p-9'],
  ])('nomme un gagnant archivé %s, sans lien vers sa page retirée', async (_case, playerId) => {
    openAlbum({
      players: [{ ...HAUBAN, archived: true }],
      winners: new Map([[playerId, { nickname: 'Hauban', archived: true }]]),
      rewards: [{ kind: 'mostEventMvps', playerId, titles: 3 }],
    });

    const king = await reward('Roi des MVP');
    expect(king.getAllByText('Hauban').length).toBeGreaterThan(0);
    expect(king.queryByRole('link')).toBeNull();
  });

  it('montre les deux joueurs du duo et leur bilan ensemble', async () => {
    openAlbum(rewarded({ kind: 'bestDuo', playerIds: ['p-1', 'p-2'], games: 6, wins: 5 }));

    const duo = await screen.findByRole('list', { name: 'Meilleur duo' });
    expect(
      within(duo)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Lanterne', 'Hauban']);
    expect(screen.getByText(/6 matchs ensemble, 83\s%\sde victoires/)).toBeDefined();
  });

  it('ne montre pas une récompense que personne n’a gagnée', async () => {
    openAlbum(rewarded({ kind: 'seasonChampion', playerId: 'p-1' }));

    await reward('Champion de la saison');
    expect(screen.queryByRole('heading', { name: 'Révélation' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Meilleur duo' })).toBeNull();
  });

  it('dit qu’il n’y en a aucune', async () => {
    openAlbum(rewarded());

    expect(await screen.findByText('Aucune récompense à montrer pour cette saison.')).toBeDefined();
  });

  it('dit qu’elles n’ont pas pu être lues, sans emporter les cartes', async () => {
    openAlbum({ players: [LANTERNE], rewards: null });

    expect(await screen.findByRole('link', { name: 'Lanterne' })).toBeDefined();
    expect(
      screen.getByText('Les récompenses ne sont pas disponibles pour l’instant.'),
    ).toBeDefined();
    expect(screen.queryByText(/Aucune récompense/)).toBeNull();
  });
});
