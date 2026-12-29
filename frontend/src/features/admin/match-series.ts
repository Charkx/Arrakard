import {
  currentTeamText,
  defaultBestOf,
  isSameTeam,
  teamKey,
  toSeries,
  type BestOf,
  type CorrectedSeriesChoice,
  type EditionType,
  type Matchup,
  type Round,
  type SeriesFact,
  type TeamFact,
} from '@arrakis/backend/domain';
import { teamsOf, type EditionMatch } from './edition-matches.ts';

/** Ce qu'une feuille doit savoir des séries de son édition (ADR 0074). */
export interface EditionSeries {
  readonly type: EditionType;
  /** Les équipes permanentes connues ; vide si leur lecture échoue. */
  readonly teams: readonly TeamFact[];
  /** Les matchs de l'édition, sans celui qu'on corrige. */
  readonly matches: readonly EditionMatch[];
  /** La série actuelle du match qu'on corrige ; null s'il n'en a pas, ou à la saisie. */
  readonly own: SeriesFact | null;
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
  readonly apart: boolean;
}

/** Une série saisie, telle que l'admin la voit. */
export interface RecordedSeries {
  readonly series: SeriesFact;
  readonly teams: Matchup;
  readonly wins: readonly [number, number];
  readonly isWon: boolean;
  readonly matchNumbers: readonly number[];
}

type Teams = Pick<EditionSeries, 'type' | 'teams'>;

/** Une même équipe : le même texte, ou deux noms d'une équipe permanente (ADR 0068). */
const sameTeam = ({ type, teams }: Teams, a: string, b: string): boolean =>
  teamKey(a) === teamKey(b) || isSameTeam(teams, type, [a, b]);

const sameMatchup = (known: Teams, [a, b]: Matchup, [x, y]: Matchup): boolean =>
  (sameTeam(known, a, x) && sameTeam(known, b, y)) ||
  (sameTeam(known, a, y) && sameTeam(known, b, x));

/** Les séries saisies d'une édition, dans l'ordre de leur première manche. */
export const recordedSeries = ({
  type,
  teams: known,
  matches,
}: Pick<EditionSeries, 'type' | 'teams' | 'matches'>): RecordedSeries[] => {
  // Une équipe renommée entre deux manches reste la même (ADR 0068).
  const current = (team: string) => currentTeamText(known, type, team);
  const games = matches.flatMap((match) => {
    if (match.series === undefined) return [];
    const [a, b] = teamsOf(match);
    const teams: Matchup = [current(a), current(b)];
    return { ...match, teams, winnerTeam: current(match.winnerTeam) };
  });
  return toSeries(type, games).flatMap(({ games, teams, wins, winner }) => {
    const series = games[0]?.series;
    if (!series) return [];
    const matchNumbers = games.map(({ matchNumber }) => matchNumber);
    return { series, teams, wins, isWon: winner !== null, matchNumbers };
  });
};

/**
 * La série que ce match rejoint : celle de la même affiche au même tour, ou à la même journée ;
 * null s'il en ouvre une. L'admin n'ouvre donc jamais par mégarde une seconde série.
 */
export function seriesAt(
  edition: EditionSeries,
  { round, matchday }: Pick<SeriesDraft, 'round' | 'matchday'>,
  matchup: Matchup,
): RecordedSeries | null {
  const { own } = edition;
  const isHere = (series: SeriesFact) => series.round === round && series.matchday === matchday;
  const all = recordedSeries(edition);
  // La seule manche de sa série : corriger un nom d'équipe ne la lui fait pas quitter.
  if (own && isHere(own) && !all.some(({ series }) => series.id === own.id)) {
    return { series: own, teams: matchup, wins: [0, 0], isWon: false, matchNumbers: [] };
  }
  const here = all.filter(
    ({ series, teams }) =>
      isHere(series) && (round === 'grandFinal' || sameMatchup(edition, teams, matchup)),
  );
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
  edition: EditionSeries,
  draft: SeriesDraft,
  matchup: Matchup,
): RecordedSeries | null =>
  draft.outside || (draft.apart && canOpenAnother(draft))
    ? null
    : seriesAt(edition, draft, matchup);

/** Ce qu'on envoie au serveur ; undefined pour un ancien match, qui reste sans série. */
export function seriesChoiceOf(
  edition: EditionSeries,
  draft: SeriesDraft,
  matchup: Matchup,
): CorrectedSeriesChoice | undefined {
  const { outside, round, matchday, bestOf } = draft;
  if (outside) return edition.own === null ? undefined : { kind: 'none' };
  const joined = joinedSeries(edition, draft, matchup);
  if (joined !== null) return { kind: 'existing', seriesId: joined.series.id };
  return { kind: 'new', round, matchday, ...(bestOf !== null && { bestOf }) };
}

/** Le format de la série du match : le sien si elle existe, sinon celui choisi ou celui du tour. */
export const bestOfOf = (
  { type }: Pick<EditionSeries, 'type'>,
  { bestOf, round }: Pick<SeriesDraft, 'bestOf' | 'round'>,
  joined: RecordedSeries | null,
): BestOf => joined?.series.bestOf ?? bestOf ?? defaultBestOf(type, round);

/** Cette manche gagne-t-elle sa série ? Ne sert qu'à proposer la suite, rien ne s'en enregistre. */
export function winsSeries(
  edition: EditionSeries,
  draft: SeriesDraft,
  matchup: Matchup,
  winner: string,
): boolean {
  const joined = joinedSeries(edition, draft, matchup);
  const before = joined?.teams.findIndex((team) => sameTeam(edition, team, winner)) ?? -1;
  const wins = (before === -1 ? 0 : (joined?.wins[before] ?? 0)) + 1;
  return wins > bestOfOf(edition, draft, joined) / 2;
}

/** Après une série gagnée : la même place ; mais une édition n'a qu'une grande finale. */
export const afterSeries = (draft: SeriesDraft): SeriesDraft => ({
  ...draft,
  round: draft.round === 'grandFinal' ? null : draft.round,
  bestOf: null,
  apart: false,
});

/** À l'ouverture d'une feuille : la place du dernier match de l'édition, sinon hors phase finale. */
export const openingDraft = (last: EditionMatch | undefined): SeriesDraft => ({
  outside: false,
  round: last?.series?.round ?? null,
  matchday: last?.series ? last.series.matchday : (last?.matchday ?? null),
  bestOf: null,
  apart: false,
});

/** À la correction : la place du match, ou aucune série pour un ancien match. */
export const correctionDraft = (match: EditionMatch): SeriesDraft => ({
  ...openingDraft(match),
  outside: match.series === undefined,
});
