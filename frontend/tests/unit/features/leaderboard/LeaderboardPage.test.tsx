import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthSource } from '#src/data/auth-source.ts';
import type { TeamWithColor } from '#src/shared/identity/team-colors.ts';
import { anEntry, aPermanentTeam, goBack, NOBODY, openSite } from '#support/render.tsx';

/** Les noms du tableau, dans l'ordre affiché. */
async function namesInTable() {
  const table = await screen.findByRole('table');
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.querySelector('.lb-name')?.textContent);
}

/** Le texte de chaque case de la ligne d'un joueur. */
async function cellsOf(nickname: string) {
  const table = await screen.findByRole('table');
  const row = within(table).getByRole('link', { name: nickname }).closest('tr');
  if (row === null) throw new Error(`${nickname} n’est pas dans le tableau.`);
  return within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent.replace(/\s/g, ' '));
}

const podium = () => screen.getByRole('list', { name: 'Podium' });

/** Les noms du podium, du premier au troisième. */
const namesOnPodium = () =>
  within(podium())
    .getAllByRole('listitem')
    .map((place) => place.querySelector('.pch-nm')?.textContent);

const season = (
  entries: ReturnType<typeof anEntry>[],
  teamColors: readonly TeamWithColor[] = [],
) => ({ seasonName: 'Saison 3', entries, teamColors });

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('la page Classement', () => {
  it('son haut mène à l’album', async () => {
    openSite('/leaderboard', season([anEntry()]));

    fireEvent.click(within(await screen.findByRole('main')).getByRole('link', { name: /Album/ }));

    expect(screen.getByTestId('address').textContent).toBe('/album');
  });

  it('range les joueurs comme le domaine : note, puis victoires pour départager', async () => {
    openSite(
      '/leaderboard',
      season([
        anEntry({ playerId: 'a', nickname: 'Amarre', rating: 70, winrate: 50 }),
        anEntry({ playerId: 'b', nickname: 'Boussole', rating: 88, winrate: 50 }),
        anEntry({ playerId: 'c', nickname: 'Cabestan', rating: 70, winrate: 65 }),
      ]),
    );

    expect(await namesInTable()).toEqual(['Boussole', 'Cabestan', 'Amarre']);
  });

  it('n’affiche ni les joueurs archivés, ni ceux qui ont moins de 5 parties', async () => {
    openSite(
      '/leaderboard',
      season([
        anEntry({ playerId: 'a', nickname: 'Amarre' }),
        anEntry({ playerId: 'e', nickname: 'Épave', archived: true }),
        anEntry({ playerId: 'v', nickname: 'Vigie', games: 4 }),
      ]),
    );

    expect(await namesInTable()).toEqual(['Amarre']);
  });

  it('dit le nom de la saison en cours', async () => {
    openSite('/leaderboard', season([anEntry()]));

    expect(
      await screen.findByText('Saison 3, toutes compétitions. Mis à jour à chaque publication.'),
    ).toBeDefined();
  });

  it('montre les colonnes de la maquette', async () => {
    openSite('/leaderboard', season([anEntry()]));

    const headers = (await screen.findAllByRole('columnheader')).map((h) => h.textContent);
    expect(headers).toEqual(['#', 'Joueur', 'Note', 'WR', 'KDA', 'Parties', 'Forme', 'Évol.']);
  });

  it('montre les valeurs de chaque joueur, écrites à la française', async () => {
    openSite(
      '/leaderboard',
      season([
        anEntry({
          nickname: 'Lanterne',
          role: 'JGL',
          teamTag: 'MAR',
          rating: 84,
          winrate: 71,
          kda: 5.03,
          games: 26,
          recentForm: 'up',
          previousRating: 82,
        }),
      ]),
    );

    expect(await cellsOf('Lanterne')).toEqual([
      '1',
      'LanterneJungle · MAR',
      '84',
      '71 %',
      '5,03',
      '26',
      '↑',
      '+2',
    ]);
    expect(screen.getByRole('img', { name: 'En forme' })).toBeDefined();
  });

  it('un joueur sans équipe n’affiche que son rôle', async () => {
    openSite('/leaderboard', season([anEntry({ role: 'SUP', teamTag: null })]));

    expect((await cellsOf('Lanterne'))[1]).toBe('LanterneSupport');
  });

  it.each([
    ['a baissé', { previousRating: 78 }, '-3'],
    ['n’a pas bougé', { previousRating: 75 }, '–'],
    ['découvre la saison', {}, '–'],
  ])('l’évolution d’un joueur dont la note %s', async (_case, previous, shown) => {
    openSite('/leaderboard', season([anEntry({ rating: 75, ...previous })]));

    expect((await cellsOf('Lanterne')).at(-1)).toBe(shown);
  });

  it('à note égale, garde l’ordre et les rangs que donne le domaine', async () => {
    openSite(
      '/leaderboard',
      season([
        anEntry({ playerId: 'z', nickname: 'Zéphyr', rating: 80, kda: 3 }),
        anEntry({ playerId: 'a', nickname: 'Amarre', rating: 80, kda: 3 }),
        anEntry({ playerId: 'k', nickname: 'Misaine', rating: 80, kda: 4 }),
      ]),
    );

    expect(await namesInTable()).toEqual(['Misaine', 'Amarre', 'Zéphyr']);
    expect((await cellsOf('Zéphyr'))[0]).toBe('3');
    expect(namesOnPodium()).toEqual(['Misaine', 'Amarre', 'Zéphyr']);
  });
});

