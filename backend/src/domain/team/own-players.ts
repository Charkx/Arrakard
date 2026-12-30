import type { MatchResult } from '../performance.ts';
import { comparePlayingOrder } from '../projection/played.ts';
import type { TeamSeasonMatch } from './former-players.ts';

/** « Ses joueurs » (glossaire) : cette performance est-elle du côté de l'équipe dans ce match ? */
export const playedForTeam = (
  game: Pick<TeamSeasonMatch, 'won'>,
  performance: { readonly result: MatchResult },
): boolean => game.won === (performance.result === 'win');

/** La première saison d'une équipe (glossaire) ; null sans match dans une saison. */
export const firstTeamSeason = (
  games: readonly Pick<TeamSeasonMatch, 'editionId' | 'editionDate' | 'matchNumber' | 'seasonId'>[],
): string | null =>
  games.toSorted(comparePlayingOrder).find(({ seasonId }) => seasonId !== null)?.seasonId ?? null;
