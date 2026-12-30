import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lazyAuthSource, type AuthSource, type MyCard } from '#src/data/auth-source.ts';
import type { AlbumData, AlbumSeason, PlayerSeasonReview } from '#src/features/album/album.ts';
import { anAlbum, anEntry, NOBODY, openSite, type SiteData } from '#support/render.tsx';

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
  sessionStorage.clear();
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

  it('montre les parties de Fidélité', async () => {
    openAlbum(rewarded({ kind: 'mostGames', playerId: 'p-2' }));

    // Sur sa carte, et sous elle.
    expect((await reward('Fidélité')).getAllByText('10 parties')).toHaveLength(2);
  });

  it('nomme un MVP qui n’a pas de note de saison', async () => {
    openAlbum({
      ...rewarded({ kind: 'mostEventMvps', playerId: 'p-9', titles: 3 }),
      winners: new Map([['p-9', { nickname: 'Vigie', archived: false }]]),
    });

    const mvp = await reward('MVP');
    expect(mvp.getByRole('link', { name: 'Vigie' }).getAttribute('href')).toBe('/player/p-9');
    expect(mvp.getByText('3 titres de MVP de soirée')).toBeDefined();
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

    const mvp = await reward('MVP');
    expect(mvp.getAllByText('Hauban').length).toBeGreaterThan(0);
    expect(mvp.queryByRole('link')).toBeNull();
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

/** Les champions que montrent les cartes de cette partie de la page. */
const championsIn = (part: Element) =>
  [...part.querySelectorAll('.pch-champ-img')].map((icon) => icon.getAttribute('alt'));

/** Laisse finir ce que la page lit encore. */
const settled = () => act(() => new Promise((resolve) => setTimeout(resolve)));

describe('les champions des cartes de l’album', () => {
  // Hauban a gagné deux récompenses : la même carte, deux fois.
  const album = anAlbum({
    players: [LANTERNE, HAUBAN],
    rewards: [
      { kind: 'seasonChampion', playerId: 'p-1' },
      { kind: 'mostImproved', playerId: 'p-2', ratingBefore: 59, ratingAfter: 77 },
      { kind: 'breakthrough', playerId: 'p-2' },
    ],
    winners: WINNERS,
  });
  const cardOf = async (name: string) => {
    const heading = await screen.findByRole('heading', { level: 3, name });
    const card = heading.closest('li')?.querySelector('.pch-frame');
    if (!card) throw new Error(`« ${name} » ne montre pas de carte.`);
    return card;
  };

  it('sont ceux de la saison close, pas ceux d’aujourd’hui', async () => {
    openSite('/album', {
      album,
      seasonCardDetails: {
        's-2/p-1': { champions: ['Ornn', 'Gnar', 'Ashe'] },
        's-2/p-2': { champions: ['Lux'] },
        's-3/p-1': { champions: ['Zyra'] },
      },
    });

    const card = await cardOf('Champion de la saison');
    await waitFor(() => {
      expect(championsIn(card)).toEqual(['Ornn', 'Gnar', 'Ashe']);
    });
    expect(championsIn(await cardOf('Meilleure progression'))).toEqual(['Lux']);
    expect(championsIn(await cardOf('Révélation'))).toEqual(['Lux']);
  });

  it('viennent sans le titre ni le fond que le joueur a choisis aujourd’hui', async () => {
    openSite('/album', {
      album,
      seasonCardDetails: { 's-2/p-1': { champions: ['Ornn'] } },
      cardDetails: { 'p-1': { champions: ['Zyra'], title: 'rookie', background: 'void' } },
    });

    const card = await cardOf('Champion de la saison');
    await waitFor(() => {
      expect(championsIn(card)).toEqual(['Ornn']);
    });

    expect(card.querySelector('.pch-title')).toBeNull();
    expect(card.hasAttribute('data-background')).toBe(false);
  });

  it('portent la saison de l’album', async () => {
    openSite('/album', { album });

    const card = await cardOf('Champion de la saison');

    expect(card.querySelector('.pch-season')?.textContent).toBe('Saison 2');
  });

  it('ne laissent ni icône ni place vide sur la carte d’un joueur sans champion', async () => {
    openSite('/album', { album });

    const card = await cardOf('Champion de la saison');
    await waitFor(() => {
      expect(card.querySelector('.pch-champs-awaited')).toBeNull();
    });

    expect(championsIn(card)).toEqual([]);
  });

  it('manquent sans bruit quand leur lecture échoue', async () => {
    openSite('/album', { album, seasonCardDetails: 'fails' });

    const card = await cardOf('Champion de la saison');
    await settled();

    expect(card.textContent).toContain('Lanterne');
    expect(championsIn(card)).toEqual([]);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('le bilan de saison du joueur connecté', () => {
  const THEO = anEntry({
    playerId: 'p-9',
    nickname: 'Théo',
    rating: 83,
    games: 27,
    editionsPlayed: 6,
  });
  const REVIEW: PlayerSeasonReview = {
    startRating: 70,
    bestEdition: { name: 'ArrakIn House #5', gain: 14 },
    position: { rank: 7, rankedPlayers: 40 },
    eventMvpTitles: 4,
  };
  const UNREAD = 'Le reste de ton bilan n’est pas disponible pour l’instant.';

  const signedIn = (myCard: AuthSource['myCard']): AuthSource => ({
    ...NOBODY,
    hasSavedSession: () => true,
    currentUser: () =>
      Promise.resolve({ accountId: 'u-1', name: 'Théo', role: 'member', adminExpired: false }),
    myCard,
  });
  const THEO_ACCOUNT = signedIn(() =>
    Promise.resolve<MyCard>({ playerId: 'p-9', nickname: 'Théo', seasonRating: null }),
  );
  const openReview = (site: SiteData & { readonly season?: AlbumSeason } = {}) => {
    const { season = SEASON_2, ...data } = site;
    return openSite('/album', {
      album: anAlbum({ season, players: [LANTERNE, THEO] }),
      auth: THEO_ACCOUNT,
      reviews: { [`${season.seasonId}/p-9`]: REVIEW },
      ...data,
    });
  };
  const review = async () => within(await screen.findByRole('region', { name: /bilan de saison/ }));
  const withReview = (changes: Partial<PlayerSeasonReview>) => ({
    reviews: { 's-2/p-9': { ...REVIEW, ...changes } },
  });

  it('montre sa carte, sa progression, sa meilleure édition et son rang', async () => {
    openReview();

    const block = await review();
    expect(block.getByRole('heading', { level: 2, name: 'Ton bilan de saison' })).toBeDefined();
    expect(block.getByRole('link', { name: /Théo/ }).getAttribute('href')).toBe('/player/p-9');
    expect(block.getByText('70 → 83')).toBeDefined();
    expect(
      block.getByText(
        '6 éditions, 27 parties, 4 titres de MVP de soirée. Ta meilleure édition : ArrakIn House #5 (+14). Tu termines 7e sur 40.',
      ),
    ).toBeDefined();
    expect(block.queryByText(/Aperçu/)).toBeNull();
  });

  it('montre sur sa carte les champions de la saison, sans titre ni fond', async () => {
    openReview({
      seasonCardDetails: {
        's-2/p-9': { champions: ['Ornn', 'Gnar'] },
        's-3/p-9': { champions: ['Zyra'] },
      },
      cardDetails: { 'p-9': { champions: ['Zyra'], title: 'rookie', background: 'void' } },
    });

    const card = (await review()).getByRole('link', { name: /Théo/ });
    await waitFor(() => {
      expect(championsIn(card)).toEqual(['Ornn', 'Gnar']);
    });
    expect(card.querySelector('.pch-title, [data-background]')).toBeNull();
  });

  it('garde sa carte et son bilan quand les champions ne se lisent pas', async () => {
    openReview({ seasonCardDetails: 'fails' });

    const block = await review();
    await settled();

    expect(block.getByText('70 → 83')).toBeDefined();
    expect(championsIn(block.getByRole('link', { name: /Théo/ }))).toEqual([]);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('est marqué comme un aperçu pendant la saison', async () => {
    openReview({ season: SEASON_3 });

    const block = await review();
    expect(block.getByText(/^Aperçu : ton bilan peut changer/)).toBeDefined();
    expect(block.getByText(/Tu es 7e sur 40 pour l’instant\.$/)).toBeDefined();
  });

  it('existe aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    openReview();

    expect(
      await screen.findByText(
        '6 events, 27 games, 4 event MVP titles. Your best event: ArrakIn House #5 (+14). You finish #7 of 40.',
      ),
    ).toBeDefined();
  });

  it('dit la première place en toutes lettres', async () => {
    openReview(withReview({ position: { rank: 1, rankedPlayers: 40 } }));

    expect(await screen.findByText(/Tu termines à la première place sur 40\.$/)).toBeDefined();
  });

  it('sans rang, dit combien de parties il faut', async () => {
    openReview(withReview({ position: null }));

    expect(
      await screen.findByText(/Pas de rang : le classement demande 5 parties au moins\.$/),
    ).toBeDefined();
  });

  it('ne cite ni titre ni meilleure édition quand il n’y en a pas', async () => {
    openReview(withReview({ bestEdition: null, eventMvpTitles: 0 }));

    expect(await screen.findByText('6 éditions, 27 parties. Tu termines 7e sur 40.')).toBeDefined();
  });

  it.each([null, 83])('ne montre qu’une note si le départ est %s', async (startRating) => {
    openReview(withReview({ startRating }));

    expect((await review()).queryByText(/→/)).toBeNull();
  });

  it.each([
    ['refuse la lecture', 'fails' as const],
    ['n’a pas encore calculé le bilan', {}],
  ])('garde sa carte et ses parties si la base %s', async (_, reviews) => {
    openReview({ reviews });

    const block = await review();
    expect(block.getByText(`6 éditions, 27 parties. ${UNREAD}`)).toBeDefined();
    expect(screen.getByRole('heading', { name: 'Les récompenses' })).toBeDefined();
  });

  it('dit à qui n’a pas joué la saison qu’il n’a pas de bilan', async () => {
    openReview({ album: anAlbum({ players: [LANTERNE] }) });

    expect(
      (await review()).getByText(/^Tu n’as pas de bilan : tu n’as joué aucune partie/),
    ).toBeDefined();
  });

  it('dit pendant la saison qu’il n’a pas encore de bilan', async () => {
    openReview({ album: anAlbum({ season: SEASON_3, players: [LANTERNE] }) });

    expect((await review()).getByText(/^Tu n’as pas encore de bilan/)).toBeDefined();
  });

  it('ne montre rien de plus à un compte dont la carte ne se lit pas', async () => {
    const auth = signedIn(() => Promise.reject(new Error('Panne.')));
    const { container } = openReview({ auth });

    await screen.findByRole('heading', { name: 'Les récompenses' });
    await vi.waitFor(() => {
      expect(container.querySelector('.album-review')).toBeNull();
    });
    expect(container.textContent).not.toMatch(/ton bilan de saison/i);
  });

  const INVITATION = 'Connecte-toi pour voir ton bilan de saison.';
  const signInButton = () => screen.findByRole('button', { name: 'Se connecter' });

  it('invite un visiteur à se connecter, sans charger la connexion', async () => {
    const load = vi.fn(() => Promise.resolve(NOBODY));
    openReview({ auth: lazyAuthSource(load) });

    expect(await screen.findByText(INVITATION)).toBeDefined();
    expect(await signInButton()).toBeDefined();
    expect(load).not.toHaveBeenCalled();
  });

  it('dit à un compte sans carte liée qu’un admin peut la lier', async () => {
    openReview({ auth: signedIn(() => Promise.resolve(null)) });

    const zone = await screen.findByRole('region', { name: 'Ton bilan de saison' });
    expect(zone.textContent).toContain('Aucune carte n’est liée à ton compte Discord.');
    expect(within(zone).queryByRole('button')).toBeNull();
  });

  it('invite aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    openReview({ auth: NOBODY });

    expect(await screen.findByText('Sign in to see your season review.')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeDefined();
  });

  it('invite de nouveau quand la session enregistrée n’est plus valable', async () => {
    openReview({ auth: { ...NOBODY, hasSavedSession: () => true } });

    expect(await screen.findByText(INVITATION)).toBeDefined();
  });

  it('n’invite pas quand on ne sait pas qui est connecté', async () => {
    const currentUser = () => Promise.reject(new Error('Réseau coupé.'));
    const { container } = openReview({
      auth: { ...NOBODY, hasSavedSession: () => true, currentUser },
    });

    await screen.findByRole('heading', { name: 'Les récompenses' });
    await vi.waitFor(() => {
      expect(container.querySelector('.album-review')).toBeNull();
    });
  });

  it('mène à la connexion, et retient l’album', async () => {
    const signIn = vi.fn(() => Promise.resolve());
    openReview({ auth: { ...NOBODY, signIn } });

    fireEvent.click(await signInButton());

    expect(signIn).toHaveBeenCalledOnce();
    expect(sessionStorage.getItem('arrakis_return')).toBe('/album');
  });

  it('dit que la connexion a échoué', async () => {
    const signIn = () => Promise.reject(new Error('Discord injoignable'));
    openReview({ auth: { ...NOBODY, signIn } });

    fireEvent.click(await signInButton());

    expect((await screen.findByRole('alert')).textContent).toBe('La connexion a échoué. Réessaie.');
  });

  it('garde sa place pendant que la carte du compte se lit', async () => {
    const { container } = openReview({ auth: signedIn(() => new Promise(() => undefined)) });

    await screen.findByRole('heading', { name: 'Les récompenses' });
    expect(container.querySelector('.album-review .ak-empty-block')).not.toBeNull();
  });
});