describe('le podium', () => {
  it('montre les cartes des trois premiers, dans l’ordre', async () => {
    openSite(
      '/leaderboard',
      season([
        anEntry({ playerId: 'c', nickname: 'Cabestan', rating: 80 }),
        anEntry({ playerId: 'a', nickname: 'Amarre', rating: 90 }),
        anEntry({ playerId: 'd', nickname: 'Drisse', rating: 70 }),
        anEntry({ playerId: 'b', nickname: 'Boussole', rating: 85 }),
      ]),
    );
    await screen.findByRole('table');

    expect(namesOnPodium()).toEqual(['Amarre', 'Boussole', 'Cabestan']);
  });

  it('avec deux joueurs classés, n’a que deux places', async () => {
    openSite(
      '/leaderboard',
      season([
        anEntry({ playerId: 'a', nickname: 'Amarre', rating: 90 }),
        anEntry({ playerId: 'b', nickname: 'Boussole', rating: 85 }),
      ]),
    );
    await screen.findByRole('table');

    expect(within(podium()).getAllByRole('listitem')).toHaveLength(2);
  });

  it('suit le filtre de rôle', async () => {
    openSite(
      '/leaderboard',
      season([
        anEntry({ playerId: 'a', nickname: 'Amarre', role: 'TOP', rating: 90 }),
        anEntry({ playerId: 'b', nickname: 'Boussole', role: 'MID', rating: 85 }),
        anEntry({ playerId: 'c', nickname: 'Cabestan', role: 'MID', rating: 80 }),
      ]),
    );
    await screen.findByRole('table');

    fireEvent.click(screen.getByRole('button', { name: 'Mid' }));

    expect(namesOnPodium()).toEqual(['Boussole', 'Cabestan']);
  });

  it('reste celui des meilleures notes quand le tableau est trié autrement', async () => {
    openSite(
      '/leaderboard?sort=kda',
      season([
        anEntry({ playerId: 'a', nickname: 'Amarre', rating: 90, kda: 1 }),
        anEntry({ playerId: 'b', nickname: 'Boussole', rating: 85, kda: 6 }),
      ]),
    );

    expect(await namesInTable()).toEqual(['Boussole', 'Amarre']);
    expect(namesOnPodium()).toEqual(['Amarre', 'Boussole']);
  });

  it('chaque carte ouvre le profil du joueur', async () => {
    openSite('/leaderboard', season([anEntry({ playerId: 'p-1', nickname: 'Amarre' })]));

    fireEvent.click(await screen.findByRole('link', { name: 'Voir le profil de Amarre' }));

    expect(screen.getByTestId('address').textContent).toBe('/player/p-1');
  });
});

describe('les plus fortes hausses', () => {
  it('montre les trois joueurs qui ont le plus gagné à la dernière édition', async () => {
    openSite(
      '/leaderboard',
      season([
        anEntry({ playerId: 'a', nickname: 'Amarre', rating: 80, previousRating: 79 }),
        anEntry({ playerId: 'b', nickname: 'Boussole', rating: 75, previousRating: 66 }),
        anEntry({ playerId: 'c', nickname: 'Cabestan', rating: 74, previousRating: 70 }),
        anEntry({ playerId: 'd', nickname: 'Drisse', rating: 70, previousRating: 68 }),
      ]),
    );

    const list = await screen.findByRole('list', { name: 'Plus fortes hausses' });
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Boussole+9', 'Cabestan+4', 'Drisse+2']);
  });

  it('disparaissent quand aucune note n’a monté', async () => {
    openSite('/leaderboard', season([anEntry({ rating: 70, previousRating: 74 })]));
    await screen.findByRole('table');

    expect(screen.queryByText('Plus fortes hausses')).toBeNull();
  });
});

