import {
  compareNames,
  editionStatus,
  leagueDivision,
  leagueStandings,
  type EditionStatusFacts,
  type LeagueStandingRow,
} from '@arrakis/backend/domain';
import type { ScoredMatch } from './final-score.ts';
import { permanentTeam, type TeamWithColor } from './identity/team-colors.ts';

/** De quoi classer une ligue : l'édition, ses matchs publiés et les équipes de l'organisation. */
export interface LeagueFacts {
  readonly edition: EditionStatusFacts;
  readonly matches: readonly ScoredMatch[];
  readonly teamColors: readonly TeamWithColor[];
}

/** Une ligne du classement de ligue, et l'équipe permanente qu'elle nomme si on la connaît. */
export interface LeagueTableRow extends LeagueStandingRow {
  readonly permanent: TeamWithColor | undefined;
}

/** Le nom affiché : à égalité, les équipes se suivent par lui. */
const nameOf = ({ permanent, team }: LeagueTableRow): string => permanent?.name ?? team;

/**
 * Le classement de ligue d'une édition, au jour `today` ; vide si ce n'est pas une ligue.
 * Tant qu'elle n'est pas terminée, les équipes actuelles de sa division y sont toutes, à zéro
 * sans match. Terminée, elle ne montre que celles qui ont joué, s'il y en a : la division a pu
 * changer.
 */
export function leagueTable(
  { edition, matches, teamColors }: LeagueFacts,
  today: string,
): readonly LeagueTableRow[] {
  const division = leagueDivision(edition.type);
  if (division === null) return [];
  const isOver = editionStatus(edition, today) === 'completed' && matches.length > 0;
  const engaged = isOver
    ? []
    : teamColors.filter((team) => !team.archived && team.divisions.includes(division));
  // Le tag est unique : une équipe écrite par son nom et par son tag n'a qu'une ligne.
  const tagOf = (team: string) => permanentTeam(teamColors, team)?.tag ?? team;
  return leagueStandings(
    engaged.map(({ tag }) => tag),
    matches.map(({ teamA, teamB, winnerTeam, isFinal }) => ({
      teams: [tagOf(teamA), tagOf(teamB)],
      winnerTeam: tagOf(winnerTeam),
      isFinal,
    })),
  )
    .map((row) => ({ ...row, permanent: permanentTeam(teamColors, row.team) }))
    .sort((a, b) => a.rank - b.rank || compareNames(nameOf(a), nameOf(b)));
}

/**
 * Le leader d'une ligue (glossaire) : la seule équipe au premier rang, si elle a gagné un match.
 * Null à égalité, ou tant que personne n'a gagné.
 */
export function leaderOf(table: readonly LeagueTableRow[]): LeagueTableRow | null {
  const [first, ...tied] = table.filter(({ rank }) => rank === 1);
  return first !== undefined && first.wins > 0 && tied.length === 0 ? first : null;
}
