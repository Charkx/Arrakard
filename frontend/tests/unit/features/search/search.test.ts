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
  ).players.shown.map((player) => player.nickname);

/** Les noms des équipes trouvées, dans l'ordre. */
const teamNamesFor = (query: string, ...teams: readonly Parameters<typeof aSearchableTeam>[0][]) =>
  quickSearch(searchData({ teams: teams.map(aSearchableTeam) }), query).teams.shown.map(
    (team) => team.name,
  );

describe('la recherche rapide', () => {
  it('trouve un joueur par un bout de son pseudo', () => {
    expect(nicknamesFor('lot', 'Matelot', 'Hauban')).toEqual(['Matelot']);
  });

  it('ignore les accents et les majuscules', () => {
    expect(nicknamesFor('épa', 'Epave', 'Hauban')).toEqual(['Epave']);
    expect(nicknamesFor('EPA', 'Épave', 'Hauban')).toEqual(['Épave']);
  });

  it('rapproche les apostrophes, les tirets et « œ », dans un nom comme à son début', () => {
    expect(nicknamesFor('jean luc', 'Le Jean-Luc', 'Jean-Luc')).toEqual([
      'Jean-Luc',
      'Le Jean-Luc',
    ]);
    expect(nicknamesFor("l'oeil", 'L’Œil')).toEqual(['L’Œil']);
  });

  it('ne trouve rien tant que rien n’est tapé, qu’une espace ou un tiret', () => {
    expect(nicknamesFor('', 'Hauban')).toEqual([]);
    expect(nicknamesFor(' -', 'Hauban')).toEqual([]);
  });

  it('trouve un joueur par un ancien pseudo', () => {
    const player = aSearchablePlayer({ nickname: 'Hauban', aliases: ['vieux loup'] });

    expect(quickSearch(searchData({ players: [player] }), 'Loup').players.shown).toEqual([player]);
  });

  it('trouve une équipe par son nom, son tag ou un ancien nom', () => {
    const team = aSearchableTeam({ tag: 'MRS', name: 'Marées', formerNames: ['Les Embruns'] });
    const data = searchData({ teams: [team, aSearchableTeam()] });

    expect(quickSearch(data, 'maree').teams.shown).toEqual([team]);
    expect(quickSearch(data, 'mrs').teams.shown).toEqual([team]);
    expect(quickSearch(data, 'embrun').teams.shown).toEqual([team]);
  });

  it('trouve une édition par son nom', () => {
    const editions = [aSearchableEdition({ name: 'Ligue des Marées' }), aSearchableEdition()];

    expect(quickSearch(searchData({ editions }), 'maree').editions.shown).toEqual([editions[0]]);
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

    expect(
      quickSearch(searchData({ editions }), 'ligue').editions.shown.map((e) => e.name),
    ).toEqual(['Ligue D1 #2', 'Ligue D1 #1', 'Super ligue']);
  });

  it('montre six résultats au plus par sorte, les premiers du rangement, et compte les autres', () => {
    const names = ['Mb', 'Ma', 'Mh', 'Mg', 'Mf', 'Me', 'Md', 'Mc'];
    const found = quickSearch(
      searchData({
        players: names.map((nickname) => aSearchablePlayer({ nickname })),
        teams: names.map((name) => aSearchableTeam({ name })),
        editions: names.map((name, i) => aSearchableEdition({ name, date: `2026-01-0${i + 1}` })),
      }),
      'm',
    );

    const firstSix = ['Ma', 'Mb', 'Mc', 'Md', 'Me', 'Mf'];
    expect(found.players.shown.map((p) => p.nickname)).toEqual(firstSix);
    expect(found.teams.shown.map((team) => team.name)).toEqual(firstSix);
    expect(found.editions.shown.map((e) => e.name)).toEqual(['Mc', 'Md', 'Me', 'Mf', 'Mg', 'Mh']);
    expect([found.players, found.teams, found.editions].map((kind) => kind.hiddenCount)).toEqual([
      2, 2, 2,
    ]);
  });

  it('range les équipes par ordre alphabétique', () => {
    const teams = [{ name: 'Marsouins' }, { name: 'Écumart' }, { name: 'Marées' }];

    expect(teamNamesFor('mar', ...teams)).toEqual(['Marées', 'Marsouins', 'Écumart']);
  });

  it('ne fait pas passer devant un joueur dont seul un alias commence par le texte', () => {
    const players = [
      aSearchablePlayer({ nickname: 'Balise', aliases: ['marin'] }),
      aSearchablePlayer({ nickname: 'Amarre' }),
    ];

    expect(
      quickSearch(searchData({ players }), 'mar').players.shown.map((p) => p.nickname),
    ).toEqual(['Amarre', 'Balise']);
  });

  it('met en premier l’équipe dont le tag est exactement le texte', () => {
    const teams = [
      { name: 'Marées', tag: 'MRS' },
      { name: 'Marsouins', tag: 'MSN' },
      { name: 'Vent du Sud', tag: 'MAR' },
    ];

    expect(teamNamesFor('mar', ...teams)).toEqual(['Vent du Sud', 'Marées', 'Marsouins']);
  });
});
