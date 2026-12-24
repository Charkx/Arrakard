import { describe, expect, it } from 'vitest';
import { leagueStandings, type LeagueMatch } from '#domain/standings/league-standings.ts';

/** Un match de la phase régulière : le premier nommé l'emporte. */
const won = (winner: string, loser: string, overrides: Partial<LeagueMatch> = {}): LeagueMatch => ({
  teams: [winner, loser],
  winnerTeam: winner,
  isFinal: false,
  ...overrides,
});

const lines = (teams: readonly string[], matches: readonly LeagueMatch[]) =>
  leagueStandings(teams, matches).map(
    ({ rank, team, wins, losses }) => `${String(rank)} ${team} ${String(wins)}-${String(losses)}`,
  );

describe('leagueStandings', () => {
  it('classe les équipes par victoires', () => {
    expect(lines([], [won('GIE', 'SAL'), won('GIE', 'ARK'), won('ARK', 'SAL')])).toEqual([
      '1 GIE 2-0',
      '2 ARK 1-1',
      '3 SAL 0-2',
    ]);
  });

  it('met à zéro une équipe engagée qui n’a pas joué, et toutes sans aucun match', () => {
    expect(lines(['ARK', 'SAL', 'GIE'], [won('GIE', 'SAL')])).toEqual([
      '1 GIE 1-0',
      '2 ARK 0-0',
      '3 SAL 0-1',
    ]);
    expect(lines(['SAL', 'ARK'], [])).toEqual(['1 ARK 0-0', '1 SAL 0-0']);
  });

  it('à victoires égales, place devant celle qui a le moins perdu', () => {
    expect(lines([], [won('ARK', 'CAL'), won('GIE', 'ARK'), won('SAL', 'CAL')])).toEqual([
      '1 GIE 1-0',
      '1 SAL 1-0',
      '3 ARK 1-1',
      '4 CAL 0-2',
    ]);
  });

  it('à bilan égal, départage par les matchs entre les équipes à égalité', () => {
    const matches = [won('SAL', 'ARK'), won('ARK', 'CAL'), won('GIE', 'SAL'), won('GIE', 'CAL')];

    expect(lines([], matches)).toEqual(['1 GIE 2-0', '2 SAL 1-1', '3 ARK 1-1', '4 CAL 0-2']);
  });

  it('donne le même rang à trois équipes qui se sont battues en rond', () => {
    expect(lines([], [won('ARK', 'SAL'), won('SAL', 'GIE'), won('GIE', 'ARK')])).toEqual([
      '1 ARK 1-1',
      '1 GIE 1-1',
      '1 SAL 1-1',
    ]);
  });

  it('laisse la finale de côté : elle donne le vainqueur, pas le classement', () => {
    const final = won('SAL', 'ARK', { isFinal: true });

    expect(lines([], [won('ARK', 'SAL'), final, final])).toEqual(['1 ARK 1-0', '2 SAL 0-1']);
  });

  it('reconnaît une équipe malgré la casse et les espaces', () => {
    const typed = won('ark ', 'SAL', { winnerTeam: 'Ark' });

    expect(lines(['ARK'], [typed])).toEqual(['1 ARK 1-0', '2 SAL 0-1']);
  });
});
