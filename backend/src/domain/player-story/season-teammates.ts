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

/** Les coéquipiers d'une saison (glossaire), et les matchs d'où ils viennent. */
export interface SeasonTeammates {
  /**
   * `team` : les matchs joués pour son équipe. `anyTeam` : tous ceux de la saison, faute d'équipe ou
   * de match pour elle ; ce ne sont alors pas les coéquipiers de cette équipe.
   */
  readonly playedFor: 'team' | 'anyTeam';
  /** De TOP à SUP. */
  readonly teammates: readonly Encounter[];
}

/** Les coéquipiers d'une saison. Leur règle est dans l'ADR 0081. */
export function seasonTeammates<T extends NamedPermanentTeam>(
  { playerId, team, games, lines }: SeasonLineups<T>,
  teams: readonly T[],
): SeasonTeammates {
  const forTeam = new Set(
    games
      .filter((g) => team !== null && permanentTeamIn(teams, g, g.team)?.tag === team.tag)
      .map((g) => g.matchId),
  );
  const hasPlayedForTeam = forTeam.size > 0;
  const { teammates } = encounters(
    hasPlayedForTeam ? lines.filter(({ matchId }) => forTeam.has(matchId)) : lines,
    playerId,
  );
  return {
    playedFor: hasPlayedForTeam ? 'team' : 'anyTeam',
    teammates: teammates.slice(0, SHOWN_TEAMMATES).sort((a, b) => compareRoles(a.role, b.role)),
  };
}
