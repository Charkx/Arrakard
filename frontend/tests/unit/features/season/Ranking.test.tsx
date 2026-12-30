import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthSource } from '#src/data/auth-source.ts';
import type { TeamWithColor } from '#src/shared/identity/team-colors.ts';
import {
  anEntry,
  aPermanentTeam,
  aSeasonPage,
  goBack,
  NOBODY,
  openSite,
  SEASON_2,
} from '#support/render.tsx';

const SEASON_3 = { ...SEASON_2, seasonId: 's-3', name: 'Saison 3', closed: false };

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
    .map((cell) => {
      const copy = cell.cloneNode(true) as Element;
      // Les initiales de l'avatar sont un décor.
      copy.querySelector('.ak-face')?.remove();
      return copy.textContent.replace(/\s/g, ' ');
    });
}

const podium = () => screen.getByRole('list', { name: 'Podium' });

/** Les noms du podium, du premier au troisième. */
const namesOnPodium = () =>
  within(podium())
    .getAllByRole('listitem')
    .map((place) => place.querySelector('.pch-nm')?.textContent);

/** La page de la saison 3, en cours, avec ces joueurs. */
const season = (
  players: ReturnType<typeof anEntry>[],
  teamColors: readonly TeamWithColor[] = [],
) => ({
  seasonPage: aSeasonPage({ seasons: [SEASON_3], season: SEASON_3, players, teamColors }),
});

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('le classement d’une saison', () => {
  it('range les joueurs comme le domaine : note, puis victoires pour départager', async () => {
    openSite(
      '/seasons',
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
      '/seasons',
      season([
        anEntry({ playerId: 'a', nickname: 'Amarre' }),
        anEntry({ playerId: 'e', nickname: 'Épave', archived: true }),
        anEntry({ playerId: 'v', nickname: 'Vigie', games: 4 }),
      ]),
    );

    expect(await namesInTable()).toEqual(['Amarre']);
  });

  it('montre les colonnes de la maquette', async () => {
    openSite('/seasons', season([anEntry()]));

    const headers = (await screen.findAllByRole('columnheader')).map((h) => h.textContent);
    expect(headers).toEqual(['#', 'Joueur', 'Note', 'WR', 'KDA', 'Parties', 'Forme', 'Évol.']);
  });

  it('montre les valeurs de chaque joueur, écrites à la française', async () => {
    openSite(
      '/seasons',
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
    openSite('/seasons', season([anEntry({ role: 'SUP', teamTag: null })]));

    expect((await cellsOf('Lanterne'))[1]).toBe('LanterneSupport');
  });

  it.each([
    ['a baissé', { previousRating: 78 }, '-3'],
    ['n’a pas bougé', { previousRating: 75 }, '–'],
    ['découvre la saison', {}, '–'],
  ])('l’évolution d’un joueur dont la note %s', async (_case, previous, shown) => {
    openSite('/seasons', season([anEntry({ rating: 75, ...previous })]));

    expect((await cellsOf('Lanterne')).at(-1)).toBe(shown);
  });

  it('à note égale, garde l’ordre et les rangs que donne le domaine', async () => {
    openSite(
      '/seasons',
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
      '/seasons',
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
      '/seasons',
      season([
        anEntry({ playerId: 'a', nickname: 'Amarre', rating: 90 }),
        anEntry({ playerId: 'b', nickname: 'Boussole', rating: 85 }),
      ]),
    );
    await screen.findByRole('table');

    expect(within(podium()).getAllByRole('listitem')).toHaveLength(2);
  });

  it('reste celui de toute la saison quand un rôle est choisi', async () => {
    openSite(
      '/seasons?role=MID',
      season([
        anEntry({ playerId: 'a', nickname: 'Amarre', role: 'TOP', rating: 90 }),
        anEntry({ playerId: 'b', nickname: 'Boussole', role: 'MID', rating: 85 }),
      ]),
    );

    expect(await namesInTable()).toEqual(['Boussole']);
    expect(namesOnPodium()).toEqual(['Amarre', 'Boussole']);
  });

  it('reste celui des meilleures notes quand le tableau est trié autrement', async () => {
    openSite(
      '/seasons?sort=kda',
      season([
        anEntry({ playerId: 'a', nickname: 'Amarre', rating: 90, kda: 1 }),
        anEntry({ playerId: 'b', nickname: 'Boussole', rating: 85, kda: 6 }),
      ]),
    );

    expect(await namesInTable()).toEqual(['Boussole', 'Amarre']);
    expect(namesOnPodium()).toEqual(['Amarre', 'Boussole']);
  });

  it('chaque carte ouvre le profil du joueur', async () => {
    openSite('/seasons', season([anEntry({ playerId: 'p-1', nickname: 'Amarre' })]));

    fireEvent.click(await screen.findByRole('link', { name: 'Voir le profil de Amarre' }));

    expect(screen.getByTestId('address').textContent).toBe('/player/p-1');
  });
});

describe('les filtres et le tri du classement', () => {
  const players = season([
    anEntry({ playerId: 'a', nickname: 'Amarre', role: 'SUP' }),
    anEntry({ playerId: 'b', nickname: 'Boussole', role: 'MID' }),
    anEntry({ playerId: 'c', nickname: 'Cabestan', role: 'SUP' }),
  ]);

  it('propose Tous et un filtre par rôle, et rien par division', async () => {
    openSite('/seasons', players);

    const filters = await screen.findByRole('group', { name: 'Rôle' });
    expect(
      within(filters)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Tous', 'Top', 'Jungle', 'Mid', 'ADC', 'Support']);
    expect(screen.queryByText(/Div/)).toBeNull();
  });

  it('le filtre de rôle réduit la liste et s’inscrit dans l’adresse', async () => {
    openSite('/seasons', players);
    await screen.findByRole('table');

    fireEvent.click(screen.getByRole('button', { name: 'Support' }));

    expect(await namesInTable()).toEqual(['Amarre', 'Cabestan']);
    expect(screen.getByTestId('address').textContent).toBe('/seasons?role=SUP');
  });

  it('« Tous » rend la liste entière et une adresse sans filtre', async () => {
    openSite('/seasons?role=SUP', players);
    await screen.findByRole('table');

    fireEvent.click(screen.getByRole('button', { name: 'Tous' }));

    expect(await namesInTable()).toEqual(['Amarre', 'Boussole', 'Cabestan']);
    expect(screen.getByTestId('address').textContent).toBe('/seasons');
  });

  it('une adresse partagée rouvre la page avec son filtre', async () => {
    openSite('/seasons?role=SUP', players);

    expect(await namesInTable()).toEqual(['Amarre', 'Cabestan']);
    expect(screen.getByRole('button', { name: 'Support' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
  });

  it('un rôle sans joueur le dit, sans tableau, et garde les filtres', async () => {
    openSite('/seasons?role=TOP', players);

    expect(await screen.findByText('Aucun joueur classé à ce rôle')).toBeDefined();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByRole('button', { name: 'Tous' })).toBeDefined();
  });

  it('trier par KDA s’inscrit dans l’adresse', async () => {
    openSite('/seasons', players);
    await screen.findByRole('table');

    fireEvent.click(screen.getByRole('button', { name: /KDA/ }));

    expect(screen.getByTestId('address').textContent).toBe('/seasons?sort=kda');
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
  const openAs = (auth: AuthSource, address = '/seasons') =>
    openSite(address, { ...players, auth });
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
    openAs(withCard('b'), '/seasons?sort=kda');

    fireEvent.click(await screen.findByRole('link', { name: 'Ma place' }));

    expect(document.activeElement).toBe(
      within(screen.getByRole('table')).getByRole('link', { name: 'Boussole' }),
    );
    expect(scrolled).toHaveBeenCalledOnce();
    expect(screen.getByTestId('address').textContent).toBe('/seasons?sort=kda');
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
    openSite('/seasons', season([anEntry()]));
    expect((await toggle()).getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(await toggle());
    expect((await toggle()).getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(await toggle());
    expect((await toggle()).getAttribute('aria-pressed')).toBe('false');
  });

  it('se cachent en rendant le tri par note : un tri ne vient jamais d’une colonne cachée', async () => {
    openSite('/seasons?role=TOP&sort=kda', season([anEntry({ role: 'TOP' })]));

    fireEvent.click(await toggle());

    expect(screen.getByTestId('address').textContent).toBe('/seasons?role=TOP');
  });

  it('sont déjà montrées quand l’adresse trie par l’une d’elles', async () => {
    openSite('/seasons?sort=kda', season([anEntry()]));

    expect((await toggle()).getAttribute('aria-pressed')).toBe('true');
  });
});

describe('les autres états de la page', () => {
  it('ouvre le profil d’un joueur, à l’adresse de la v1', async () => {
    openSite('/seasons', season([anEntry({ playerId: 'p-1', nickname: 'Amarre' })]));

    fireEvent.click(within(await screen.findByRole('table')).getByRole('link', { name: 'Amarre' }));

    expect(screen.getByTestId('address').textContent).toBe('/player/p-1');
  });

  it('ouvre le profil d’un joueur au clic n’importe où ailleurs sur sa ligne', async () => {
    openSite('/seasons', season([anEntry({ playerId: 'p-1', rating: 84 })]));

    fireEvent.click(within(await screen.findByRole('table')).getByText('84'));

    expect(screen.getByTestId('address').textContent).toBe('/player/p-1');
  });

  it('ouvre la page de l’équipe, et non le profil, au clic sur l’équipe', async () => {
    openSite('/seasons', season([anEntry({ teamTag: 'PHA' })], [aPermanentTeam()]));

    fireEvent.click(await screen.findByRole('link', { name: 'PHA' }));

    expect(screen.getByTestId('address').textContent).toBe('/team/t-1');
    goBack();
    expect(screen.getByTestId('address').textContent).toBe('/seasons');
  });

  it('garde l’équipe en texte quand les équipes n’ont pas pu être lues', async () => {
    openSite('/seasons', season([anEntry({ teamTag: 'PHA' })]));

    expect((await cellsOf('Lanterne'))[1]).toBe('LanterneMid · PHA');
    expect(screen.queryByRole('link', { name: 'PHA' })).toBeNull();
  });

  it('dit combien de parties il faut quand personne n’en a encore assez, et montre les cartes', async () => {
    openSite('/seasons', season([anEntry({ games: 4 })]));

    expect(await screen.findByText(/Il faut 5 parties pour apparaître/)).toBeDefined();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('list', { name: 'Podium' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Cartes' }));

    expect(cardNames()).toEqual(['Lanterne']);
  });
});

const cardNames = () =>
  within(screen.getByRole('list', { name: 'Les cartes' }))
    .getAllByRole('listitem')
    .map((card) => card.querySelector('.pch-nm')?.textContent);

describe('le classement en cartes', () => {
  const closed = (players: ReturnType<typeof anEntry>[]) => ({
    seasonPage: aSeasonPage({ players }),
  });

  it('s’inscrit dans l’adresse, avec le rôle', async () => {
    openSite(
      '/seasons?role=MID',
      season([
        anEntry({ playerId: 'a', nickname: 'Amarre', role: 'TOP' }),
        anEntry({ playerId: 'b', nickname: 'Boussole', role: 'MID', rating: 70 }),
        anEntry({ playerId: 'c', nickname: 'Cabestan', role: 'MID', rating: 80 }),
      ]),
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Cartes' }));

    expect(cardNames()).toEqual(['Cabestan', 'Boussole']);
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByTestId('address').textContent).toBe('/seasons?role=MID&view=cards');

    fireEvent.click(screen.getByRole('button', { name: 'Tableau' }));

    expect(await namesInTable()).toEqual(['Cabestan', 'Boussole']);
    expect(screen.getByTestId('address').textContent).toBe('/seasons?role=MID');
  });

  it('montre aussi qui a joué une seule partie', async () => {
    openSite('/seasons?view=cards', closed([anEntry({ nickname: 'Vigie', games: 1 })]));

    await screen.findByRole('list', { name: 'Les cartes' });
    expect(cardNames()).toEqual(['Vigie']);
  });

  it('n’en montre que 24 d’abord, puis les suivantes', async () => {
    const many = Array.from({ length: 30 }, (_, i) =>
      anEntry({ playerId: `p-${String(i)}`, nickname: `Joueur ${String(i)}`, rating: 90 - i }),
    );
    const loadSeasonCardDetails = vi.fn(() => Promise.resolve(new Map()));
    openSite('/seasons?view=cards', { ...closed(many), source: { loadSeasonCardDetails } });
    await screen.findByRole('list', { name: 'Les cartes' });
    expect(cardNames()).toHaveLength(24);

    fireEvent.click(screen.getByRole('button', { name: 'Voir plus de cartes' }));

    expect(cardNames()).toHaveLength(30);
    expect(screen.queryByRole('button', { name: 'Voir plus de cartes' })).toBeNull();
    // Chaque lot se lit seul : ajouter des cartes ne relit pas les premières.
    expect(loadSeasonCardDetails).toHaveBeenCalledWith(
      's-2',
      many.slice(24).map((p) => p.playerId),
    );
  });

  it('retrouve au Retour toutes les cartes déjà montrées', async () => {
    const many = Array.from({ length: 60 }, (_, i) =>
      anEntry({ playerId: `p-${String(i)}`, nickname: `Joueur ${String(i)}`, rating: 90 - i }),
    );
    openSite('/seasons?view=cards', closed(many));
    fireEvent.click(await screen.findByRole('button', { name: 'Voir plus de cartes' }));
    expect(cardNames()).toHaveLength(48);

    fireEvent.click(
      within(screen.getByRole('list', { name: 'Les cartes' })).getByRole('link', {
        name: /Joueur 40/,
      }),
    );
    expect(screen.getByTestId('address').textContent).toBe('/player/p-40');
    goBack();

    await screen.findByRole('list', { name: 'Les cartes' });
    expect(cardNames()).toHaveLength(48);
  });

  it('dit quand aucun joueur n’a ce rôle', async () => {
    openSite('/seasons?view=cards&role=TOP', season([anEntry({ role: 'MID' })]));

    expect(await screen.findByText('Aucun joueur à ce rôle')).toBeDefined();
  });
});

describe('le classement d’une saison close', () => {
  const archived = anEntry({ playerId: 'e', nickname: 'Épave', rating: 90, archived: true });
  const players = [archived, anEntry({ playerId: 'a', nickname: 'Amarre' })];

  it('garde un joueur archivé depuis, sans lien vers sa page retirée', async () => {
    openSite('/seasons/s-2', { seasonPage: aSeasonPage({ players }) });

    const table = within(await screen.findByRole('table'));
    expect(table.getByText('Épave')).toBeDefined();
    expect(table.queryByRole('link', { name: 'Épave' })).toBeNull();
    fireEvent.click(table.getByText('90'));
    expect(screen.getByTestId('address').textContent).toBe('/seasons/s-2');
    expect(namesOnPodium()).toEqual(['Épave', 'Amarre']);
    expect(within(podium()).queryByRole('link', { name: /Épave/ })).toBeNull();
  });

  it('s’appelle le classement final', async () => {
    openSite('/seasons/s-2', { seasonPage: aSeasonPage({ players }) });

    expect(await screen.findByRole('heading', { name: 'Le classement final' })).toBeDefined();
    expect(screen.getByRole('table', { name: 'Le classement final' })).toBeDefined();
  });
});

describe('en tête de chaque rôle', () => {
  const leaders = async () =>
    within(await screen.findByRole('list', { name: 'En tête de chaque rôle' }))
      .getAllByRole('listitem')
      .map((item) => item.querySelector('.ak-player-name')?.textContent);

  it('nomme le mieux noté de chaque rôle, dans l’ordre des rôles, sans rôle vide', async () => {
    openSite(
      '/seasons',
      season([
        anEntry({ playerId: 'a', nickname: 'Amarre', role: 'SUP', rating: 90 }),
        anEntry({ playerId: 'b', nickname: 'Boussole', role: 'MID', rating: 70 }),
        anEntry({ playerId: 'c', nickname: 'Cabestan', role: 'MID', rating: 80 }),
        anEntry({ playerId: 'v', nickname: 'Vigie', role: 'TOP', rating: 95, games: 4 }),
      ]),
    );

    expect(await leaders()).toEqual(['Cabestan', 'Amarre']);
  });

  it('dans une saison close, nomme un joueur archivé sans lien', async () => {
    const players = [
      anEntry({ playerId: 'e', nickname: 'Épave', role: 'TOP', rating: 90, archived: true }),
      anEntry({ playerId: 'a', nickname: 'Amarre', role: 'MID' }),
    ];
    openSite('/seasons/s-2', { seasonPage: aSeasonPage({ players }) });

    expect(await leaders()).toEqual(['Épave', 'Amarre']);
    const list = within(screen.getByRole('list', { name: 'En tête de chaque rôle' }));
    expect(list.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/player/a',
    ]);
  });
});
