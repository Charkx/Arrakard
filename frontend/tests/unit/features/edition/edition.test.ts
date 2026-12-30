import type { Round } from '@arrakis/backend/domain';
import { describe, expect, it } from 'vitest';
import {
  bannerChampion,
  editionNightRecords,
  editionTotals,
  finalBracket,
  latestFirst,
  replaySite,
  toMatches,
  type HistoryLine,
  type MatchPlayerRow,
} from '#src/features/edition/edition.ts';
import type { LeagueTableRow } from '#src/shared/league-table.ts';
import { seriesRows } from '#src/shared/matchup/series-rows.ts';
import { aHeader, aScheduledMatch } from '#support/site-data.ts';

function aRow(overrides: Partial<MatchPlayerRow> = {}): MatchPlayerRow {
  return {
    matchId: 'm1',
    matchNumber: 1,
    matchday: null,
    isFinal: false,
    durationSeconds: 1865,
    winnerTeam: 'PHA',
    mvp: null,
    line: 0,
    side: 'A',
    playerId: 'p1',
    nickname: 'Lanterne',
    team: 'PHA',
    role: 'TOP',
    champion: 'Ornn',
    result: 'win',
    kills: 2,
    deaths: 1,
    assists: 8,
    ...overrides,
  };
}

describe('toMatches', () => {
  it('rassemble les joueurs d’un match face à face, ligne de rôle par ligne de rôle', () => {
    const rows = [
      aRow({ line: 1, side: 'B', role: 'JGL', nickname: 'Corvus', team: 'MAR', playerId: 'p4' }),
      aRow({
        line: 0,
        side: 'B',
        role: 'TOP',
        nickname: 'Gouvernail',
        team: 'MAR',
        playerId: 'p3',
      }),
      aRow({ line: 1, side: 'A', role: 'JGL', nickname: 'Boussole', playerId: 'p2' }),
      aRow({ line: 0, side: 'A', role: 'TOP', nickname: 'Lanterne', playerId: 'p1' }),
    ];

    const [match] = toMatches(rows);

    expect(match).toMatchObject({ teamA: 'PHA', teamB: 'MAR', winnerTeam: 'PHA' });
    expect(match?.lines.map((l) => [l.role, l.a?.nickname, l.b?.nickname])).toEqual([
      ['TOP', 'Lanterne', 'Gouvernail'],
      ['JGL', 'Boussole', 'Corvus'],
    ]);
  });

  it('laisse vide le côté d’une ligne de rôle où personne n’a été saisi', () => {
    const rows = [aRow({ line: 0, side: 'A', role: 'TOP', nickname: 'Lanterne' })];

    const [match] = toMatches(rows);

    expect(match?.lines.map((l) => [l.role, l.a?.nickname, l.b])).toEqual([
      ['TOP', 'Lanterne', null],
    ]);
  });

  it('range les matchs par numéro', () => {
    const rows = [
      aRow({ matchId: 'm3', matchNumber: 3 }),
      aRow({ matchId: 'm1', matchNumber: 1 }),
      aRow({ matchId: 'm2', matchNumber: 2 }),
    ];

    expect(toMatches(rows).map((m) => m.matchNumber)).toEqual([1, 2, 3]);
  });
});

/** Une manche de PHA contre MAR, réduite à un joueur par côté. */
const aGame = (matchNumber: number, overrides: Partial<MatchPlayerRow> = {}) =>
  (['A', 'B'] as const).map((side) =>
    aRow({
      matchId: `m${String(matchNumber)}`,
      matchNumber,
      side,
      playerId: `p-${side}`,
      team: side === 'A' ? 'PHA' : 'MAR',
      ...overrides,
    }),
  );

const aSeries = (matchNumber: number, id: string, round: Round) =>
  aGame(matchNumber, { series: { id, round, matchday: null, bestOf: 5 } });

describe('latestFirst', () => {
  const games = (lines: readonly HistoryLine[]) =>
    lines.map((line) =>
      line.kind === 'series'
        ? line.row.games.map((game) => game.matchNumber)
        : line.match.scheduledMatchId,
    );

  it('range la phase finale, puis les journées de la dernière à la première', () => {
    const matches = toMatches([
      ...aGame(1, { matchday: 1 }),
      ...aGame(2, { matchday: 2 }),
      ...aSeries(3, 's-1', 'winnerFinal'),
      ...aSeries(4, 's-2', 'grandFinal'),
      ...aSeries(5, 's-2', 'grandFinal'),
    ]);

    expect(games(latestFirst(seriesRows('league_div1', matches, []), []))).toEqual([
      [4, 5],
      [3],
      [2],
      [1],
    ]);
  });

  it('met un match annulé ou perdu par forfait dans sa journée, même sans match joué', () => {
    const matches = toMatches([...aGame(1, { matchday: 1 }), ...aGame(2, { matchday: 3 })]);
    const ruled = [1, 2].map((matchday) =>
      aScheduledMatch({
        scheduledMatchId: `annulé-${String(matchday)}`,
        matchday,
        ruling: { kind: 'cancelled' },
      }),
    );

    expect(games(latestFirst(seriesRows('league_div1', matches, []), ruled))).toEqual([
      [2],
      'annulé-2',
      [1],
      'annulé-1',
    ]);
  });
});

