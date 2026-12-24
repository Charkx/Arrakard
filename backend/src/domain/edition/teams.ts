import { countBy, mostFrequent } from '../counting.ts';
import type { PerformanceFact } from '../facts.ts';
import { compareNames } from '../identity/names.ts';
import { teamKey } from '../match/entry.ts';
import { compareRoles, type Role } from '../performance.ts';

/** Une équipe d'une édition (glossaire) et les joueurs qui y ont joué. */
export interface EditionTeam {
  readonly team: string;
  /** De TOP à SUP ; le rôle est celui que le joueur a le plus joué dans cette équipe. */
  readonly players: readonly { readonly playerId: string; readonly role: Role }[];
}

/** Les équipes d'une édition, vues dans ses matchs et non dans les rosters, par nom. */
export function editionTeams(
  performances: readonly Pick<PerformanceFact, 'playerId' | 'team' | 'role'>[],
): EditionTeam[] {
  return [...Map.groupBy(performances, (p) => teamKey(p.team)).values()]
    .map((played) => ({
      team: played[0]?.team.trim() ?? '',
      players: [...Map.groupBy(played, (p) => p.playerId)]
        .map(([playerId, own]) => ({
          playerId,
          role: mostFrequent(countBy(own.map((p) => p.role))),
        }))
        .sort((a, b) => compareRoles(a.role, b.role)),
    }))
    .sort((a, b) => compareNames(a.team, b.team));
}
