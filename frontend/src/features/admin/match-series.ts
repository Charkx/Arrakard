import {
  currentTeamText,
  defaultBestOf,
  isSameTeam,
  teamKey,
  toSeries,
  winsNeeded,
  type BestOf,
  type CorrectedSeriesChoice,
  type EditionType,
  type Matchup,
  type Round,
  type SeriesFact,
  type SeriesGame,
  type TeamFact,
} from '@arrakis/backend/domain';
import { teamsOf, type EditionMatch } from './edition-matches.ts';

/** Ce qu'une feuille doit savoir des séries de son édition (ADR 0074). */
export interface SeriesContext {
  readonly type: EditionType;
  /** Les équipes permanentes connues ; vide si leur lecture échoue. */
  readonly teams: readonly TeamFact[];
  /** Les matchs de l'édition, sans celui qu'on corrige. */
  readonly matches: readonly EditionMatch[];
  /** Le match qu'on corrige, tel qu'il est enregistré ; null à la saisie. */
  readonly corrected: EditionMatch | null;
}

/** Ce que l'admin choisit de la série d'un match. */
export interface SeriesDraft {
  /** Aucune série : seulement pour un match qu'on corrige. */
  readonly outside: boolean;
  readonly round: Round | null;
  readonly matchday: number | null;
  /** Null : le format du tour (`defaultBestOf`). */
  readonly bestOf: BestOf | null;
  /** Ouvrir une autre série, alors que la même affiche en a déjà une à cette place. */
  readonly opensAnother: boolean;
}

/** Une série saisie, telle que l'admin la voit. */
export interface RecordedSeries {
  readonly series: SeriesFact;
  readonly teams: Matchup;
  readonly wins: readonly [number, number];
  readonly isWon: boolean;
  readonly matchNumbers: readonly number[];
}

type Teams = Pick<SeriesContext, 'type' | 'teams'>;

/** Une même équipe : le même texte, ou deux noms d'une équipe permanente (ADR 0068). */
const sameTeam = ({ type, teams }: Teams, a: string, b: string): boolean =>
  teamKey(a) === teamKey(b) || isSameTeam(teams, type, [a, b]);

const sameMatchup = (known: Teams, [a, b]: Matchup, [x, y]: Matchup): boolean =>
  (sameTeam(known, a, x) && sameTeam(known, b, y)) ||
  (sameTeam(known, a, y) && sameTeam(known, b, x));

/** Une manche saisie, chaque équipe sous son nom actuel : renommée, elle reste la même (ADR 0068). */
function gameOf(
  { type, teams: known }: Teams,
  { matchNumber, isFinal, winnerTeam }: EditionMatch,
  [a, b]: Matchup,
  series: SeriesFact,
): SeriesGame {
  const current = (team: string) => currentTeamText(known, type, team);
  const teams: Matchup = [current(a), current(b)];
  return { matchNumber, isFinal, series, teams, winnerTeam: current(winnerTeam) };
}

const recordedGames = (context: Teams & Pick<SeriesContext, 'matches'>): SeriesGame[] =>
  context.matches.flatMap((match) =>
    match.series === undefined ? [] : gameOf(context, match, teamsOf(match), match.series),
  );

/** Les séries saisies d'une édition, dans l'ordre de leur première manche. */
export const recordedSeries = (context: Teams & Pick<SeriesContext, 'matches'>): RecordedSeries[] =>
  toSeries(context.type, recordedGames(context)).flatMap(({ games, teams, wins, winner }) => {
    const series = games[0]?.series;
    if (!series) return [];
    const matchNumbers = games.map(({ matchNumber }) => matchNumber);
    return { series, teams, wins, isWon: winner !== null, matchNumbers };
  });

/** Le match corrigé, avec ces équipes, tiendrait-il dans cette série sans manche de trop ? */
function fitsIn(
  context: SeriesContext,
  corrected: EditionMatch,
  matchup: Matchup,
  { series }: RecordedSeries,
): boolean {
  const winnerTeam = matchup[corrected.winnerTeam === teamsOf(corrected)[0] ? 0 : 1];
  const game = gameOf(context, { ...corrected, winnerTeam }, matchup, series);
  return toSeries(context.type, [...recordedGames(context), game]).every(
    ({ id, extraGames }) => id !== series.id || extraGames.length === 0,
  );
}

/**
 * La série que ce match rejoint : celle de la même affiche au même tour, ou à la même journée ;
 * null s'il en ouvre une. L'admin n'ouvre donc jamais par mégarde une seconde série.
 */
