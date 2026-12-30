import { describe, expect, it } from 'vitest';
import { quickSearch } from '#src/features/search/search.ts';
import {
  aSearchableEdition,
  aSearchablePlayer,
  aSearchableTeam,
  searchData,
} from '#support/site-data.ts';

/** Les pseudos trouvés parmi ces joueurs, dans l'ordre. */
const nicknamesFor = (query: string, ...nicknames: readonly string[]) =>
  quickSearch(
    searchData({ players: nicknames.map((nickname) => aSearchablePlayer({ nickname })) }),
    query,
  ).players.map((player) => player.nickname);

describe('la recherche rapide', () => {
  it('trouve un joueur par un bout de son pseudo', () => {
    expect(nicknamesFor('lot', 'Matelot', 'Hauban')).toEqual(['Matelot']);
  });

  it('ignore les accents et les majuscules', () => {
    expect(nicknamesFor('épa', 'Epave', 'Hauban')).toEqual(['Epave']);
    expect(nicknamesFor('EPA', 'Épave', 'Hauban')).toEqual(['Épave']);
  });

  it('ne trouve rien tant que rien n’est tapé, même une espace', () => {
    expect(nicknamesFor('', 'Hauban')).toEqual([]);
    expect(nicknamesFor(' ', 'Hauban')).toEqual([]);
  });

  it('trouve un joueur par un ancien pseudo', () => {
    const player = aSearchablePlayer({ nickname: 'Hauban', aliases: ['vieux loup'] });

    expect(quickSearch(searchData({ players: [player] }), 'Loup').players).toEqual([player]);
  });

  it('trouve une équipe par son nom, son tag ou un ancien nom', () => {
    const team = aSearchableTeam({ tag: 'MRS', name: 'Marées', formerNames: ['Les Embruns'] });
    const data = searchData({ teams: [team, aSearchableTeam()] });

    expect(quickSearch(data, 'maree').teams).toEqual([team]);
    expect(quickSearch(data, 'mrs').teams).toEqual([team]);
    expect(quickSearch(data, 'embrun').teams).toEqual([team]);
  });

  it('trouve une édition par son nom', () => {
    const editions = [aSearchableEdition({ name: 'Ligue des Marées' }), aSearchableEdition()];

    expect(quickSearch(searchData({ editions }), 'maree').editions).toEqual([editions[0]]);
  });

  it('range d’abord les noms qui commencent par le texte, puis par ordre alphabétique', () => {
    expect(nicknamesFor('ma', 'Amarre', 'Misaine', 'Matelot', 'Écumart', 'Mât')).toEqual([
      'Mât',
      'Matelot',
      'Amarre',
      'Écumart',
    ]);
  });

  it('range les éditions qui commencent par le texte de la plus récente à la plus ancienne', () => {
    const editions = [
      aSearchableEdition({ name: 'Super ligue', date: '2026-12-01' }),
      aSearchableEdition({ name: 'Ligue D1 #1', date: '2026-01-10' }),
      aSearchableEdition({ name: 'Ligue D1 #2', date: '2026-10-03' }),
    ];

    expect(quickSearch(searchData({ editions }), 'ligue').editions.map((e) => e.name)).toEqual([
      'Ligue D1 #2',
      'Ligue D1 #1',
      'Super ligue',
    ]);
  });

  it('montre six résultats au plus par sorte, les premiers du rangement', () => {
    const nicknames = ['Mb', 'Ma', 'Mg', 'Mf', 'Me', 'Md', 'Mc'];

    expect(nicknamesFor('m', ...nicknames)).toEqual(['Ma', 'Mb', 'Mc', 'Md', 'Me', 'Mf']);
  });
});
