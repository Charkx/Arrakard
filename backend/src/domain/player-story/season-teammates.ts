import { compareRoles } from '../performance.ts';
import type { NamedPermanentTeam } from '../team/permanent.ts';
import { encounters, type Encounter, type LineupLine } from './encounters.ts';
import { permanentTeamIn, type StoryGame } from './story.ts';

/** Une équipe a cinq places : la sienne, et quatre autres. */
const SHOWN_TEAMMATES = 4;

/** Une saison d'un joueur, et les dix joueurs de chacun de ses matchs. */
export interface SeasonLineups<T> {
  readonly playerId: string;
  /** Son équipe de cette saison (`seasonTeam`). */
  readonly team: T | null;
  readonly games: readonly StoryGame[];
  readonly lines: readonly LineupLine[];
}

/** Les coéquipiers d'une saison (glossaire), de TOP à SUP. */
export function seasonTeammates<T extends NamedPermanentTeam>(
  { playerId, team, games, lines }: SeasonLineups<T>,
  teams: readonly T[],
): Encounter[] {
  const forTeam = new Set(
    games
      .filter((g) => team === null || permanentTeamIn(teams, g, g.team) === team)
      .map((g) => g.matchId),
  );
  const { teammates } = encounters(
    lines.filter(({ matchId }) => forTeam.has(matchId)),
    playerId,
  );
  return teammates.slice(0, SHOWN_TEAMMATES).sort((a, b) => compareRoles(a.role, b.role));
}
