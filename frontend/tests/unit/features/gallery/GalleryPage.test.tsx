import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataSource } from '#src/data/data-source.ts';
import type { GalleryPlayer } from '#src/features/gallery/gallery.ts';
import {
  aGalleryPlayer,
  aGallerySeason,
  aPermanentTeam,
  goBack,
  openSite,
} from '#support/render.tsx';

const gallery = (...players: GalleryPlayer[]) => ({
  gallery: { seasons: [aGallerySeason({ players })], teamColors: [aPermanentTeam()] },
});

/** Deux joueurs cette saison, et Vigie, absente depuis la saison 1. */
const THREE_PLAYERS = {
  gallery: {
    seasons: [
      aGallerySeason({
        players: [
          aGalleryPlayer({ nickname: 'Écume', role: 'SUP', rating: 88, aliases: ['bouée'] }),
          aGalleryPlayer({ nickname: 'Amarre', role: 'MID', rating: 82, teamTag: 'PHA' }),
        ],
      }),
      aGallerySeason({
        seasonId: 's-1',
        name: 'Saison 1',
        closed: true,
        players: [aGalleryPlayer({ nickname: 'Vigie', role: 'MID', rating: 86 })],
      }),
    ],
    teamColors: [aPermanentTeam()],
  },
};

/** Trente joueurs, du mieux noté au moins bien noté : J01, J02… */
const THIRTY_PLAYERS = gallery(
  ...Array.from({ length: 30 }, (_, i) =>
    aGalleryPlayer({ nickname: `J${String(i + 1).padStart(2, '0')}`, rating: 99 - i }),
  ),
);

/** La carte d'un joueur : le lien vers son profil. */
const card = (nickname: string) =>
  screen.findByRole('link', { name: `Voir le profil de ${nickname}` });
const CARD = /^Voir le profil de /;

/** Les pseudos affichés, toutes saisons confondues. */
const nicknames = () =>
  screen
    .queryAllByRole('link', { name: CARD })
    .map((link) => link.getAttribute('aria-label')?.replace(CARD, ''));

/** Les pseudos d'une saison. */
const nicknamesIn = async (title: string) =>
  within(await screen.findByRole('region', { name: title }))
    .getAllByRole('link', { name: CARD })
    .map((link) => link.getAttribute('aria-label')?.replace(CARD, ''));

