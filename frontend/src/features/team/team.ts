import {
  averageRating,
  compareLatestEditionFirst,
  comparePlayingOrder,
  compareRoles,
  firstTeamSeason,
  formerPlayers,
  highlights,
  mostPlayedChampions,
  playedForTeam,
  teamKey,
  teamSeries,
  teamSeriesRecord,
  teamTitles,
  type Division,
  type EditionType,
  type Role,
  type RosterStatus,
  type TeamSeriesRecord,
  type Tier,
} from '@arrakis/backend/domain';
import type { ShownHighlight } from '../../shared/highlights/Highlights.tsx';
import type { LeagueFacts } from '../../shared/league-table.ts';
import { permanentTeam, type TeamWithColor } from '../../shared/identity/team-colors.ts';
import type { ScoredMatch } from '../../shared/final-score.ts';
import type { TenPlayers } from '../../shared/matchup/GameSides.tsx';
import { seriesRows, type SeriesRow } from '../../shared/matchup/series-rows.ts';
import type { ShownCard } from '../../shared/player-cards/CardTile.tsx';

/** Un joueur du roster et sa carte de la saison active, s'il a une note. */
export interface TeamMember {
  readonly playerId: string;
  readonly nickname: string;
  readonly status: RosterStatus;
  readonly card: (ShownCard & { readonly role: Role }) | null;
}

/** Ce qu'un des dix joueurs a fait dans un match. */
type TeamPerformance = ShownHighlight['game']['performances'][number];

/** Un match publié de l'équipe (vue `team_matches_view`), et ses dix joueurs. */
export interface TeamMatch extends ScoredMatch, TenPlayers {
  readonly matchId: string;
  readonly mvp: string | null;
  readonly editionId: string;
  readonly editionName: string;
  /** Date ISO (AAAA-MM-JJ). */
  readonly editionDate: string;
  readonly editionType: EditionType;
  /** Sa saison et son nom ; null hors saison. */
  readonly seasonId: string | null;
  readonly seasonName: string | null;
  readonly durationSeconds: number;
  /** L'équipe de la page l'a-t-elle gagné ? */
  readonly won: boolean;
  readonly performances: readonly TeamPerformance[];
}

/** La ligue en cours de la division de l'équipe, de quoi la classer, et ce qu'il y reste à jouer. */
export interface TeamLeague extends LeagueFacts {
  readonly edition: LeagueFacts['edition'] & {
    readonly editionId: string;
    readonly name: string;
    readonly streamed: boolean;
  };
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
  /** Le palier de chaque joueur noté de la saison active ; vide si les notes ne se lisent pas. */
  readonly tiers: ReadonlyMap<string, Tier>;
  /** Les joueurs sans fiche : archivés ou fusionnés. Null si leur lecture échoue. */
  readonly hiddenPlayerIds: ReadonlySet<string> | null;
  readonly matches: readonly TeamMatch[];
  readonly teamColors: readonly TeamWithColor[];
  /** Null sans ligue en cours dans sa division, ou si sa lecture échoue. */
  readonly league: TeamLeague | null;
}

/** Une série de l'équipe, qui y vient la première, et son édition. */
export interface TeamHistorySeries extends Pick<
  TeamMatch,
  'editionId' | 'editionName' | 'editionDate' | 'editionType' | 'seasonId' | 'seasonName'
> {
  readonly row: SeriesRow<TeamMatch>;
}

/**
 * Un match vu par l'équipe de la page : elle est à gauche, et chaque équipe permanente
 * porte son nom, que le match l'ait écrite par son tag ou par son nom. Ses joueurs la suivent.
 */
function seenBy({ name, teamColors }: TeamPageData, match: TeamMatch): TeamMatch {
  const isWinner = (side: string) => teamKey(side) === teamKey(match.winnerTeam);
  const isSideA = isWinner(match.teamA) === match.won;
  const opponent = isSideA ? match.teamB : match.teamA;
  const opponentName = permanentTeam(teamColors, opponent)?.name ?? opponent;
  return {
    ...match,
    teamA: name,
    teamB: opponentName,
    winnerTeam: match.won ? name : opponentName,
    lines: isSideA ? match.lines : match.lines.map(({ role, a, b }) => ({ role, a: b, b: a })),
  };
}

/** Toutes ses séries (ADR 0074), de la plus récente à la première. */
export function teamHistory(team: TeamPageData): TeamHistorySeries[] {
  const matches = team.matches.map((match) => seenBy(team, match));
  return [...Map.groupBy(matches, ({ editionId }) => editionId).values()]
    .flatMap((played) => {
      const [edition] = played;
      if (edition === undefined) return [];
      const { editionId, editionName, editionDate, editionType, seasonId, seasonName } = edition;
      return seriesRows(editionType, played, [team, ...team.teamColors])
        .toReversed()
        .map((row) => ({
          ...{ editionId, editionName, editionDate, editionType, seasonId, seasonName },
          row,
        }));
    })
    .sort(compareLatestEditionFirst);
}

/** Un ancien joueur (glossaire), prêt à afficher. */
export interface ShownFormerPlayer {
  readonly playerId: string;
  readonly nickname: string;
  readonly role: Role;
  readonly games: number;
  /** Le nom de ses saisons, de la première à la dernière. */
  readonly seasons: readonly string[];
}

/** Ce que l'équipe a vécu, toutes saisons confondues. */
export interface TeamPast {
  readonly record: TeamSeriesRecord;
  /** Les éditions gagnées, de la plus récente à la première. */
  readonly titles: readonly string[];
  /** Le nom de sa première saison (glossaire) ; null sans match dans une saison. */
  readonly firstSeason: string | null;
  /** Le champion que ses joueurs ont le plus joué pour elle ; null sans match. */
  readonly champion: string | null;
  readonly highlights: readonly ShownHighlight[];
  readonly formerPlayers: readonly ShownFormerPlayer[];
}

/** Ce que l'équipe a vécu, d'après ses matchs publiés. Les règles sont celles du domaine. */
export function teamPast(team: TeamPageData): TeamPast {
  const { matches, roster } = team;
  const own = matches.map((match) => ({
    ...match,
    performances: match.performances.filter((performance) => playedForTeam(match, performance)),
  }));
  const performances = own.flatMap((match) =>
    match.performances.map((performance) => ({ ...performance, matchId: match.matchId })),
  );
  const series = teamSeries(
    team,
    matches.map((match) => ({ ...match, teams: [match.teamA, match.teamB] as const })),
    // Elle d'abord : elle se reconnaît même si la lecture des équipes a échoué.
    [team, ...team.teamColors],
  );
  const editionNames = new Map(matches.map((match) => [match.editionId, match.editionName]));
  const seasonNames = new Map(matches.map((match) => [match.seasonId, match.seasonName]));
  const nicknames = new Map(performances.map((p) => [p.playerId, p.nickname]));
  return {
    record: teamSeriesRecord(series),
    titles: teamTitles(series).map((editionId) => editionNames.get(editionId) ?? ''),
    firstSeason: seasonNames.get(firstTeamSeason(matches)) ?? null,
    champion: mostPlayedChampions(performances)[0]?.champion ?? null,
    highlights: highlights<TeamPerformance, TeamMatch>(own, comparePlayingOrder),
    formerPlayers: formerPlayers({
      games: matches,
      performances,
      rosterIds: roster.map(({ playerId }) => playerId),
    }).map(({ seasonIds, ...player }) => ({
      ...player,
      nickname: nicknames.get(player.playerId) ?? '',
      seasons: seasonIds.toReversed().flatMap((id) => seasonNames.get(id) ?? []),
    })),
  };
}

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
