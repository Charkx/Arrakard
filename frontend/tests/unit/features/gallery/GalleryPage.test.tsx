import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GalleryPlayer } from '#src/features/gallery/gallery.ts';
import { aGalleryPlayer, aPermanentTeam, goBack, openSite } from '#support/render.tsx';

const gallery = (...players: GalleryPlayer[]) => ({
  gallery: { seasonName: 'Saison 3', players, teamColors: [aPermanentTeam()] },
});

/** Une petite galerie : deux cartes Or, une Argent. */
const THREE_PLAYERS = gallery(
  aGalleryPlayer({ nickname: 'Écume', role: 'SUP', rating: 88, tier: 'gold', aliases: ['bouée'] }),
  aGalleryPlayer({ nickname: 'Amarre', role: 'MID', rating: 82, tier: 'gold' }),
  aGalleryPlayer({ nickname: 'Boussole', role: 'MID', rating: 74, tier: 'silver' }),
);

/** Les cartes d'un palier : le texte de chacune, dans l'ordre. */
const cardsOf = async (tier: string) =>
  within(await screen.findByRole('list', { name: tier }))
    .getAllByRole('listitem')
    .map((card) => card.textContent);

/** Les pseudos affichés, tous paliers confondus. */
const nicknames = () =>
  screen.getAllByRole('listitem').map((item) => item.querySelector('[title]')?.textContent);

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
  it('montre une carte par joueur, groupées par palier', async () => {
    openSite('/players', THREE_PLAYERS);

    expect(await cardsOf('Or')).toEqual(['ÉCÉcumeSupport · PHA88', 'AMAmarreMid · PHA82']);
    expect(await cardsOf('Argent')).toEqual(['BOBoussoleMid · PHA74']);
    expect(screen.queryByRole('heading', { name: /Élite/ })).toBeNull();
  });

  it('chaque carte ouvre le profil du joueur', async () => {
    openSite('/players', gallery(aGalleryPlayer({ playerId: 'p-1', nickname: 'Amarre' })));

    fireEvent.click(await screen.findByRole('link', { name: /Amarre/ }));

    expect(address()).toBe('/player/p-1');
  });

  it('l’équipe d’une carte ouvre sa page, par un lien à part', async () => {
    openSite('/players', gallery(aGalleryPlayer({ nickname: 'Amarre', teamTag: 'PHA' })));

    fireEvent.click(await screen.findByRole('link', { name: 'PHA' }));

    expect(address()).toBe('/team/t-1');
    goBack();
    expect(address()).toBe('/players');
    await screen.findByRole('link', { name: 'Amarre' });
    expect(document.querySelector('a a')).toBeNull();
  });

  it('compte les joueurs affichés, au total et par palier', async () => {
    openSite('/players', THREE_PLAYERS);
    await searchBox();

    expect(screen.getByText('3 joueurs')).toBeDefined();
    expect(screen.getByText('2 joueurs')).toBeDefined();
    expect(screen.getByText('1 joueur')).toBeDefined();
  });

  it('la recherche réduit les cartes et le compteur, et s’inscrit dans l’adresse', async () => {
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

    expect(nicknames()).toEqual(['Amarre', 'Boussole']);
    expect(address()).toBe('/players?role=MID');
  });

  it('le filtre de palier réduit les cartes, et « Tous » les rend', async () => {
    openSite('/players', THREE_PLAYERS);
    const tiers = within(await screen.findByRole('group', { name: 'Palier' }));

    fireEvent.click(tiers.getByRole('button', { name: 'Argent' }));

    expect(nicknames()).toEqual(['Boussole']);
    expect(address()).toBe('/players?tier=silver');

    fireEvent.click(tiers.getByRole('button', { name: 'Tous' }));

    expect(nicknames()).toHaveLength(3);
    expect(address()).toBe('/players');
  });

  it('le tri par pseudo range les cartes de chaque palier', async () => {
    openSite('/players', THREE_PLAYERS);

    fireEvent.change(await screen.findByLabelText('Trier'), { target: { value: 'nickname' } });

    expect(nicknames()).toEqual(['Amarre', 'Écume', 'Boussole']);
    expect(address()).toBe('/players?sort=nickname');
  });

  it('une adresse partagée rouvre la page avec sa recherche, ses filtres et son tri', async () => {
    openSite('/players?q=a&role=MID&tier=gold&sort=nickname', THREE_PLAYERS);

    expect((await searchBox()).value).toBe('a');
    expect(screen.getByLabelText<HTMLSelectElement>('Rôle').value).toBe('MID');
    expect(screen.getByRole('button', { name: 'Or' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByLabelText<HTMLSelectElement>('Trier').value).toBe('nickname');
    expect(nicknames()).toEqual(['Amarre']);
  });

  it('sans résultat, un bouton efface la recherche et les filtres, et garde le tri', async () => {
    openSite('/players?q=introuvable&role=MID&tier=gold&sort=nickname', THREE_PLAYERS);

    expect(await screen.findByText('Aucun joueur trouvé')).toBeDefined();
    expect(screen.getByText('0 joueur')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Effacer la recherche et les filtres' }));

    expect(nicknames()).toHaveLength(3);
    expect(address()).toBe('/players?sort=nickname');
    // Le bouton a disparu : le clavier repart du champ de recherche, vidé.
    expect((await searchBox()).value).toBe('');
    expect(document.activeElement).toBe(await searchBox());
  });

  it('au début d’une saison, un message remplace la recherche et les cartes', async () => {
    openSite('/players', gallery());

    expect(await screen.findByText('La saison commence')).toBeDefined();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('dit quand aucune saison n’est en cours', async () => {
    openSite('/players', { gallery: { seasonName: null, players: [], teamColors: [] } });

    expect(await screen.findByText('Aucune saison en cours')).toBeDefined();
    expect(screen.queryByText('La saison commence')).toBeNull();
  });

  it('dit que la page charge, puis quand les joueurs n’ont pas pu être chargés', async () => {
    openSite('/players', { gallery: 'fails' });

    expect(screen.getByText('Chargement…')).toBeDefined();
    expect((await screen.findByRole('alert')).textContent).toContain('n’ont pas pu être chargés');
  });

  it('le bouton des filtres les déplie, le dit, puis les replie', async () => {
    openSite('/players', THREE_PLAYERS);
    const toggle = await screen.findByRole('button', { name: 'Filtres' });
    const filters = document.getElementById(toggle.getAttribute('aria-controls') ?? '');

    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(filters?.contains(screen.getByLabelText('Rôle'))).toBe(true);
    expect(filters?.contains(await searchBox())).toBe(false);

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it.each([
    ['?q=a&sort=nickname', 'Filtres'],
    ['?role=MID', 'Filtres · 1 actif'],
    ['?q=a&role=MID&tier=gold', 'Filtres · 2 actifs'],
    ['?role=inconnu', 'Filtres'],
  ])('avec « %s », le bouton des filtres annonce « %s »', async (query, name) => {
    openSite(`/players${query}`, THREE_PLAYERS);

    expect(await screen.findByRole('button', { name })).toBeDefined();
  });

  it('le haut de la page mène aux saisons', () => {
    openSite('/players', THREE_PLAYERS);

    fireEvent.click(within(screen.getByRole('main')).getByRole('link', { name: 'Saisons' }));

    expect(address()).toBe('/seasons');
  });
});
