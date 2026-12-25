import { compareNames } from '../identity/names.ts';
import type { LeaderboardPlayer } from '../leaderboard/leaderboard.ts';
import { compareRoles, ROLES, type MatchResult, type Role } from '../performance.ts';
import { compareStrings } from '../projection/played.ts';
import { mostPlayedChampions } from '../stats/champions.ts';
import type { ResultLine } from '../stats/stats.ts';
import { anecdotes, type Anecdote, type RatedDuel } from './anecdotes.ts';
import { headToHead, type HeadToHead, type TeamMatchFact } from './head-to-head.ts';

/** Ce que la fiche lit d'une carte de la saison active. */
export type SheetCard = Pick<
  LeaderboardPlayer,
  'role' | 'rating' | 'kda' | 'games' | 'previousRating'
>;

/** Une performance de la saison active, et de quoi la ranger dans le temps. */
export interface SheetPerformance extends ResultLine {
  readonly champion: string;
  readonly editionId: string;
  /** Date ISO (AAAA-MM-JJ). */
  readonly editionDate: string;
  readonly matchNumber: number;
}

/** Un titulaire et sa saison active. */
export interface SheetStarter {
  readonly playerId: string;
  readonly nickname: string;
  /** null s'il n'a pas de note : son rôle est alors inconnu. */
  readonly card: SheetCard | null;
  /** Dans n'importe quel ordre. */
  readonly performances: readonly SheetPerformance[];
  /** Ses titres de MVP de soirée de la saison active. */
  readonly eventMvps: number;
}

/** Une équipe d'un match à venir. */
export interface SheetTeam {
  readonly starters: readonly SheetStarter[];
  /** Ses matchs publiés, toutes saisons confondues. */
  readonly matches: readonly TeamMatchFact[];
}

/** Ce que la fiche montre d'un titulaire. */
export interface SheetPlayer extends Pick<SheetStarter, 'playerId' | 'nickname' | 'card'> {
  /** Ses deux champions les plus joués de la saison, ou moins. */
  readonly topChampions: readonly string[];
  /** Ses cinq derniers résultats de la saison, ou moins, du plus ancien au plus récent. */
  readonly lastResults: readonly MatchResult[];
}

/** Un duel (glossaire) : équipe A, puis équipe B ; null pour un poste vide. */
export interface Duel {
  readonly role: Role;
  readonly sides: readonly [SheetPlayer | null, SheetPlayer | null];
}

/** Une fiche de match (glossaire). Partout, l'équipe A vient avant l'équipe B. */
export interface CommentatorSheet {
  /** Toujours cinq, de TOP à SUP. */
  readonly duels: readonly Duel[];
  /** Les titulaires sans poste : sans note, ou derrière un coéquipier de même rôle. */
  readonly unplaced: readonly [readonly SheetPlayer[], readonly SheetPlayer[]];
  /** Le rôle du duel complet aux notes les plus proches ; null si aucun n'est complet. */
  readonly closestDuelRole: Role | null;
  readonly headToHead: HeadToHead;
  /** Deux au plus, dans l'ordre où les dire. */
  readonly anecdotes: readonly Anecdote[];
}

const TOP_CHAMPIONS = 2;
const LAST_RESULTS = 5;

/**
 * La fiche d'un match à venir entre deux équipes permanentes. Le match n'existe pas
 * encore : elle ne part que des deux équipes.
 */
export function commentatorSheet(teamA: SheetTeam, teamB: SheetTeam): CommentatorSheet {
  const a = lineUp(teamA.starters);
  const b = lineUp(teamB.starters);
  const duels = ROLES.map((role): Duel => ({
    role,
    sides: [a.seats.get(role) ?? null, b.seats.get(role) ?? null],
  }));
  const closest = closestDuel(duels);
  return {
    duels,
    unplaced: [a.unplaced, b.unplaced],
    closestDuelRole: closest?.role ?? null,
    headToHead: headToHead(teamA.matches, teamB.matches),
    anecdotes: anecdotes({
      starters: [teamA.starters, teamB.starters],
      closestDuel: closest,
    }),
  };
}

/**
 * Un titulaire par rôle. De deux titulaires au même rôle, celui qui a joué le plus de
 * parties prend le poste ; l'autre n'en reçoit pas un vide, ce serait deviner son rôle.
 */
function lineUp(starters: readonly SheetStarter[]) {
  const seats = new Map<Role, SheetPlayer>();
  const unplaced: SheetPlayer[] = [];
  for (const starter of starters.toSorted(compareStarters)) {
    const player = toSheetPlayer(starter);
    if (player.card === null || seats.has(player.card.role)) unplaced.push(player);
    else seats.set(player.card.role, player);
  }
  return { seats, unplaced };
}

/** De TOP à SUP, puis les titulaires sans note. */
function compareStarters(a: SheetStarter, b: SheetStarter): number {
  const byName = compareNames(a.nickname, b.nickname) || compareStrings(a.playerId, b.playerId);
  if (a.card === null || b.card === null) {
    return Number(a.card === null) - Number(b.card === null) || byName;
  }
  return (
    compareRoles(a.card.role, b.card.role) ||
    b.card.games - a.card.games ||
    b.card.rating - a.card.rating ||
    byName
  );
}

function toSheetPlayer({ playerId, nickname, card, performances }: SheetStarter): SheetPlayer {
  return {
    playerId,
    nickname,
    card,
    topChampions: mostPlayedChampions(performances)
      .slice(0, TOP_CHAMPIONS)
      .map(({ champion }) => champion),
    lastResults: performances
      .toSorted(
        (a, b) =>
          compareStrings(a.editionDate, b.editionDate) ||
          compareStrings(a.editionId, b.editionId) ||
          a.matchNumber - b.matchNumber,
      )
      .slice(-LAST_RESULTS)
      .map(({ result }) => result),
  };
}

/** À écart égal, le premier de TOP à SUP. */
function closestDuel(duels: readonly Duel[]): RatedDuel | null {
  const rated = duels.flatMap(({ role, sides: [a, b] }): RatedDuel[] =>
    a?.card && b?.card ? [{ role, sides: [toRated(a, a.card), toRated(b, b.card)] }] : [],
  );
  return rated.toSorted((a, b) => ratingGap(a) - ratingGap(b))[0] ?? null;
}

const toRated = ({ playerId, nickname }: SheetPlayer, { rating }: SheetCard) => ({
  playerId,
  nickname,
  rating,
});

const ratingGap = ({ sides: [a, b] }: RatedDuel): number => Math.abs(a.rating - b.rating);
