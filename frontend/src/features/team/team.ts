import {
  averageRating,
  compareRoles,
  teamKey,
  teamRecord,
  type Division,
  type Role,
  type RosterStatus,
  type TeamRecord,
} from '@arrakis/backend/domain';
import type { LeagueFacts } from '../../shared/league-table.ts';
import type { ScheduledMatch } from '../../shared/scheduled-matches.ts';
import { permanentTeam, type TeamWithColor } from '../../shared/identity/team-colors.ts';
import { toRows, type ListedMatch, type MatchupRow } from '../../shared/matchup/rows.ts';
import type { ShownCard } from '../../shared/player-cards/CardTile.tsx';

/** Un joueur du roster et sa carte de la saison active, s'il a une note. */
export interface TeamMember {
  readonly playerId: string;
  readonly nickname: string;
  readonly status: RosterStatus;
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

/** La ligue en cours de la division de l'équipe, de quoi la classer, et ce qu'il y reste à jouer. */
export interface TeamLeague extends LeagueFacts {
  readonly edition: LeagueFacts['edition'] & {
    readonly editionId: string;
    readonly name: string;
    readonly streamed: boolean;
  };
  /** Les matchs à venir de toutes ses équipes ; vide si leur lecture échoue. */
  readonly scheduledMatches: readonly ScheduledMatch[];
}

export interface TeamPageData {
  readonly teamId: string;
  readonly tag: string;
  readonly name: string;
  readonly color: string | null;
  readonly divisions: readonly Division[];
  readonly archived: boolean;
  /** La saison active, ou null. */
  readonly seasonName: string | null;
  readonly roster: readonly TeamMember[];
  /** La lecture des notes a échoué : on ne sait pas qui en a une. */
  readonly cardsUnread: boolean;
  readonly matches: readonly TeamMatch[];
  readonly teamColors: readonly TeamWithColor[];
  /** Null sans ligue en cours dans sa division, ou si sa lecture échoue. */
  readonly league: TeamLeague | null;
}

/** Une édition jouée par l'équipe, et ses affiches. */
export interface TeamEdition {
  readonly editionId: string;
  readonly name: string;
  readonly rows: readonly MatchupRow<TeamMatch>[];
}

/**
 * Un match vu par l'équipe de la page : elle est à gauche, et chaque équipe permanente
 * porte son nom, que le match l'ait écrite par son tag ou par son nom. Sans cela, une
 * finale où elle est écrite de deux façons ne se regrouperait pas.
 */
function seenBy({ name, teamColors }: TeamPageData, match: TeamMatch): TeamMatch {
  const isWinner = (side: string) => teamKey(side) === teamKey(match.winnerTeam);
  const opponent = isWinner(match.teamA) === match.won ? match.teamB : match.teamA;
  const opponentName = permanentTeam(teamColors, opponent)?.name ?? opponent;
  return {
    ...match,
    teamA: name,
    teamB: opponentName,
    winnerTeam: match.won ? name : opponentName,
  };
}

/** Les éditions où l'équipe a joué, la plus récente d'abord. */
export function teamEditions(team: TeamPageData): TeamEdition[] {
  const matches = team.matches.map((match) => seenBy(team, match));
  return [...Map.groupBy(matches, (match) => match.editionId).values()]
    .map((played) => played.toSorted((a, b) => a.matchNumber - b.matchNumber))
    .flatMap((played) => {
      const [first] = played;
      return first === undefined ? [] : { first, rows: toRows(played) };
    })
    .sort(
      ({ first: a }, { first: b }) =>
        b.editionDate.localeCompare(a.editionDate) || a.editionId.localeCompare(b.editionId),
    )
    .map(({ first, rows }) => ({ editionId: first.editionId, name: first.editionName, rows }));
}

/** Le bilan de l'équipe (glossaire). */
export const recordOf = (editions: readonly TeamEdition[]): TeamRecord =>
  teamRecord(
    editions.flatMap(({ rows }) => {
      // Une édition n'a qu'un vainqueur : la dernière affiche de finale le désigne.
      const decider = rows.findLast((row) => row.isFinal);
      return rows.map((row) => ({
        won: row.score.winner === 0,
        isFinal: row === decider,
        inActiveSeason: row.games.every((game) => game.inActiveSeason),
      }));
    }),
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
    .sort(
      (a, b) => Number(a.status === 'coach') - Number(b.status === 'coach') || byNickname(a, b),
    );

export const teamAverage = (roster: readonly TeamMember[]): number | null =>
  averageRating(roster.filter(isStarter).flatMap((member) => member.card?.rating ?? []));

const byNickname = (a: TeamMember, b: TeamMember) =>
  a.nickname.localeCompare(b.nickname, 'fr', { sensitivity: 'base' });
