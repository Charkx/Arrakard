import { describe, expect, it } from 'vitest';
import {
  defaultBestOf,
  winsNeeded,
  playsSeries,
  toSeries,
  type BestOf,
  type EditionType,
  type SeriesFact,
  type SeriesGame,
} from '#domain/index.ts';

/** Des manches numérotées à partir de 1, ARK contre SAL : « ASA » dit qui gagne chacune. */
const games = (winners: string, overrides: Partial<SeriesGame> = {}): SeriesGame[] =>
  Array.from(winners, (winner, i) => ({
    matchNumber: i + 1,
    teams: ['ARK', 'SAL'],
    winnerTeam: winner === 'A' ? 'ARK' : 'SAL',
    ...overrides,
  }));

const aSeries = (overrides: Partial<SeriesFact> = {}): SeriesFact => ({
  id: 'serie',
  round: null,
  matchday: null,
  bestOf: 3,
  ...overrides,
});

/** « BO3 2-1 ARK (1,2,3) » : le format, le score, le vainqueur et les matchs de chaque série. */
const lines = (played: readonly SeriesGame[], type: EditionType = 'league_div1') =>
  toSeries(type, played).map(({ bestOf, wins, winner, teams, games: own }) =>
    [
      `BO${String(bestOf)}`,
      wins.join('-'),
      winner === null ? 'sans vainqueur' : teams[winner],
      `(${own.map((game) => game.matchNumber).join(',')})`,
    ].join(' '),
  );

describe('le format par défaut', () => {
  it.each<[EditionType, SeriesFact['round'], BestOf]>([
    ['inhouse', null, 1],
    ['inhouse', 'grandFinal', 1],
    ['external_event', null, 1],
    ['league_div1', null, 3],
    ['league_div2', 'loserRound', 3],
    ['tournament', 'winnerSemifinal', 3],
    ['league_div1', 'winnerFinal', 5],
    ['tournament', 'loserFinal', 5],
    ['tournament', 'grandFinal', 5],
    ['lan', null, 1],
    ['lan', 'winnerSemifinal', 3],
    ['lan', 'winnerFinal', 3],
    ['lan', 'loserFinal', 3],
    ['lan', 'grandFinal', 5],
  ])('%s, tour %s : BO%s', (type, round, bestOf) => {
    expect(defaultBestOf(type, round)).toBe(bestOf);
  });
});

describe('les types d’édition qui jouent des séries', () => {
  it.each<[EditionType, boolean]>([
    ['league_div1', true],
    ['league_div2', true],
    ['tournament', true],
    ['lan', true],
    ['inhouse', false],
    ['external_lan', false],
    ['external_event', false],
  ])('%s : %s', (type, expected) => {
    expect(playsSeries(type)).toBe(expected);
  });
});

describe('une série saisie', () => {
  it('se gagne à la deuxième manche gagnée en BO3', () => {
    expect(lines(games('ASA', { series: aSeries() }))).toEqual(['BO3 2-1 ARK (1,2,3)']);
  });

  it('n’a pas de vainqueur tant qu’aucune équipe n’a assez de manches', () => {
    expect(lines(games('A', { series: aSeries() }))).toEqual(['BO3 1-0 sans vainqueur (1)']);
    expect(lines(games('AAS', { series: aSeries({ bestOf: 5 }) }))).toEqual([
      'BO5 2-1 sans vainqueur (1,2,3)',
    ]);
  });

  it('compte les manches quels que soient les côtés, la casse et l’ordre reçu', () => {
    const [first, second, third] = games('ASA', { series: aSeries() }) as [
      SeriesGame,
      SeriesGame,
      SeriesGame,
    ];
    const swapped = { ...second, teams: ['sal ', 'ark'] as const };

    expect(lines([third, swapped, first])).toEqual(['BO3 2-1 ARK (1,2,3)']);
  });

  it('dit son tour, sa journée et les manches jouées après sa victoire', () => {
    const [series] = toSeries(
      'league_div1',
      games('AAS', { series: aSeries({ matchday: 2 }), matchday: 9 }),
    );

    expect(series).toMatchObject({ id: 'serie', round: null, matchday: 2, winner: 0 });
    expect(series?.extraGames.map((game) => game.matchNumber)).toEqual([3]);
  });

  it('reste distincte d’une autre série entre les mêmes équipes', () => {
    const played = games('AASS').map((game, i) => ({
      ...game,
      series: aSeries({ id: i < 2 ? 'aller' : 'retour' }),
    }));

    expect(lines(played)).toEqual(['BO3 2-0 ARK (1,2)', 'BO3 0-2 SAL (3,4)']);
  });
});

