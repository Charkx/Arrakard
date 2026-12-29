import type { Matchup } from '../edition/final.ts';
import { isExternal } from '../edition/status.ts';
import type { EditionType, MatchFact, SeriesFact } from '../facts.ts';
import { teamKey } from '../match/entry.ts';

/** Les tours de la phase finale (glossaire), du premier à la grande finale. */
export const ROUNDS = [
  'winnerSemifinal',
  'loserRound',
  'winnerFinal',
  'loserFinal',
  'grandFinal',
] as const;
export type Round = (typeof ROUNDS)[number];

/** Les formats d'une série : le nombre de manches qu'elle compte au plus. */
export const BEST_OFS = [1, 3, 5] as const;
export type BestOf = (typeof BEST_OFS)[number];

/** Ce qu'un admin saisit d'une série ; sans format, celui de son tour (`defaultBestOf`). */
export interface SeriesDetails extends Pick<SeriesFact, 'round' | 'matchday'> {
  readonly bestOf?: BestOf | undefined;
}

/** La série d'un match (ADR 0074) : une de l'édition, ou une nouvelle qu'il ouvre. */
export type SeriesChoice =
  | { readonly kind: 'existing'; readonly seriesId: string }
  | ({ readonly kind: 'new' } & SeriesDetails);

/** Celle d'un match qu'on corrige : il peut aussi n'en avoir plus aucune. */
export type CorrectedSeriesChoice = SeriesChoice | { readonly kind: 'none' };

/**
 * Les éditions dont les matchs se saisissent en séries : une ligue, un tournoi, une LAN. Dans une
 * In House, chaque match se joue seul ; un événement externe n'a pas de match.
 */
export const playsSeries = (type: EditionType): boolean => type !== 'inhouse' && !isExternal(type);

/** Le format d'une série d'après le type de l'édition et le tour (ADR 0074). */
export function defaultBestOf(type: EditionType, round: Round | null): BestOf {
  if (!playsSeries(type)) return 1;
  // Des poules en une manche, un tableau en BO3 et la grande finale en BO5.
  if (type === 'lan') return round === null ? 1 : round === 'grandFinal' ? 5 : 3;
  return round === 'winnerFinal' || round === 'loserFinal' || round === 'grandFinal' ? 5 : 3;
}

/** Combien de manches une équipe doit gagner pour gagner la série : plus de la moitié du format. */
export const winsNeeded = (bestOf: BestOf): number => Math.ceil(bestOf / 2);

/** Une manche : ce qu'une série lit d'un match. Les noms des équipes sont déjà les actuels. */
export interface SeriesGame extends Pick<MatchFact, 'matchNumber' | 'winnerTeam'> {
  readonly teams: Matchup;
  readonly isFinal?: boolean | undefined;
  /** Sa journée, si on la connaît. */
  readonly matchday?: number | null | undefined;
  /** Sa série saisie ; absente d'un ancien match. */
  readonly series?: SeriesFact | null | undefined;
}

/** Une série (glossaire), saisie ou déduite, avec ce que ses manches en disent. */
export interface PlayedSeries<G extends SeriesGame = SeriesGame> {
  /** Null si elle est déduite d'anciens matchs. */
  readonly id: string | null;
  /** Null hors de la phase finale, ou si on ne le connaît pas. */
  readonly round: Round | null;
  readonly matchday: number | null;
  readonly bestOf: BestOf;
  /** Dans l'ordre des côtés de la première manche. */
  readonly teams: Matchup;
  /** Les manches gagnées par chaque équipe, dans l'ordre de `teams`. */
  readonly wins: readonly [number, number];
  /** L'indice du vainqueur dans `teams` ; null si la série n'est pas gagnée. */
  readonly winner: 0 | 1 | null;
  /** Dans l'ordre où elles ont été jouées. */
  readonly games: readonly G[];
  /** Les manches de trop : jouées alors que la série était déjà gagnée. */
  readonly extraGames: readonly G[];
}

/**
 * Les séries d'une édition, dans l'ordre de leur première manche (ADR 0074). Une série saisie
 * réunit ses manches. Les anciens matchs, sans série, se regroupent : la finale, puis les deux
 * mêmes équipes dans la même journée, et sans journée les matchs qui se suivent entre elles
 * (`splitWhenWon`). Des données bizarres donnent une série bizarre, jamais une erreur.
 */
