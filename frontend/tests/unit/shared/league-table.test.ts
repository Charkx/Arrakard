import { describe, expect, it } from 'vitest';
import { leagueTable, type LeagueFacts } from '#src/shared/league-table.ts';
import { aPermanentTeam, aScheduledMatch } from '#support/site-data.ts';

const TODAY = '2026-12-15';
const TEAMS = [
  aPermanentTeam({ divisions: ['div1'] }),
  aPermanentTeam({ id: 't-2', tag: 'MAR', name: 'Marées', divisions: ['div1'] }),
  aPermanentTeam({ id: 't-3', tag: 'BRI', name: 'Brisants', divisions: ['div1'] }),
];
const ONGOING: LeagueFacts['edition'] = {
  type: 'league_div1',
  date: '2026-12-01',
  hasPublishedResults: true,
  hasPublishedFinal: false,
  closedAt: null,
  seasonClosed: false,
};
const COMPLETED = { ...ONGOING, closedAt: '2026-12-14T10:00:00.000Z' };

/** Les Phares contre les Marées : l'équipe nommée est forfait. */
const forfeit = (teamId: string) => aScheduledMatch({ ruling: { kind: 'forfeit', teamId } });
/** Un match publié : le premier nommé l'emporte. */
const won = (teamA: string, teamB: string, matchNumber = 1) => ({
  matchNumber,
  winnerTeam: teamA,
  isFinal: false,
  teamA,
  teamB,
});

const lines = (facts: Partial<LeagueFacts>) =>
  leagueTable(
    { edition: ONGOING, matches: [], teamColors: TEAMS, scheduledMatches: [], ...facts },
    TODAY,
  ).map(({ rank, team, wins, losses }) =>
    [rank, team, `${String(wins)}-${String(losses)}`].join(' '),
  );

describe('un forfait au classement de ligue (ADR 0064)', () => {
  it('donne une victoire à l’autre équipe, et une défaite à l’équipe forfait', () => {
    expect(lines({ scheduledMatches: [forfeit('t-2')] })).toEqual([
      '1 PHA 1-0',
      '2 BRI 0-0',
      '3 MAR 0-1',
    ]);
  });

  it('un match annulé, ou encore à jouer, ne compte pas', () => {
    const scheduledMatches = [
      aScheduledMatch(),
      aScheduledMatch({ ruling: { kind: 'cancelled' } }),
    ];

    expect(lines({ scheduledMatches })).toEqual(['1 BRI 0-0', '1 PHA 0-0', '1 MAR 0-0']);
  });

  it('départage deux équipes à égalité comme une victoire entre elles', () => {
    // Une victoire et une défaite chacune : seul leur forfait les départage.
    const matches = [won('PHA', 'Embruns'), won('BRI', 'MAR'), won('BRI', 'Embruns')];

    expect(lines({ matches, scheduledMatches: [forfeit('t-1')] })).toEqual([
      '1 BRI 2-0',
      '2 MAR 1-1',
      '3 PHA 1-1',
      '4 Embruns 0-2',
    ]);
  });

  it('garde ses deux équipes dans une ligue terminée, même si elles n’ont pas joué', () => {
    const matches = [won('BRI', 'Embruns')];

    expect(
      lines({ edition: COMPLETED, matches, scheduledMatches: [forfeit('t-2')] }).filter((line) =>
        /PHA|MAR/.test(line),
      ),
    ).toEqual(['1 PHA 1-0', '3 MAR 0-1']);
    expect(lines({ edition: COMPLETED, scheduledMatches: [forfeit('t-2')] })).toEqual([
      '1 PHA 1-0',
      '2 MAR 0-1',
    ]);
  });
});

describe('le classement compte des séries (ADR 0074)', () => {
  const bo3 = { id: 's-1', round: null, matchday: 4, bestOf: 3 } as const;

  it('les anciens matchs des deux mêmes équipes dans une journée n’en font qu’une', () => {
    const matches = [won('PHA', 'MAR', 1), won('MAR', 'PHA', 2), won('PHA', 'MAR', 3)].map(
      (match) => ({ ...match, matchday: 1 }),
    );

    expect(lines({ matches })).toEqual(['1 PHA 1-0', '2 BRI 0-0', '3 MAR 0-1']);
  });

  it('une équipe écrite par son nom puis par son tag joue la même série', () => {
    const matches = [won('Les Phares', 'MAR', 1), won('PHA', 'Marées', 2)].map((match) => ({
      ...match,
      matchday: 1,
    }));

    expect(lines({ matches })).toEqual(['1 PHA 1-0', '2 BRI 0-0', '3 MAR 0-1']);
  });

  it('une série saisie pas encore gagnée ne donne ni victoire ni défaite', () => {
    const matches = [{ ...won('PHA', 'MAR'), series: bo3 }];

    expect(lines({ matches })).toEqual(['1 BRI 0-0', '1 PHA 0-0', '1 MAR 0-0']);
  });

  it('la phase finale ne compte pas', () => {
    const series = { ...bo3, round: 'winnerSemifinal', matchday: null } as const;
    const matches = [won('PHA', 'MAR', 1), won('PHA', 'MAR', 2)].map((m) => ({ ...m, series }));

    expect(lines({ matches })).toEqual(['1 BRI 0-0', '1 PHA 0-0', '1 MAR 0-0']);
  });
});

describe('une équipe qui change de division (#235)', () => {
  const matches = [won('PHA', 'MAR')];
  // Les Phares, qui y ont joué, descendent ; les Brisants, qui n'y ont pas joué, en font partie.
  const teamColors = TEAMS.map((team) =>
    team.tag === 'PHA' ? { ...team, divisions: ['div2' as const] } : team,
  );

  it('ne change pas une ligue terminée', () => {
    expect(lines({ edition: COMPLETED, matches, teamColors })).toEqual(['1 PHA 1-0', '2 MAR 0-1']);
  });

  it('ne change pas une ligue d’une saison clôturée, même sans finale', () => {
    const edition = { ...ONGOING, seasonClosed: true };

    expect(lines({ edition, matches, teamColors })).toEqual(['1 PHA 1-0', '2 MAR 0-1']);
  });

  it('garde dans la ligue en cours l’équipe partie qui y a joué', () => {
    expect(lines({ matches, teamColors })).toEqual(['1 PHA 1-0', '2 BRI 0-0', '3 MAR 0-1']);
  });
});