describe('les filtres et le tri du classement', () => {
  const players = season([
    anEntry({ playerId: 'a', nickname: 'Amarre', role: 'SUP' }),
    anEntry({ playerId: 'b', nickname: 'Boussole', role: 'MID' }),
    anEntry({ playerId: 'c', nickname: 'Cabestan', role: 'SUP' }),
  ]);

  it('propose Tous et un filtre par rôle, et rien par division', async () => {
    openSite('/leaderboard', players);

    const filters = await screen.findByRole('group', { name: 'Rôle' });
    expect(
      within(filters)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Tous', 'Top', 'Jungle', 'Mid', 'ADC', 'Support']);
    expect(screen.queryByText(/Div/)).toBeNull();
  });

  it('le filtre de rôle réduit la liste et s’inscrit dans l’adresse', async () => {
    openSite('/leaderboard', players);
    await screen.findByRole('table');

    fireEvent.click(screen.getByRole('button', { name: 'Support' }));

    expect(await namesInTable()).toEqual(['Amarre', 'Cabestan']);
    expect(screen.getByTestId('address').textContent).toBe('/leaderboard?role=SUP');
  });

  it('« Tous » rend la liste entière et une adresse sans filtre', async () => {
    openSite('/leaderboard?role=SUP', players);
    await screen.findByRole('table');

    fireEvent.click(screen.getByRole('button', { name: 'Tous' }));

    expect(await namesInTable()).toEqual(['Amarre', 'Boussole', 'Cabestan']);
    expect(screen.getByTestId('address').textContent).toBe('/leaderboard');
  });

  it('une adresse partagée rouvre la page avec son filtre', async () => {
    openSite('/leaderboard?role=SUP', players);

    expect(await namesInTable()).toEqual(['Amarre', 'Cabestan']);
    expect(screen.getByRole('button', { name: 'Support' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it('un rôle sans joueur le dit, sans tableau ni podium, et garde les filtres', async () => {
    openSite('/leaderboard?role=TOP', players);

    expect(await screen.findByText('Aucun joueur classé à ce rôle')).toBeDefined();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('list', { name: 'Podium' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Tous' })).toBeDefined();
  });

  it('trier par KDA s’inscrit dans l’adresse', async () => {
    openSite('/leaderboard', players);
    await screen.findByRole('table');

    fireEvent.click(screen.getByRole('button', { name: /KDA/ }));

    expect(screen.getByTestId('address').textContent).toBe('/leaderboard?sort=kda');
  });
});

describe('la ligne du joueur connecté', () => {
  const players = season([
    anEntry({ playerId: 'a', nickname: 'Amarre', role: 'TOP', rating: 90 }),
    anEntry({ playerId: 'b', nickname: 'Boussole', role: 'MID', rating: 80 }),
    anEntry({ playerId: 'v', nickname: 'Vigie', games: 4 }),
  ]);
  const signedIn = (myCard: AuthSource['myCard']): AuthSource => ({
    ...NOBODY,
    hasSavedSession: () => true,
    currentUser: () =>
      Promise.resolve({ accountId: 'u-1', name: 'Théo', role: 'member', adminExpired: false }),
    myCard,
  });
  const withCard = (playerId: string) =>
    signedIn(() => Promise.resolve({ playerId, nickname: 'Peu importe', seasonRating: null }));
  const openAs = (auth: AuthSource, address = '/leaderboard') =>
    openSite(address, { leaderboard: players, auth });
  /** Le compte est lu en entier : la barre du site le montre. */
  const accountShown = () => screen.findByRole('button', { name: 'Menu du compte' });
  const myPlace = () => screen.queryByRole('link', { name: 'Ma place' });

  it('se repère au mot « Toi », et elle seule', async () => {
    openAs(withCard('b'));

    expect(await screen.findByText('Toi')).toBeDefined();
    expect((await cellsOf('Boussole'))[1]).toBe('BoussoleToi · Mid · PHA');
    expect((await cellsOf('Amarre'))[1]).toBe('AmarreTop · PHA');
  });

  it('« Ma place » y mène, et le focus suit, sans changer l’adresse', async () => {
    const scrolled = vi.fn();
    Element.prototype.scrollIntoView = scrolled;
    openAs(withCard('b'), '/leaderboard?sort=kda');

    fireEvent.click(await screen.findByRole('link', { name: 'Ma place' }));

    expect(document.activeElement).toBe(
      within(screen.getByRole('table')).getByRole('link', { name: 'Boussole' }),
    );
    expect(scrolled).toHaveBeenCalledOnce();
    expect(screen.getByTestId('address').textContent).toBe('/leaderboard?sort=kda');
  });

  it('« Ma place » disparaît quand le filtre la cache, et revient avec elle', async () => {
    openAs(withCard('b'));
    await screen.findByRole('link', { name: 'Ma place' });

    fireEvent.click(screen.getByRole('button', { name: 'Top' }));
    expect(myPlace()).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Mid' }));
    expect(myPlace()).not.toBeNull();
  });

  it.each([
    ['n’est pas classé', withCard('v')],
    ['n’a pas de carte', signedIn(() => Promise.resolve(null))],
    ['a une carte qui n’a pas pu être lue', signedIn(() => Promise.reject(new Error('Panne.')))],
  ])('ni repère ni lien quand le compte %s', async (_case, auth) => {
    openAs(auth);
    await screen.findByRole('table');
    await accountShown();

    expect(myPlace()).toBeNull();
    expect(screen.queryByText('Toi')).toBeNull();
  });

  it('déconnecté, ni repère ni lien', async () => {
    openAs(NOBODY);
    await screen.findByRole('table');

    expect(myPlace()).toBeNull();
    expect(screen.queryByText('Toi')).toBeNull();
  });
});

/** Le style les cache sur téléphone (`screens.spec.ts`) ; ici, l'état du bouton. */
describe('« Toutes les colonnes », sur téléphone', () => {
  const toggle = () => screen.findByRole('button', { name: 'Toutes les colonnes' });

  it('se montrent et se cachent d’un bouton', async () => {
    openSite('/leaderboard', season([anEntry()]));
    expect((await toggle()).getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(await toggle());
    expect((await toggle()).getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(await toggle());
    expect((await toggle()).getAttribute('aria-pressed')).toBe('false');
  });

  it('se cachent en rendant le tri par note : un tri ne vient jamais d’une colonne cachée', async () => {
    openSite('/leaderboard?role=TOP&sort=kda', season([anEntry({ role: 'TOP' })]));

    fireEvent.click(await toggle());

    expect(screen.getByTestId('address').textContent).toBe('/leaderboard?role=TOP');
  });

  it('sont déjà montrées quand l’adresse trie par l’une d’elles', async () => {
    openSite('/leaderboard?sort=kda', season([anEntry()]));

    expect((await toggle()).getAttribute('aria-pressed')).toBe('true');
  });
});

describe('les autres états de la page', () => {
  it('ouvre le profil d’un joueur, à l’adresse de la v1', async () => {
    openSite('/leaderboard', season([anEntry({ playerId: 'p-1', nickname: 'Amarre' })]));

    fireEvent.click(await screen.findByRole('link', { name: 'Amarre' }));

    expect(screen.getByTestId('address').textContent).toBe('/player/p-1');
  });

  it('ouvre le profil d’un joueur au clic n’importe où ailleurs sur sa ligne', async () => {
    openSite('/leaderboard', season([anEntry({ playerId: 'p-1', rating: 84 })]));

    fireEvent.click(within(await screen.findByRole('table')).getByText('84'));

    expect(screen.getByTestId('address').textContent).toBe('/player/p-1');
  });

  it('ouvre la page de l’équipe, et non le profil, au clic sur l’équipe', async () => {
    openSite('/leaderboard', season([anEntry({ teamTag: 'PHA' })], [aPermanentTeam()]));

    fireEvent.click(await screen.findByRole('link', { name: 'PHA' }));

    expect(screen.getByTestId('address').textContent).toBe('/team/t-1');
    goBack();
    expect(screen.getByTestId('address').textContent).toBe('/leaderboard');
  });

  it('garde l’équipe en texte quand les équipes n’ont pas pu être lues', async () => {
    openSite('/leaderboard', season([anEntry({ teamTag: 'PHA' })]));

    expect((await cellsOf('Lanterne'))[1]).toBe('LanterneMid · PHA');
    expect(screen.queryByRole('link', { name: 'PHA' })).toBeNull();
  });

  it('au début d’une saison, un message remplace le tableau et le podium', async () => {
    openSite('/leaderboard', season([]));

    expect(await screen.findByText('La saison commence')).toBeDefined();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('list', { name: 'Podium' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Rôle' })).toBeNull();
  });

  it('dit combien de parties il faut quand personne n’en a encore assez', async () => {
    openSite('/leaderboard', season([anEntry({ games: 4 })]));

    expect(await screen.findByText(/Il faut 5 parties pour apparaître/)).toBeDefined();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('dit quand aucune saison n’est en cours', async () => {
    openSite('/leaderboard', { seasonName: null, entries: [], teamColors: [] });

    expect(await screen.findByText('Aucune saison en cours')).toBeDefined();
    expect(screen.queryByText('La saison commence')).toBeNull();
  });

  it('dit quand le classement n’a pas pu être chargé', async () => {
    openSite('/leaderboard', 'fails');

    expect((await screen.findByRole('alert')).textContent).toContain('n’a pas pu être chargé');
  });
});