export function toSeries<G extends SeriesGame>(
  type: EditionType,
  games: readonly G[],
): PlayedSeries<G>[] {
  const inOrder = games.toSorted((a, b) => a.matchNumber - b.matchNumber);
  const groups = Map.groupBy(inOrder, (game) => {
    const pair = JSON.stringify(game.teams.map(teamKey).sort());
    if (game.isFinal === true) return `final ${pair}`;
    if (game.series) return `series ${game.series.id} ${pair}`;
    if (defaultBestOf(type, null) === 1) return `match ${String(game.matchNumber)}`;
    return game.matchday == null ? pair : `matchday ${String(game.matchday)} ${pair}`;
  });
  return [...groups.values()]
    .flatMap((group) => {
      const [first] = group;
      const followsOn = first && !first.isFinal && !first.series && first.matchday == null;
      return followsOn ? splitWhenWon(group, defaultBestOf(type, null)) : [group];
    })
    .flatMap((group) => playedSeries(type, group) ?? [])
    .sort((a, b) => firstNumber(a) - firstNumber(b));
}

const firstNumber = ({ games }: PlayedSeries): number => games[0]?.matchNumber ?? 0;

/** Qui gagne chaque manche : l'indice de l'équipe dans l'affiche de la première. */
function winnersOf([first, ...others]: readonly SeriesGame[]): (0 | 1)[] {
  if (first === undefined) return [];
  const teamA = teamKey(first.teams[0]);
  return [first, ...others].map((game) => (teamKey(game.winnerTeam) === teamA ? 0 : 1));
}

/** Combien de manches il a fallu jouer pour que la série soit gagnée ; null si elle ne l'est pas. */
function gamesToWin(winners: readonly (0 | 1)[], bestOf: BestOf): number | null {
  const wins: [number, number] = [0, 0];
  for (const [i, winner] of winners.entries()) {
    wins[winner] += 1;
    if (wins[winner] === winsNeeded(bestOf)) return i + 1;
  }
  return null;
}

/**
 * Coupe une suite de manches dès qu'une série est gagnée : la suivante en commence une autre.
 * S'il reste à la fin une série pas gagnée, et que les dernières manches font ensemble une BO5
 * complète, c'en était une : 3–0 n'est pas 2–0 puis 1–0.
 */
function splitWhenWon<G extends SeriesGame>(games: readonly G[], bestOf: BestOf): (readonly G[])[] {
  const isWon = (some: readonly G[], format: BestOf) =>
    gamesToWin(winnersOf(some), format) === some.length;
  const parts: (readonly G[])[] = [];
  let rest = games;
  while (rest.length > 0) {
    const part = rest.slice(0, gamesToWin(winnersOf(rest), bestOf) ?? rest.length);
    parts.push(part);
    rest = rest.slice(part.length);
  }
  const last = parts.at(-1);
  if (last === undefined || isWon(last, bestOf)) return parts;
  for (let from = parts.length - 2; from >= 0; from -= 1) {
    const together = parts.slice(from).flat();
    if (isWon(together, 5)) return [...parts.slice(0, from), together];
  }
  return parts;
}

function playedSeries<G extends SeriesGame>(
  type: EditionType,
  games: readonly G[],
): PlayedSeries<G> | null {
  const [first] = games;
  if (first === undefined) return null;
  const recorded = games.find((game) => game.series)?.series ?? null;
  const round = first.isFinal === true ? 'grandFinal' : (recorded?.round ?? null);
  const winners = winnersOf(games);
  const bestOf = recorded?.bestOf ?? bestOfHolding(winners, defaultBestOf(type, round));
  const winsOfA = winners.filter((winner) => winner === 0).length;
  const wins = [winsOfA, winners.length - winsOfA] as const;
  const length = gamesToWin(winners, bestOf);
  return {
    id: recorded?.id ?? null,
    round,
    matchday: recorded?.matchday ?? first.matchday ?? null,
    bestOf,
    teams: first.teams,
    wins,
    // Personne n'a dit le format d'un ancien groupe : celle qui mène l'a gagné.
    winner: length === null ? (recorded ? null : leading(wins)) : (winners[length - 1] ?? null),
    games,
    extraGames: length === null ? [] : games.slice(length),
  };
}

/** Le plus petit format, à partir de celui-ci, qui contient ces manches ; sinon le plus grand. */
const bestOfHolding = (winners: readonly (0 | 1)[], atLeast: BestOf): BestOf =>
  BEST_OFS.find(
    (bestOf) =>
      bestOf >= atLeast && (gamesToWin(winners, bestOf) ?? winners.length) === winners.length,
  ) ?? 5;

const leading = ([a, b]: readonly [number, number]): 0 | 1 | null =>
  a === b ? null : a > b ? 0 : 1;
