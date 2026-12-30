import { ROLES } from '#domain/performance.ts';
import type { LineupLine } from '#domain/player-story/encounters.ts';
import type { NamedPermanentTeam } from '#domain/team/permanent.ts';
import type { StoryGame } from '#domain/player-story/story.ts';

/** Un match du joueur : le premier d'une ligue de la saison s1, gagné avec Les Phares. */
export const aGame = (overrides: Partial<StoryGame> = {}): StoryGame => ({
  matchId: `${overrides.editionId ?? 'ligue'}-${String(overrides.matchNumber ?? 1)}`,
  matchNumber: 1,
  editionId: 'ligue',
  editionType: 'league_div1',
  editionDate: '2026-01-10',
  seasonId: 's1',
  team: 'PHA',
  champion: 'Vi',
  result: 'win',
  kills: 1,
  deaths: 1,
  assists: 1,
  durationSeconds: 1800,
  ...overrides,
});

/** `count` matchs qui se suivent dans une même édition. */
export const games = (count: number, overrides: Partial<StoryGame> = {}): StoryGame[] =>
  Array.from({ length: count }, (_, i) => aGame({ ...overrides, matchNumber: i + 1 }));

export const PHARES: NamedPermanentTeam = { tag: 'PHA', name: 'Les Phares', archived: false };
export const MAREES: NamedPermanentTeam = { tag: 'MAR', name: 'Marées', archived: false };

/**
 * Les joueurs d'un match, un par rôle à partir de TOP : ceux du côté A, puis ceux du côté B. Le côté A
 * l'a gagné, sauf si `winner` dit le contraire.
 */
export const aLineup = (
  matchId: string,
  a: readonly string[],
  b: readonly string[],
  winner: 'A' | 'B' = 'A',
): LineupLine[] =>
  [a, b].flatMap((players, i) => {
    const side = i === 0 ? 'A' : 'B';
    return players.flatMap((playerId, line) => {
      const role = ROLES[line];
      return role === undefined
        ? []
        : [{ matchId, side, playerId, role, result: side === winner ? 'win' : 'loss' }];
    });
  });
