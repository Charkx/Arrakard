import { describe, expect, it } from 'vitest';
import {
  galleryGroups,
  galleryPlayers,
  type GalleryOptions,
} from '#src/features/gallery/gallery.ts';
import { aGalleryPlayer, anEntry } from '#support/site-data.ts';

/** Les pseudos de chaque palier affiché, dans l'ordre. */
const shown = (
  players: readonly ReturnType<typeof aGalleryPlayer>[],
  options: GalleryOptions = {},
) =>
  galleryGroups(players, options).map(({ tier, players: cards }) => [
    tier,
    cards.map((p) => p.nickname),
  ]);

describe('les cartes de la galerie', () => {
  it('se groupent par palier, du plus haut au plus bas, sans palier vide', () => {
    const players = [
      aGalleryPlayer({ nickname: 'Amarre', rating: 65, tier: 'bronze' }),
      aGalleryPlayer({ nickname: 'Boussole', rating: 93, tier: 'elite' }),
      aGalleryPlayer({ nickname: 'Cabestan', rating: 82, tier: 'gold' }),
    ];

    expect(shown(players)).toEqual([
      ['elite', ['Boussole']],
      ['gold', ['Cabestan']],
      ['bronze', ['Amarre']],
    ]);
  });

  it('se rangent comme le classement dans un palier : la note, puis son départage', () => {
    const players = [
      aGalleryPlayer({ nickname: 'Amarre', rating: 74, winrate: 50 }),
      aGalleryPlayer({ nickname: 'Boussole', rating: 74, winrate: 60 }),
      aGalleryPlayer({ nickname: 'Cabestan', rating: 78, winrate: 40 }),
    ];

    expect(shown(players)).toEqual([['silver', ['Cabestan', 'Boussole', 'Amarre']]]);
  });

  it('comptent un joueur dès sa première partie, mais jamais un joueur archivé', () => {
    const players = [
      aGalleryPlayer({ nickname: 'Amarre', games: 1 }),
      aGalleryPlayer({ nickname: 'Épave', archived: true }),
    ];

    expect(shown(players)).toEqual([['silver', ['Amarre']]]);
  });

  it('se rangent par pseudo sur demande, accents et casse ignorés', () => {
    const players = [
      aGalleryPlayer({ nickname: 'zoé', rating: 79 }),
      aGalleryPlayer({ nickname: 'Écume', rating: 71 }),
      aGalleryPlayer({ nickname: 'amarre', rating: 75 }),
    ];

    expect(shown(players, { sort: 'nickname' })).toEqual([['silver', ['amarre', 'Écume', 'zoé']]]);
  });

  it('ne gardent que le rôle choisi', () => {
    const players = [
      aGalleryPlayer({ nickname: 'Amarre', role: 'SUP' }),
      aGalleryPlayer({ nickname: 'Boussole', role: 'MID' }),
    ];

    expect(shown(players, { role: 'SUP' })).toEqual([['silver', ['Amarre']]]);
  });

  it('ne gardent que le palier choisi', () => {
    const players = [
      aGalleryPlayer({ nickname: 'Amarre', tier: 'gold' }),
      aGalleryPlayer({ nickname: 'Boussole', tier: 'silver' }),
    ];

    expect(shown(players, { tier: 'gold' })).toEqual([['gold', ['Amarre']]]);
  });

  it('se cherchent par un morceau du pseudo, sans tenir compte des accents ni de la casse', () => {
    const players = [
      aGalleryPlayer({ nickname: 'Écume' }),
      aGalleryPlayer({ nickname: 'Boussole' }),
    ];

    expect(shown(players, { search: ' ECU ' })).toEqual([['silver', ['Écume']]]);
  });

  it('se cherchent aussi par un alias : un ancien pseudo retrouve le joueur', () => {
    const players = [
      aGalleryPlayer({ nickname: 'Amarre', aliases: ['pha bouée', 'amarre'] }),
      aGalleryPlayer({ nickname: 'Boussole' }),
    ];

    expect(shown(players, { search: 'Bouee' })).toEqual([['silver', ['Amarre']]]);
  });
});

describe('les joueurs de la galerie', () => {
  it('sont ceux de la saison avec leurs alias, sans un profil fusionné', () => {
    const season = [anEntry({ playerId: 'conservé' }), anEntry({ playerId: 'absorbé' })];

    const players = galleryPlayers(season, [
      { playerId: 'conservé', aliases: ['bouée'] },
      { playerId: 'sans match', aliases: [] },
    ]);

    expect(players.map((p) => [p.playerId, p.aliases])).toEqual([['conservé', ['bouée']]]);
  });
});
