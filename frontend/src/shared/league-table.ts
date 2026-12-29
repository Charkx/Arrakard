import {
  compareNames,
  editionStatus,
  leagueDivision,
  leagueStandings,
  toSeries,
  type EditionStatusFacts,
  type LeagueResult,
  type LeagueStandingRow,
} from '@arrakis/backend/domain';
import type { ScoredMatch } from './final-score.ts';
import { permanentTeam, type TeamWithColor } from './identity/team-colors.ts';
import { forfeitOf, type ScheduledMatch } from './scheduled-matches.ts';

/**
 * De quoi classer une ligue : l'édition, ses matchs publiés, les équipes de l'organisation, et
 * ses matchs à venir, dont les forfaits comptent (ADR 0064).
 */
export interface LeagueFacts {
  readonly edition: EditionStatusFacts;
  readonly matches: readonly ScoredMatch[];
  readonly teamColors: readonly TeamWithColor[];
  /** Vide si leur lecture échoue. */
  readonly scheduledMatches: readonly ScheduledMatch[];
}

/** Une ligne du classement de ligue, et l'équipe permanente qu'elle nomme si on la connaît. */
export interface LeagueTableRow extends LeagueStandingRow {
  readonly permanent: TeamWithColor | undefined;
}

/** Le nom affiché : à égalité, les équipes se suivent par lui. */
const nameOf = ({ permanent, team }: LeagueTableRow): string => permanent?.name ?? team;

/**
 * Le classement de ligue d'une édition, en séries, au jour `today` ; vide si ce n'est pas une ligue.
 * Tant qu'elle n'est pas terminée, les équipes actuelles de sa division y sont toutes, à zéro
 * sans match. Terminée, elle ne montre que celles qui ont joué ou qui
 * ont un forfait, s'il y en a : la division a pu changer.
 */
export function leagueTable(
  { edition, matches, teamColors, scheduledMatches }: LeagueFacts,
  today: string,
): readonly LeagueTableRow[] {
  const division = leagueDivision(edition.type);
  if (division === null) return [];
  // Le tag est unique : une équipe écrite par son nom et par son tag n'a qu'une ligne.
  const tagOf = (team: string) => permanentTeam(teamColors, team)?.tag ?? team;
  const results = [
    ...toSeries(
      edition.type,
      matches.map(({ teamA, teamB, winnerTeam, ...match }) => ({
        ...match,
        teams: [tagOf(teamA), tagOf(teamB)] as const,
        winnerTeam: tagOf(winnerTeam),
      })),
    ),
    ...scheduledMatches.flatMap((match): LeagueResult[] => {
      const forfeit = forfeitOf(match);
      if (forfeit === null) return [];
      // Un forfait vaut une série.
      return [{ teams: [forfeit.winner.tag, forfeit.loser.tag], winner: 0, round: null }];
    }),
  ];
  const isOver = editionStatus(edition, today) === 'completed' && results.length > 0;
  const engaged = isOver
    ? []
    : teamColors.filter((team) => !team.archived && team.divisions.includes(division));
  return leagueStandings(
    engaged.map(({ tag }) => tag),
    results,
  )
    .map((row) => ({ ...row, permanent: permanentTeam(teamColors, row.team) }))
    .sort((a, b) => a.rank - b.rank || compareNames(nameOf(a), nameOf(b)));
}

/**
 * Le leader d'une ligue (glossaire) : la seule équipe au premier rang, si elle a gagné une série.
 * Null à égalité, ou tant que personne n'a gagné.
 */
export function leaderOf(table: readonly LeagueTableRow[]): LeagueTableRow | null {
  const [first, ...tied] = table.filter(({ rank }) => rank === 1);
  return first !== undefined && first.wins > 0 && tied.length === 0 ? first : null;
}
