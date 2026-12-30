import { describe, expect, it } from 'vitest';
import {
  galleryGroups,
  seasonInSentence,
  type GalleryOptions,
} from '#src/features/gallery/gallery.ts';
import { aGalleryPlayer, aGallerySeason } from '#support/site-data.ts';

/** Les pseudos de chaque saison affichée, dans l'ordre. */
const shown = (
  seasons: readonly ReturnType<typeof aGallerySeason>[],
  options: GalleryOptions = {},
) =>
  galleryGroups(seasons, options).map(({ name, players }) => [
    name,
    players.map((p) => p.nickname),
  ]);

/** Les pseudos affichés, dans une seule saison. */
const cards = (players: readonly ReturnType<typeof aGalleryPlayer>[], options?: GalleryOptions) =>
  shown([aGallerySeason({ players })], options).flatMap(([, nicknames]) => nicknames);

const TWO_SEASONS = [
  aGallerySeason({ players: [aGalleryPlayer({ nickname: 'Amarre', role: 'MID' })] }),
  aGallerySeason({
    seasonId: 's-1',
    name: 'Saison 1',
    closed: true,
    players: [aGalleryPlayer({ nickname: 'Vigie', role: 'JGL' })],
  }),
];

describe('les cartes de la page Joueurs', () => {
  it('se rangent par saison, de la plus récente à la plus ancienne', () => {
    expect(shown(TWO_SEASONS)).toEqual([
      ['Saison 3', ['Amarre']],
      ['Saison 1', ['Vigie']],
    ]);
  });

  it('se rangent comme le classement dans une saison : la note, puis son départage', () => {
    const players = [
      aGalleryPlayer({ nickname: 'Amarre', rating: 74, winrate: 50 }),
      aGalleryPlayer({ nickname: 'Boussole', rating: 74, winrate: 60 }),
      aGalleryPlayer({ nickname: 'Cabestan', rating: 78, winrate: 40 }),
    ];

    expect(cards(players)).toEqual(['Cabestan', 'Boussole', 'Amarre']);
  });

  it('comptent un joueur dès sa première partie', () => {
    expect(cards([aGalleryPlayer({ nickname: 'Mousse', games: 1 })])).toEqual(['Mousse']);
  });

  it('ne gardent que le rôle choisi, sans saison vide', () => {
    expect(shown(TWO_SEASONS, { role: 'JGL' })).toEqual([['Saison 1', ['Vigie']]]);
  });

  it('ne gardent que la saison la plus récente, ou que les passées', () => {
    expect(shown(TWO_SEASONS, { period: 'latest' })).toEqual([['Saison 3', ['Amarre']]]);
    expect(shown(TWO_SEASONS, { period: 'past' })).toEqual([['Saison 1', ['Vigie']]]);
  });

  it('restent dans les saisons passées quand le filtre vide la plus récente', () => {
    expect(shown(TWO_SEASONS, { role: 'JGL', period: 'latest' })).toEqual([]);
    expect(shown(TWO_SEASONS, { role: 'JGL', period: 'past' })).toEqual([['Saison 1', ['Vigie']]]);
  });

  it('se cherchent par un morceau du pseudo, sans tenir compte des accents ni de la casse', () => {
    const players = [
      aGalleryPlayer({ nickname: 'Écume' }),
      aGalleryPlayer({ nickname: 'Boussole' }),
    ];

    expect(cards(players, { search: ' ECU ' })).toEqual(['Écume']);
  });

  it('se cherchent aussi par un alias : un ancien pseudo retrouve le joueur', () => {
    const players = [
      aGalleryPlayer({ nickname: 'Amarre', aliases: ['pha bouée', 'amarre'] }),
      aGalleryPlayer({ nickname: 'Boussole' }),
    ];

    expect(cards(players, { search: 'Bouee' })).toEqual(['Amarre']);
  });

  it('se cherchent comme dans la recherche rapide : « jean luc » trouve « Jean-Luc »', () => {
    expect(cards([aGalleryPlayer({ nickname: 'Jean-Luc' })], { search: 'jean luc' })).toEqual([
      'Jean-Luc',
    ]);
  });
});

describe('le nom d’une saison dans une phrase', () => {
  it('prend une minuscule en français quand c’est « Saison » et un numéro', () => {
    expect(seasonInSentence('Saison 2', 'fr')).toBe('saison 2');
  });

  it.each([
    ['Saison d’hiver', 'fr'],
    ['Coupe des Phares', 'fr'],
    ['Saison 2', 'en'],
  ] as const)('garde « %s » tel quel en %s : l’admin l’a écrit ainsi', (name, language) => {
    expect(seasonInSentence(name, language)).toBe(name);
  });
});
