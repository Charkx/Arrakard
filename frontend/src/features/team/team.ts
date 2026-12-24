import {
  averageRating,
  compareRoles,
  teamRecord,
  type Division,
  type Role,
  type TeamRecord,
} from '@arrakis/backend/domain';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import { toRows, type ListedMatch, type MatchupRow } from '../../shared/matchup/rows.ts';
import type { ShownCard } from '../../shared/player-cards/CardTile.tsx';

/** Un joueur du roster et sa carte de la saison active, s'il a une note. */
export interface TeamMember {
  readonly playerId: string;
  readonly nickname: string;
  readonly status: 'starter' | 'sub' | 'coach';
  readonly card: (ShownCard & { readonly role: Role }) | null;
}

/** Un match publié de l'équipe (vue `team_matches_view`). */
export interface TeamMatch extends ListedMatch {
  readonly matchId: string;
  readonly mvp: string | null;
  readonly editionId: string;
  readonly editionName: string;
  /** Date ISO (AAAA-MM-JJ). */
  readonly editionDate: string;
  readonly inActiveSeason: boolean;
  /** L'équipe de la page l'a-t-elle gagné ? */
  readonly won: boolean;
}

export interface TeamPageData {
  readonly tag: string;
  readonly name: string;
  readonly color: string | null;
  readonly divisions: readonly Division[];
  readonly archived: boolean;
  /** La saison active, ou null. */
  readonly seasonName: string | null;
  readonly roster: readonly TeamMember[];
  readonly matches: readonly TeamMatch[];
  readonly teamColors: readonly TeamWithColor[];
}

/** Une édition jouée par l'équipe, et ses affiches. */
export interface TeamEdition {
  readonly editionId: string;
  readonly name: string;
  readonly rows: readonly MatchupRow<TeamMatch>[];
}

/** Les éditions où l'équipe a joué, la plus récente d'abord. */
export function teamEditions(matches: readonly TeamMatch[]): TeamEdition[] {
  return [...Map.groupBy(matches, (match) => match.editionId).values()]
    .map((played) => played.toSorted((a, b) => a.matchNumber - b.matchNumber))
    .sort((x, y) => (y[0]?.editionDate ?? '').localeCompare(x[0]?.editionDate ?? ''))
    .flatMap((played) => {
      const [first] = played;
      if (first === undefined) return [];
      return { editionId: first.editionId, name: first.editionName, rows: toRows(played) };
    });
}

/** Le bilan de l'équipe (glossaire). */
export const recordOf = (editions: readonly TeamEdition[]): TeamRecord =>
  teamRecord(
    editions.flatMap(({ rows }) =>
      rows.flatMap(({ games, isFinal }) => {
        // La dernière manche fait le vainqueur (`editionWinner`).
        const last = games.at(-1);
        return last ? { won: last.won, inActiveSeason: last.inActiveSeason, isFinal } : [];
      }),
    ),
  );

const isStarter = (member: TeamMember) => member.status === 'starter';

/** Les titulaires, de TOP à SUP ; sans note, le rôle est inconnu : à la fin, par pseudo. */
export const startersOf = (roster: readonly TeamMember[]): TeamMember[] =>
  roster.filter(isStarter).sort((a, b) => {
    if (a.card && b.card) return compareRoles(a.card.role, b.card.role) || byNickname(a, b);
    return Number(b.card !== null) - Number(a.card !== null) || byNickname(a, b);
  });

/** Les remplaçants puis les coachs, chacun par pseudo. */
export const benchOf = (roster: readonly TeamMember[]): TeamMember[] =>
  roster
    .filter((member) => !isStarter(member))
    .sort((a, b) => b.status.localeCompare(a.status) || byNickname(a, b));

export const teamAverage = (roster: readonly TeamMember[]): number | null =>
  averageRating(roster.filter(isStarter).flatMap((member) => member.card?.rating ?? []));

const byNickname = (a: TeamMember, b: TeamMember) =>
  a.nickname.localeCompare(b.nickname, 'fr', { sensitivity: 'base' });
