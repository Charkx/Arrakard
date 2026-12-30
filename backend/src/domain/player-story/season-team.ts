import { countBy, mostFrequent } from '../counting.ts';
import type { NamedPermanentTeam } from '../team/permanent.ts';
import { inPlayingOrder, permanentTeamIn, type StoryGame } from './story.ts';

/** Une saison d'un joueur, et les matchs qu'il y a joués. */
export interface PlayedSeason {
  readonly isActive: boolean;
  readonly games: readonly StoryGame[];
}

/**
 * L'équipe d'une saison (glossaire) ; null sans équipe. Les matchs la disent pour une saison
 * passée : les passages repris de la v1 ont des dates estimées (ADR 0081).
 */
export function seasonTeam<T extends NamedPermanentTeam>(
  { isActive, games }: PlayedSeason,
  currentTeam: T | null,
  teams: readonly T[],
): T | null {
  if (isActive) return currentTeam;
  // La plus récente d'abord : à égalité, `mostFrequent` garde la première rencontrée.
  const played = inPlayingOrder(games)
    .toReversed()
    .flatMap((game) => permanentTeamIn(teams, game, game.team) ?? []);
  return played.length === 0 ? null : mostFrequent(countBy(played));
}
