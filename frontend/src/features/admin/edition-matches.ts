import {
  ROLES,
  type CorrectedSeriesChoice,
  type MatchEntry,
  type PerformanceFact,
  type SeriesFact,
  type Side,
} from '@arrakis/backend/domain';
import { formatDuration } from '../../shared/duration.ts';
import type { ListedPlayer } from './edition-form.ts';
import { emptySide } from './match-entry.ts';

/** Un match d'une édition, publié ou en brouillon, avec sa feuille (ADR 0049). */
export interface EditionMatch {
  readonly matchId: string;
  readonly matchNumber: number;
  readonly draft: boolean;
  readonly isFinal: boolean;
  readonly durationSeconds: number;
  readonly winnerTeam: string;
  /** Celle de sa série, sinon celle que la v1 a écrite. */
  readonly matchday?: number | null;
  /** Sa série ; absente d'un ancien match, ou d'une base sans les séries (ADR 0074). */
  readonly series?: SeriesFact;
  readonly performances: readonly Omit<PerformanceFact, 'matchId'>[];
}

/** Une feuille à envoyer, avec sa série ; sans elle, le match n'en change pas (ADR 0074). */
export interface SheetInSeries<Choice = CorrectedSeriesChoice> extends MatchEntry {
  readonly series?: Choice | undefined;
}

/** Ce qu'une correction ou une suppression a changé en plus du match. */
export interface MatchChange {
  /** Le MVP de soirée n'a plus aucun match publié dans l'édition : il a perdu son titre. */
  readonly eventMvpRemoved: boolean;
}

/** Ce que montre une feuille de match à l'ouverture. */
export interface StartingSheet {
  readonly match: MatchEntry;
  /** La durée telle que l'admin la lit : « 32:10 ». */
  readonly clock: string;
  /** null tant que l'admin ne l'a pas choisi. */
  readonly winner: Side | null;
}

const teamOf = ({ performances }: EditionMatch, side: Side): string =>
  performances.find((p) => p.side === side)?.team ?? '';

/** Le nom des équipes des côtés A et B. */
export const teamsOf = (match: EditionMatch): readonly [string, string] => [
  teamOf(match, 'A'),
  teamOf(match, 'B'),
];

/** Le côté qui a gagné ; null si la v1 dit que les deux ont perdu (anomalie M3). */
function winnerOf({ performances }: EditionMatch): Side | null {
  const winners = new Set(performances.filter((p) => p.result === 'win').map((p) => p.side));
  const [winner] = winners;
  return winners.size === 1 && winner !== undefined ? winner : null;
}

/** La feuille d'un match enregistré, prête à être corrigée. */
export function sheetOf(match: EditionMatch): StartingSheet {
  const winner = winnerOf(match);
  const place = (role: PerformanceFact['role'], side: Side) => {
    const found = match.performances.find((p) => p.role === role && p.side === side);
    if (!found) return emptySide();
    const { playerId, champion, kills, deaths, assists, gold } = found;
    return { playerId, champion, kills, deaths, assists, gold };
  };
  return {
    match: {
      durationSeconds: match.durationSeconds,
      winner: winner ?? 'A',
      teams: teamsOf(match),
      isFinal: match.isFinal,
      lines: ROLES.map((role) => ({ role, sides: [place(role, 'A'), place(role, 'B')] as const })),
    },
    // Une durée inconnue (0) reste à saisir.
    clock: match.durationSeconds > 0 ? formatDuration(match.durationSeconds) : '',
    winner,
  };
}

/**
 * Les joueurs, parmi `players`, à proposer comme MVP de soirée : ceux d'un match
 * publié (ADR 0050), et le MVP actuel, qu'un admin doit pouvoir voir et retirer
 * même sans match publié (ADR 0052). Aucun tant que rien n'est publié.
 */
export function eventMvpCandidates(
  matches: readonly EditionMatch[],
  players: readonly ListedPlayer[],
  eventMvpPlayerId: string | null,
): ListedPlayer[] {
  const played = new Set(
    matches.filter((m) => !m.draft).flatMap((m) => m.performances.map((p) => p.playerId)),
  );
  if (played.size === 0) return [];
  return players.filter((p) => played.has(p.id) || p.id === eventMvpPlayerId);
}

/** Sans ce match, ou sans sa marque de finale, l'édition n'a plus de vainqueur (ADR 0013). */
export const losesWinner = (matches: readonly EditionMatch[], match: EditionMatch): boolean =>
  match.isFinal &&
  !match.draft &&
  !matches.some((m) => m.matchId !== match.matchId && m.isFinal && !m.draft);