describe('les anciens matchs, regroupés en séries', () => {
  it('les matchs d’une journée entre deux équipes forment une série', () => {
    const played = games('ASASS').map((game, i) => ({ ...game, matchday: i < 3 ? 1 : 4 }));

    expect(lines(played)).toEqual(['BO3 2-1 ARK (1,2,3)', 'BO3 0-2 SAL (4,5)']);
  });

  it('sans journée, ceux de deux équipes se suivent, et une série gagnée laisse place à la suivante', () => {
    expect(lines(games('AASAS'))).toEqual(['BO3 2-0 ARK (1,2)', 'BO3 1-2 SAL (3,4,5)']);
  });

  it.each([
    ['AAA', 'BO5 3-0 ARK (1,2,3)'],
    ['AASA', 'BO5 3-1 ARK (1,2,3,4)'],
    ['AASSA', 'BO5 3-2 ARK (1,2,3,4,5)'],
    ['ASASA', 'BO5 3-2 ARK (1,2,3,4,5)'],
  ])(
    'sans journée, %s ne se coupe pas en BO3 dont une inachevée : c’est une BO5',
    (played, line) => {
      expect(lines(games(played))).toEqual([line]);
    },
  );

  it('sans journée, une BO5 peut suivre une BO3', () => {
    expect(lines(games('SSAAA'))).toEqual(['BO3 0-2 SAL (1,2)', 'BO5 3-0 ARK (3,4,5)']);
  });

  it('sans journée, une manche seule après deux séries gagnées reste à part si rien ne fait une BO5', () => {
    expect(lines(games('AAAAS'))).toEqual([
      'BO3 2-0 ARK (1,2)',
      'BO3 2-0 ARK (3,4)',
      'BO3 0-1 SAL (5)',
    ]);
  });

  it('les matchs d’autres équipes entre deux manches ne coupent pas la série', () => {
    const [first, second, third] = games('AAA') as [SeriesGame, SeriesGame, SeriesGame];
    const other = { ...second, teams: ['GIE', 'CAL'] as const, winnerTeam: 'CAL' };

    expect(lines([first, other, third])).toEqual(['BO3 2-0 ARK (1,3)', 'BO3 0-1 CAL (2)']);
  });

  it('un groupe incomplet revient à l’équipe qui mène', () => {
    expect(lines(games('S'))).toEqual(['BO3 0-1 SAL (1)']);
  });

  it('à une manche partout, personne ne gagne', () => {
    expect(lines(games('AS'))).toEqual(['BO3 1-1 sans vainqueur (1,2)']);
  });

  it('quatre matchs à deux partout dans une journée n’ont pas de vainqueur', () => {
    expect(lines(games('ASAS', { matchday: 1 }))).toEqual(['BO5 2-2 sans vainqueur (1,2,3,4)']);
  });

  it('une journée qui a plus de manches qu’une BO3 devient une BO5', () => {
    expect(lines(games('AAA', { matchday: 1 }))).toEqual(['BO5 3-0 ARK (1,2,3)']);
  });

  it('six matchs dans une journée ne font pas échouer le calcul', () => {
    expect(lines(games('AAAAAS', { matchday: 1 }))).toEqual(['BO5 5-1 ARK (1,2,3,4,5,6)']);
  });

  it('les matchs marqués comme finale forment une seule grande finale en BO5', () => {
    const played = games('AAAAA').map((game, i) => ({ ...game, isFinal: i >= 2 }));

    expect(lines(played)).toEqual(['BO3 2-0 ARK (1,2)', 'BO5 3-0 ARK (3,4,5)']);
    expect(toSeries('league_div1', played).map(({ round }) => round)).toEqual([null, 'grandFinal']);
  });

  it('une manche de finale sans série rejoint celle qui a été saisie', () => {
    const [first, second] = games('AA', { isFinal: true }) as [SeriesGame, SeriesGame];
    const recorded = { ...second, series: aSeries({ round: 'grandFinal' }) };

    expect(lines([first, recorded])).toEqual(['BO3 2-0 ARK (1,2)']);
  });

  it('des finales entre des équipes différentes restent séparées', () => {
    const [first, second] = games('AA', { isFinal: true }) as [SeriesGame, SeriesGame];

    expect(lines([first, { ...second, teams: ['ARK', 'GIE'] }])).toEqual([
      'BO5 1-0 ARK (1)',
      'BO5 1-0 ARK (2)',
    ]);
  });

  it('en In House, chaque match est une série', () => {
    expect(lines(games('AA'), 'inhouse')).toEqual(['BO1 1-0 ARK (1)', 'BO1 1-0 ARK (2)']);
  });

  it('dans une LAN, chaque match est une série, sauf ceux de la finale', () => {
    const played = games('AAASA').map((game, i) => ({ ...game, isFinal: i >= 2 }));

    expect(lines(played, 'lan')).toEqual([
      'BO1 1-0 ARK (1)',
      'BO1 1-0 ARK (2)',
      'BO5 2-1 ARK (3,4,5)',
    ]);
  });

  it('une finale d’In House en trois manches reste une seule série', () => {
    expect(lines(games('ASA', { isFinal: true }), 'inhouse')).toEqual(['BO3 2-1 ARK (1,2,3)']);
  });

  it('sans match, il n’y a pas de série', () => {
    expect(toSeries('league_div1', [])).toEqual([]);
  });
});

describe('les manches à gagner', () => {
  it.each([
    [1, 1],
    [3, 2],
    [5, 3],
  ] as const)('une BO%i se gagne en %i', (bestOf, wins) => {
    expect(winsNeeded(bestOf)).toBe(wins);
  });
});