describe('finalBracket', () => {
  const seed = (team: string, rank: number): LeagueTableRow => ({
    rank,
    team,
    wins: 2,
    losses: 1,
    gameDifference: 1,
    permanent: undefined,
  });
  const league = [seed('MAR', 1), seed('PHA', 2), seed('VNT', 3)];
  const bracketOf = (rows: readonly MatchPlayerRow[], table = league) =>
    finalBracket(seriesRows('league_div1', toMatches(rows), []), table)?.map((cells) =>
      cells.map((cell) =>
        cell.kind === 'series' ? cell.row.round : cell.seeds.map(({ team }) => team),
      ),
    );

  it('range les tours en trois colonnes, le winner au-dessus du loser', () => {
    expect(
      bracketOf([
        ...aSeries(1, 's-1', 'loserRound'),
        ...aSeries(2, 's-2', 'winnerSemifinal'),
        ...aSeries(3, 's-3', 'loserFinal'),
        ...aSeries(4, 's-4', 'winnerFinal'),
        ...aSeries(5, 's-5', 'grandFinal'),
      ]),
    ).toEqual([['winnerSemifinal', 'loserRound'], ['winnerFinal', 'loserFinal'], ['grandFinal']]);
  });

  it('montre qui est entré d’office en finale winner, par son rang de ligue', () => {
    const rows = [...aSeries(1, 's-1', 'winnerFinal'), ...aSeries(2, 's-2', 'grandFinal')];

    expect(bracketOf(rows)).toEqual([[['MAR', 'PHA']], ['winnerFinal'], ['grandFinal']]);
    // Un tournoi n'a pas de classement de ligue.
    expect(bracketOf(rows, [])).toEqual([['winnerFinal'], ['grandFinal']]);
  });

  it('n’existe pas pour une seule finale, ni sans phase finale', () => {
    expect(bracketOf(aSeries(1, 's-1', 'grandFinal'))).toBeUndefined();
    expect(bracketOf(aGame(1))).toBeUndefined();
  });
});

describe('editionTotals', () => {
  it('compte chaque joueur une fois, et arrondit la durée moyenne à la minute', () => {
    const matches = toMatches([
      ...aGame(1, { kills: 4, durationSeconds: 1800 }),
      ...aGame(2, { kills: 5, durationSeconds: 2000 }),
    ]);

    expect(editionTotals(matches)).toEqual({ players: 2, games: 2, kills: 18, minutes: 32 });
    expect(editionTotals([])).toEqual({ players: 0, games: 0, kills: 0, minutes: 0 });
  });
});

describe('editionNightRecords', () => {
  it('compte les kills de chaque équipe, quel que soit son côté', () => {
    const [match] = toMatches([
      aRow({ side: 'A', team: 'PHA', kills: 9 }),
      aRow({ side: 'B', team: 'MAR', kills: 4 }),
    ]);

    expect(editionNightRecords(match ? [match] : [])).toEqual([
      { rank: 1, team: 'PHA', wins: 1, losses: 0, killDifference: 5 },
      { rank: 2, team: 'MAR', wins: 0, losses: 1, killDifference: -5 },
    ]);
  });
});

describe('bannerChampion', () => {
  const matches = toMatches([
    aRow({ matchId: 'm1', matchNumber: 1, champion: 'Ornn' }),
    aRow({ matchId: 'm2', matchNumber: 2, champion: 'Gnar' }),
    aRow({ matchId: 'm3', matchNumber: 3, champion: 'Gnar' }),
    aRow({
      matchId: 'm3',
      matchNumber: 3,
      side: 'B',
      nickname: 'Vigie',
      champion: 'Ahri',
      kills: 20,
    }),
  ]);

  it('est le champion que le MVP a le plus joué', () => {
    expect(bannerChampion({ edition: aHeader({ eventMvp: 'Lanterne' }), matches })).toBe('Gnar');
  });

  it('sans MVP, est celui de la plus belle partie ; sans match, il n’y en a pas', () => {
    expect(bannerChampion({ edition: aHeader(), matches })).toBe('Ahri');
    expect(bannerChampion({ edition: aHeader(), matches: [] })).toBeNull();
  });
});

describe('replaySite', () => {
  it.each([
    ['https://www.twitch.tv/videos/123456', 'Twitch'],
    ['https://www.youtube.com/watch?v=abc', 'YouTube'],
    ['https://youtube.com/playlist?list=abc', 'YouTube'],
    ['https://youtu.be/abc', 'YouTube'],
    ['https://www.twitch.tv/une-chaine', null],
    ['https://www.youtube.com/@une-chaine', null],
    ['https://twitch.tv.example/videos/123456', null],
    ['https://lan.example/videos/1', null],
  ])('reconnaît une rediffusion, pas une chaîne : %s', (url, site) => {
    expect(replaySite(new URL(url))).toBe(site);
  });
});
