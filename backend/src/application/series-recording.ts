import {
  currentTeamText,
  defaultBestOf,
  matchupConflict,
  isLeague,
  toSeries,
  type EditionType,
  type MatchEntry,
  type PlayedSeries,
  type SeriesDetails,
  type SeriesFact,
  type TeamFact,
} from '../domain/index.ts';
import { CommandRejected, type Repositories } from './command.ts';
import type { EditionGame, EditionState } from './editions.ts';
import { conflictText } from './match-recording.ts';

/** La série d'un match (ADR 0074) : une de l'édition, ou une nouvelle qu'il ouvre. */
export type SeriesChoice =
  | { readonly kind: 'existing'; readonly seriesId: string }
  | ({ readonly kind: 'new' } & SeriesDetails);

/** L'identifiant d'une série choisie mais pas encore ouverte : la base donne le vrai. */
const NOT_OPENED = 'nouvelle';

/** Ce que les commandes lisent d'une édition pour vérifier ses séries. */
type EditionSeries = Pick<EditionState, 'type' | 'games'>;

/**
 * La série que décrivent ces détails, au format de son tour si l'admin n'en dit pas d'autre.
 * Refuse une journée hors de la phase de ligue, et une deuxième grande finale.
 */
export function seriesOf(
  { type, games }: EditionSeries,
  { round, matchday, bestOf = defaultBestOf(type, round) }: SeriesDetails,
  id = NOT_OPENED,
): SeriesFact {
  if (matchday !== null && !isLeague(type)) {
    throw new CommandRejected('conflict', 'Seule une ligue a des journées.');
  }
  if (matchday !== null && round !== null) {
    throw new CommandRejected('conflict', 'Une série de la phase finale n’a pas de journée.');
  }
  const others = games.filter(({ series }) => series !== null && series.id !== id);
  if (round === 'grandFinal' && others.some(({ series }) => series?.round === 'grandFinal')) {
    throw new CommandRejected('conflict', 'Cette édition a déjà une grande finale.');
  }
  return { id, round, matchday, bestOf };
}

/** La série que l'admin a choisie pour un match de cette édition. */
export function chosenSeries(edition: EditionSeries, choice: SeriesChoice): SeriesFact {
  if (choice.kind === 'new') return seriesOf(edition, choice);
  const found = edition.games.find(({ series }) => series?.id === choice.seriesId)?.series;
  if (!found) {
    throw new CommandRejected(
      'not_found',
      `Série ${choice.seriesId} introuvable dans cette édition.`,
    );
  }
  return found;
}

/** Ouvre la série si elle est nouvelle, et rend son identifiant ; null pour un match sans série. */
export async function openedSeriesId(
  { editions }: Repositories,
  organizationId: string,
  editionId: string,
  series: SeriesFact | null,
): Promise<string | null> {
  if (series?.id !== NOT_OPENED) return series?.id ?? null;
  return editions.openSeries(organizationId, editionId, series);
}

/** La feuille dans sa série : le tour dit si c'est la finale, et la case ne peut pas le contredire. */
export function entryInSeries(entry: MatchEntry, series: SeriesFact | null): MatchEntry {
  if (series === null) return entry;
  const isFinal = series.round === 'grandFinal';
  if (entry.isFinal !== undefined && entry.isFinal !== isFinal) {
    throw new CommandRejected(
      'conflict',
      isFinal
        ? 'Ce match est dans la série de la grande finale : c’est une finale.'
        : 'Ce match est dans une série qui n’est pas la grande finale. Changez le tour de la série.',
    );
  }
  return { ...entry, isFinal };
}

/** Le numéro que prendra le prochain match de l'édition. */
export const nextMatchNumber = (games: readonly EditionGame[]): number =>
  Math.max(0, ...games.map((game) => game.matchNumber)) + 1;

/** La manche que cette feuille va écrire. */
export const gameOf = (
  { teams, winner, isFinal }: MatchEntry,
  { matchId, matchNumber }: Pick<EditionGame, 'matchId' | 'matchNumber'>,
  series: SeriesFact | null,
): EditionGame => ({
  matchId,
  matchNumber,
  teams,
  winnerTeam: winner === 'A' ? teams[0] : teams[1],
  isFinal: isFinal === true,
  series,
});

/**
 * Refuse ce que ces matchs, tels que la commande va les écrire, ont d'impossible dans leurs
 * séries (ADR 0074) : deux affiches dans une série, ou une manche de trop. La finale s'y vérifie
 * même saisie sans série ; les autres anciens matchs, regroupés à la lecture, ne refusent rien.
 * Une manche déjà de trop avant la commande ne bloque pas le reste. `advice` dit à l'admin
 * comment s'en sortir.
 */
export async function checkSeries(
  { teams }: Repositories,
  organizationId: string,
  { type, games }: EditionSeries,
  after: readonly EditionGame[],
  advice?: string,
): Promise<void> {
  if (!after.some(isInSeries)) return;
  const known = await teams.all(organizationId);
  const [before, now] = [games, after].map((all) => currentGames(known, type, all));
  const otherMatchups = conflictInSeries(now ?? []);
  if (otherMatchups !== null && conflictInSeries(before ?? []) === null) {
    throw new CommandRejected(
      'conflict',
      `Une série oppose toujours les deux mêmes équipes : ${otherMatchups}. Pour corriger un nom d’équipe, passez chaque manche dans une nouvelle série.`,
    );
  }
  const alreadyExtra = new Set(
    toSeries(type, before ?? []).flatMap((s) => s.extraGames.map((game) => game.matchId)),
  );
  for (const series of toSeries(type, now ?? [])) {
    const extra = series.extraGames.find((game) => !alreadyExtra.has(game.matchId));
    if (extra) {
      throw new CommandRejected(
        'conflict',
        [
          `${describeWon(series)} : le match ${String(extra.matchNumber)} est une manche de trop.`,
          advice,
        ]
          .filter(Boolean)
          .join(' '),
      );
    }
  }
}

const isInSeries = ({ series, isFinal }: EditionGame): boolean => series !== null || isFinal;

/** Les manches des séries saisies et de la finale, chaque équipe sous son nom actuel (ADR 0068). */
const currentGames = (
  known: readonly TeamFact[],
  type: EditionType,
  games: readonly EditionGame[],
): EditionGame[] =>
  games.filter(isInSeries).map((game) => ({
    ...game,
    winnerTeam: currentTeamText(known, type, game.winnerTeam),
    teams: [
      currentTeamText(known, type, game.teams[0]),
      currentTeamText(known, type, game.teams[1]),
    ],
  }));

/** Les deux affiches d'une même série, s'il y en a une ; la finale a son propre refus (`checkFinal`). */
function conflictInSeries(games: readonly EditionGame[]): string | null {
  const bySeries = Map.groupBy(
    games.filter(({ isFinal }) => !isFinal),
    ({ series }) => series?.id,
  );
  for (const own of bySeries.values()) {
    const conflict = matchupConflict(own.map((game) => game.teams));
    if (conflict) return conflictText(conflict);
  }
  return null;
}

/** « La série Noxus – Ionia (BO3) est déjà gagnée 2–0 » : le score au moment de la victoire. */
function describeWon({ teams, bestOf, games, extraGames }: PlayedSeries): string {
  const toWin = Math.ceil(bestOf / 2);
  const lost = games.length - extraGames.length - toWin;
  const score = `${String(toWin)}–${String(lost)}`;
  return `La série ${teams.join(' – ')} (BO${String(bestOf)}) est déjà gagnée ${score}`;
}