export function seriesAt(
  edition: SeriesContext,
  { round, matchday }: Pick<SeriesDraft, 'round' | 'matchday'>,
  matchup: Matchup,
): RecordedSeries | null {
  const { corrected } = edition;
  const own = corrected?.series;
  const isHere = (series: SeriesFact) => series.round === round && series.matchday === matchday;
  const all = recordedSeries(edition);
  const here = all.filter(
    ({ series, teams }) =>
      isHere(series) && (round === 'grandFinal' || sameMatchup(edition, teams, matchup)),
  );
  // La seule manche de sa série la garde, sauf pour rejoindre celle que ses autres manches ont
  // ouverte quand on y a corrigé le même nom d'équipe.
  if (corrected && own && isHere(own) && !all.some(({ series }) => series.id === own.id)) {
    const alone: RecordedSeries = {
      series: own,
      teams: matchup,
      wins: [0, 0],
      isWon: false,
      matchNumbers: [],
    };
    if (sameMatchup(edition, teamsOf(corrected), matchup)) return alone;
    return here.findLast((other) => fitsIn(edition, corrected, matchup, other)) ?? alone;
  }
  return (
    here.find(({ series }) => series.id === own?.id) ??
    here.findLast(({ isWon }) => !isWon) ??
    here.at(-1) ??
    null
  );
}

/** Une édition n'a qu'une grande finale : l'admin ne peut pas en vouloir une autre. */
export const canOpenAnother = ({ round }: Pick<SeriesDraft, 'round'>): boolean =>
  round !== 'grandFinal';

/** La série que le match rejoint vraiment, selon ce que l'admin a demandé. */
export const joinedSeries = (
  edition: SeriesContext,
  draft: SeriesDraft,
  matchup: Matchup,
): RecordedSeries | null =>
  draft.outside || (draft.opensAnother && canOpenAnother(draft))
    ? null
    : seriesAt(edition, draft, matchup);

/** Ce qu'on envoie au serveur ; undefined pour un ancien match, qui reste sans série. */
export function seriesChoiceOf(
  edition: SeriesContext,
  draft: SeriesDraft,
  matchup: Matchup,
): CorrectedSeriesChoice | undefined {
  const { outside, round, matchday, bestOf } = draft;
  if (outside) return edition.corrected?.series === undefined ? undefined : { kind: 'none' };
  const joined = joinedSeries(edition, draft, matchup);
  if (joined !== null) return { kind: 'existing', seriesId: joined.series.id };
  return { kind: 'new', round, matchday, ...(bestOf !== null && { bestOf }) };
}

/** Le format de la série du match : le sien si elle existe, sinon celui choisi ou celui du tour. */
export const formatOf = (
  { type }: Pick<SeriesContext, 'type'>,
  { bestOf, round }: Pick<SeriesDraft, 'bestOf' | 'round'>,
  joined: RecordedSeries | null,
): BestOf => joined?.series.bestOf ?? bestOf ?? defaultBestOf(type, round);

/** Cette manche gagne-t-elle sa série ? Ne sert qu'à proposer la suite, rien ne s'en enregistre. */
export function winsSeries(
  edition: SeriesContext,
  draft: SeriesDraft,
  matchup: Matchup,
  winner: string,
): boolean {
  const joined = joinedSeries(edition, draft, matchup);
  const before = joined?.teams.findIndex((team) => sameTeam(edition, team, winner)) ?? -1;
  const wins = (before === -1 ? 0 : (joined?.wins[before] ?? 0)) + 1;
  return wins >= winsNeeded(formatOf(edition, draft, joined));
}

/** Après une manche qui ne gagne pas sa série : la même place, au format de la série ouverte. */
export const nextGameDraft = (draft: SeriesDraft): SeriesDraft => ({
  ...draft,
  bestOf: null,
  opensAnother: false,
});

/** Après une série gagnée : la même place ; mais une édition n'a qu'une grande finale. */
export const afterSeries = (draft: SeriesDraft): SeriesDraft => ({
  ...nextGameDraft(draft),
  round: draft.round === 'grandFinal' ? null : draft.round,
});

/** À l'ouverture d'une feuille : la place du dernier match de l'édition, sinon hors phase finale. */
export const openingDraft = (last: EditionMatch | undefined): SeriesDraft => ({
  outside: false,
  round: last?.series?.round ?? null,
  matchday: last?.series ? last.series.matchday : (last?.matchday ?? null),
  bestOf: null,
  opensAnother: false,
});

/**
 * À la correction : la place du match, ou aucune série pour un ancien match. Un format choisi à la
 * main suit le match s'il doit ouvrir une nouvelle série.
 */
export const correctionDraft = (type: EditionType, match: EditionMatch): SeriesDraft => {
  const { series } = match;
  const isUsual = series === undefined || series.bestOf === defaultBestOf(type, series.round);
  return {
    ...openingDraft(match),
    outside: series === undefined,
    bestOf: isUsual ? null : series.bestOf,
  };
};