const searchBox = () => screen.findByRole<HTMLInputElement>('searchbox');
const search = async (text: string) => {
  fireEvent.change(await searchBox(), { target: { value: text } });
};
const address = () => screen.getByTestId('address').textContent;

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('la page Joueurs', () => {
  it('range les cartes par saison, et garde un absent dans sa dernière', async () => {
    openSite('/players', THREE_PLAYERS);

    expect(await nicknamesIn('Cette saison')).toEqual(['Écume', 'Amarre']);
    expect(await nicknamesIn('Dernière fois en saison 1')).toEqual(['Vigie']);
  });

  it('chaque carte porte sa note, son équipe et sa saison', async () => {
    openSite('/players', THREE_PLAYERS);

    const amarre = await card('Amarre');
    expect(amarre.querySelector('.pch-ovr')?.textContent).toBe('82');
    expect(amarre.querySelector('.pch-team-name')?.textContent).toBe('Les Phares');
    expect(amarre.querySelector('.pch-season')?.textContent).toBe('Saison 3');
    expect((await card('Vigie')).querySelector('.pch-season')?.textContent).toBe('Saison 1');
  });

  it('chaque carte ouvre le profil du joueur', async () => {
    openSite('/players', THREE_PLAYERS);

    fireEvent.click(await card('Amarre'));

    expect(address()).toBe('/player/Amarre');
  });

  const TODAYS_TEAM = 'L’équipe affichée est celle d’aujourd’hui.';

  it('dit une seule fois que les saisons passées montrent l’équipe d’aujourd’hui', async () => {
    const [present, absent] = THREE_PLAYERS.gallery.seasons;
    if (!present || !absent) throw new Error('Deux saisons attendues.');
    const older = { ...absent, seasonId: 's-0', name: 'Saison 0' };
    const players = [aGalleryPlayer({ nickname: 'Goéland' })];
    openSite('/players', {
      gallery: { seasons: [present, absent, { ...older, players }], teamColors: [] },
    });

    await card('Goéland');

    expect(screen.getAllByText(TODAYS_TEAM)).toHaveLength(1);
    const past = screen.getByRole('region', { name: 'Dernière fois en saison 1' });
    expect(within(past).getByText(TODAYS_TEAM)).toBeDefined();
  });

  it('ne parle pas de l’équipe quand seule la saison en cours est affichée', async () => {
    openSite('/players?period=latest', THREE_PLAYERS);

    await card('Amarre');

    expect(screen.queryByText(TODAYS_TEAM)).toBeNull();
  });

  it('compte les joueurs de chaque saison, et annonce le total', async () => {
    openSite('/players', THREE_PLAYERS);
    await searchBox();

    expect(screen.getByRole('region', { name: 'Cette saison' }).textContent).toContain('2 joueurs');
    expect(document.querySelector('.gallery-count')?.textContent).toBe('3 joueurs');
  });

  it('au début d’une saison sans joueur, la dernière jouée se nomme', async () => {
    const closed = aGallerySeason({
      seasonId: 's-2',
      name: 'Saison 2',
      closed: true,
      players: [aGalleryPlayer({ nickname: 'Amarre' })],
    });
    openSite('/players', { gallery: { seasons: [closed], teamColors: [] } });

    expect(await nicknamesIn('Saison 2')).toEqual(['Amarre']);
    expect(screen.getByRole('button', { name: 'Saison 2' })).toBeDefined();
    expect(screen.queryByText('Cette saison')).toBeNull();
  });

  it('la recherche réduit les cartes et le total, et s’inscrit dans l’adresse', async () => {
    openSite('/players', THREE_PLAYERS);

    await search('ecu');

    expect(nicknames()).toEqual(['Écume']);
    expect(document.querySelector('.gallery-count')?.textContent).toBe('1 joueur');
    expect(address()).toBe('/players?q=ecu');
    expect((await searchBox()).value).toBe('ecu');
  });

  it('un alias retrouve le joueur', async () => {
    openSite('/players', THREE_PLAYERS);

    await search('bouee');

    expect(nicknames()).toEqual(['Écume']);
  });

  it('le filtre de rôle réduit les cartes et s’inscrit dans l’adresse', async () => {
    openSite('/players', THREE_PLAYERS);

    fireEvent.change(await screen.findByLabelText('Rôle'), { target: { value: 'MID' } });

    expect(nicknames()).toEqual(['Amarre', 'Vigie']);
    expect(address()).toBe('/players?role=MID');
  });

  it('le filtre de période garde les absents, et « Tous » rend tout le monde', async () => {
    openSite('/players', THREE_PLAYERS);
    const period = within(await screen.findByRole('group', { name: 'Période' }));

    fireEvent.click(period.getByRole('button', { name: 'Saisons passées' }));

    expect(nicknames()).toEqual(['Vigie']);
    expect(address()).toBe('/players?period=past');

    fireEvent.click(period.getByRole('button', { name: 'Tous' }));

    expect(nicknames()).toHaveLength(3);
    expect(address()).toBe('/players');
  });

  it('retrouve sa recherche et ses filtres au retour arrière', async () => {
    openSite('/players?q=a&role=MID&period=latest', THREE_PLAYERS);
    fireEvent.click(await card('Amarre'));

    goBack();

    expect((await searchBox()).value).toBe('a');
    expect(screen.getByLabelText<HTMLSelectElement>('Rôle').value).toBe('MID');
    expect(screen.getByRole('button', { name: 'Cette saison' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(nicknames()).toEqual(['Amarre']);
  });

  it('sans résultat, un bouton efface la recherche et les filtres', async () => {
    openSite('/players?q=introuvable&role=MID&period=past', THREE_PLAYERS);

    expect(await screen.findByText('Aucun joueur trouvé')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Effacer la recherche et les filtres' }));

    expect(nicknames()).toHaveLength(3);
    expect(address()).toBe('/players');
    // Le bouton a disparu : le clavier repart du champ de recherche, vidé.
    expect((await searchBox()).value).toBe('');
    expect(document.activeElement).toBe(await searchBox());
  });

  it('sans aucun joueur, un message remplace la recherche et les cartes', async () => {
    openSite('/players', { gallery: { seasons: [], teamColors: [] } });

    expect(await screen.findByText('La saison commence')).toBeDefined();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('dit que la page charge, puis quand les joueurs n’ont pas pu être chargés', async () => {
    openSite('/players', { gallery: 'fails' });

    expect(screen.getByText('Chargement…')).toBeDefined();
    expect((await screen.findByRole('alert')).textContent).toContain('n’ont pas pu être chargés');
  });

  it('le haut de la page mène aux saisons', () => {
    openSite('/players', THREE_PLAYERS);

    fireEvent.click(within(screen.getByRole('main')).getByRole('link', { name: 'Saisons' }));

    expect(address()).toBe('/seasons');
  });
});

describe('une saison de plus de 24 joueurs', () => {
  const showAll = () => screen.findByRole('button', { name: 'Voir les 6 autres' });

  it('montre les 24 premiers, puis tous sur demande', async () => {
    openSite('/players', THIRTY_PLAYERS);

    fireEvent.click(await showAll());

    expect(nicknames()).toHaveLength(30);
    expect(screen.queryByRole('button', { name: /^Voir les/ })).toBeNull();
  });

  it('dépliée, rend le clavier à la première carte ajoutée : son bouton a disparu', async () => {
    openSite('/players', THIRTY_PLAYERS);

    fireEvent.click(await showAll());

    expect(document.activeElement).toBe(await card('J25'));
  });

  it('ne montre pas de bouton pour 24 joueurs', async () => {
    const [season] = THIRTY_PLAYERS.gallery.seasons;
    openSite('/players', gallery(...(season?.players.slice(0, 24) ?? [])));

    await card('J24');

    expect(screen.queryByRole('button', { name: /^Voir/ })).toBeNull();
  });

  it('reste dépliée au retour arrière', async () => {
    openSite('/players', THIRTY_PLAYERS);
    fireEvent.click(await showAll());
    fireEvent.click(await card('J30'));

    goBack();

    expect(await card('J30')).toBeDefined();
  });
});

describe('ce que les cartes montrent en plus de la note', () => {
  const championsOf = async (nickname: string) =>
    [...(await card(nickname)).querySelectorAll('.pch-champ-img')].map((img) =>
      img.getAttribute('alt'),
    );
  /** Laisse finir ce que la page lit encore. */
  const settled = () => act(() => new Promise((resolve) => setTimeout(resolve)));

  it('vient d’aujourd’hui pour la saison en cours, et de sa saison pour un absent', async () => {
    openSite('/players', {
      ...THREE_PLAYERS,
      cardDetails: { Amarre: { champions: ['Ornn'], title: 'rookie' } },
      seasonCardDetails: { 's-1/Vigie': { champions: ['Zyra'] } },
    });

    await waitFor(async () => {
      expect(await championsOf('Amarre')).toEqual(['Ornn']);
      expect(await championsOf('Vigie')).toEqual(['Zyra']);
    });
    expect((await card('Amarre')).querySelector('.pch-title')?.textContent).toBe('Recrue');
  });

  /** Les joueurs demandés à chaque lecture. */
  const spied = () => {
    const loadCardDetails = vi.fn<DataSource['loadCardDetails']>((ids) =>
      Promise.resolve(new Map(ids.map((id) => [id, { champions: ['Ornn'] }]))),
    );
    return { loadCardDetails, sizes: () => loadCardDetails.mock.calls.map(([ids]) => ids.length) };
  };

  it('se lit par 24 cartes au plus, et seulement pour les cartes affichées', async () => {
    const { loadCardDetails, sizes } = spied();
    openSite('/players', { ...THIRTY_PLAYERS, source: { loadCardDetails } });
    await card('J24');
    await settled();
    expect(sizes().filter((size) => size > 0)).toEqual([24]);

    fireEvent.click(await screen.findByRole('button', { name: 'Voir les 6 autres' }));
    await settled();

    expect(sizes().filter((size) => size > 0)).toEqual([24, 6]);
    expect(await championsOf('J30')).toEqual(['Ornn']);
  });

  it('ne se relit pas quand la recherche réduit la liste', async () => {
    const { loadCardDetails, sizes } = spied();
    openSite('/players', { ...THIRTY_PLAYERS, source: { loadCardDetails } });
    await card('J24');
    await settled();

    await search('J0');
    await settled();

    expect(sizes().filter((size) => size > 0)).toEqual([24]);
    expect(await championsOf('J09')).toEqual(['Ornn']);
  });

  it('ne se relit pas quand la recherche vide une saison, puis la rend', async () => {
    const { loadCardDetails, sizes } = spied();
    openSite('/players', { ...THREE_PLAYERS, source: { loadCardDetails } });
    await card('Amarre');
    await settled();

    await search('Vigie');
    await search('');
    await settled();

    expect(sizes().filter((size) => size > 0)).toEqual([2]);
    expect(await championsOf('Amarre')).toEqual(['Ornn']);
  });

  it('un échec n’empêche pas de lire les cartes suivantes, et ne se relit pas en boucle', async () => {
    const { loadCardDetails, sizes } = spied();
    loadCardDetails.mockRejectedValueOnce(new Error('Base injoignable'));
    openSite('/players', { ...THIRTY_PLAYERS, source: { loadCardDetails } });
    await card('J24');
    await settled();

    fireEvent.click(await screen.findByRole('button', { name: 'Voir les 6 autres' }));
    await settled();

    expect(await championsOf('J30')).toEqual(['Ornn']);
    expect(await championsOf('J01')).toEqual([]);
    expect(sizes().filter((size) => size > 0)).toEqual([24, 6]);
  });

  it('laisse les cartes entières si elle ne se lit pas', async () => {
    openSite('/players', { ...THREE_PLAYERS, cardDetails: 'fails', seasonCardDetails: 'fails' });
    await settled();

    expect(nicknames()).toEqual(['Écume', 'Amarre', 'Vigie']);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
