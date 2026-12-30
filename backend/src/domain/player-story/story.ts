import { teamsAreRosters } from '../edition/status.ts';
import type { EditionType } from '../facts.ts';
import { compareStrings } from '../projection/played.ts';
import type { ResultLine } from '../stats/stats.ts';
import { permanentTeam, type NamedPermanentTeam } from '../team/permanent.ts';

/** Une édition, telle que l'histoire d'un joueur la lit (ADR 0081). */
export interface StoryEdition {
  readonly editionId: string;
  readonly editionType: EditionType;
  /** Date ISO (AAAA-MM-JJ). */
  readonly editionDate: string;
  /** Null hors saison. */
  readonly seasonId: string | null;
}

/** Un match publié du joueur, et ce qu'il y a fait. */
export interface StoryGame extends StoryEdition, ResultLine {
  readonly matchId: string;
  readonly matchNumber: number;
  /** Son équipe, sous son texte actuel (`currentTeamText`). */
  readonly team: string;
  readonly champion: string;
  /** 0 si elle n'est pas connue. */
  readonly durationSeconds: number;
}

/** Dans l'ordre où elles ont été jouées : un match n'a pas de date, son édition si. */
export const inPlayingOrder = <G extends StoryGame>(games: readonly G[]): G[] =>
  games.toSorted(
    (a, b) =>
      compareStrings(a.editionDate, b.editionDate) ||
      compareStrings(a.editionId, b.editionId) ||
      a.matchNumber - b.matchNumber,
  );

/**
 * L'équipe permanente que ce texte désigne dans cette édition ; undefined pour une équipe d'un soir,
 * même si elle en porte le nom (ADR 0068).
 */
export const permanentTeamIn = <T extends NamedPermanentTeam>(
  teams: readonly T[],
  { editionType }: Pick<StoryEdition, 'editionType'>,
  team: string,
): T | undefined => (teamsAreRosters(editionType) ? permanentTeam(teams, team) : undefined);
