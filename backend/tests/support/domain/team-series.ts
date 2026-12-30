import type { SeriesFact, TeamGame } from '#domain/index.ts';

const aTeam = (tag: string, name: string) => ({ tag, name, archived: false });
export const PHA = aTeam('PHA', 'Les Phares');
export const TEAMS = [PHA, aTeam('MAR', 'Marées'), aTeam('VDS', 'Vent du Sud')];

/** Les manches des Phares contre une équipe : « VDV », deux gagnées et une perdue. */
export const games = (results: string, overrides: Partial<TeamGame> = {}): TeamGame[] => {
  const { teams = ['PHA', 'MAR'], matchNumber = 1 } = overrides;
  return Array.from(results, (result, i) => ({
    editionId: 'ligue',
    editionType: 'league_div1',
    editionDate: '2026-12-01',
    isFinal: false,
    ...overrides,
    matchNumber: matchNumber + i,
    teams,
    winnerTeam: result === 'V' ? teams[0] : teams[1],
  }));
};

export const aSeries = (overrides: Partial<SeriesFact> = {}): SeriesFact => ({
  id: 'serie',
  round: null,
  matchday: null,
  bestOf: 3,
  ...overrides,
});
