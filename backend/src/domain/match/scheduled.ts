import type { Facts, MatchFact, ScheduledMatchFact } from '../facts.ts';
import { compareStrings, publicationRank, publicationsInOrder } from '../projection/played.ts';
import { toSeries, type SeriesGame } from '../series/series.ts';
import { permanentTeam } from '../team/permanent.ts';

/** Un match publié et le match à venir (glossaire) qu'il a joué. */
export interface ScheduledMatchResult {
  readonly matchId: string;
  readonly scheduledMatchId: string;
}

/** Du plus proche au plus lointain ; à la même heure, par journée, puis par identifiant. */
export const compareScheduledMatches = (
  a: Pick<ScheduledMatchFact, 'id' | 'matchday' | 'startsAt'>,
  b: Pick<ScheduledMatchFact, 'id' | 'matchday' | 'startsAt'>,
): number =>
  compareStrings(a.startsAt, b.startsAt) || a.matchday - b.matchday || compareStrings(a.id, b.id);

/** L'adversaire de cette équipe dans une affiche : face à une équipe forfait, c'est lui qui gagne. */
export const otherTeam = <Team extends { readonly id: string }>(
  [a, b]: readonly [Team, Team],
  teamId: string,
): Team => (a.id === teamId ? b : a);

/** Une affiche publiée : une série et toutes ses manches (ADR 0074). */
interface PublishedMatchup {
  readonly matchIds: readonly string[];
  readonly key: string;
  /** La manche publiée en premier. */
  readonly first: PublishedGame;
  /** La journée saisie avec la série ; null sinon. */
  readonly matchday: number | null;
}

/**
 * Quel match à venir chaque match publié a joué (ADR 0062). Dans l'ordre des publications,
 * une affiche en joue un seul : le premier par la date, parmi ceux de son édition entre les
 * mêmes équipes, et de sa journée si elle est saisie (ADR 0074). Un match à venir saisi après la
 * publication, pour une date encore plus tardive, est un autre match, le retour : elle ne le joue
 * pas. Un match annulé ou perdu par forfait n'est joué par personne (ADR 0064).
 */
export function scheduledMatchResults(facts: PlayedFacts): ScheduledMatchResult[] {
  if (facts.scheduledMatches.length === 0) return [];
  const toPlay = facts.scheduledMatches
    .filter(({ ruling }) => ruling === undefined)
    .toSorted(compareScheduledMatches);
  const played = new Set<string>();
  return publishedMatchups(facts).flatMap(({ matchIds, key, first, matchday }) => {
    const scheduled = toPlay.find(
      (s) =>
        !played.has(s.id) &&
        keyOf(s.editionId, s.teamIds) === key &&
        (matchday === null || s.matchday === matchday) &&
        (s.enteredAt <= first.publishedAt || s.startsAt <= first.publishedAt),
    );
    if (scheduled === undefined) return [];
    played.add(scheduled.id);
    return matchIds.map((matchId) => ({ matchId, scheduledMatchId: scheduled.id }));
  });
}

type PlayedFacts = Pick<
  Facts,
  'editions' | 'matches' | 'performances' | 'publications' | 'teams' | 'scheduledMatches'
>;

/** Un match publié entre deux équipes permanentes, chacune désignée par son identifiant. */
interface PublishedGame extends SeriesGame {
  readonly match: MatchFact;
  readonly teams: ScheduledMatchFact['teamIds'];
  /** Le rang de sa publication. */
  readonly rank: number;
  readonly publishedAt: string;
}

/**
 * Les affiches publiées entre équipes permanentes, de la plus ancienne à la plus récente. Une
 * série saisie et la finale réunissent leurs manches, même publiées en plusieurs fois ; les
 * matchs sans série ne se regroupent que dans une même publication.
 */
function publishedMatchups(facts: PlayedFacts): PublishedMatchup[] {
  const gamesOf = Map.groupBy(publishedGames(facts), ({ match }) => match.editionId);
  return facts.editions
    .flatMap(({ id, type }) => {
      const batches = Map.groupBy(gamesOf.get(id) ?? [], ({ rank, isFinal, series }) =>
        isFinal || series ? 'réunies' : rank,
      );
      return [...batches.values()].flatMap((batch) => toSeries(type, batch));
    })
    .flatMap((series) => {
      const games = series.games.toSorted(byPublication);
      const [first] = games;
      if (first === undefined) return [];
      return {
        first,
        matchIds: games.map(({ match }) => match.id),
        key: keyOf(first.match.editionId, first.teams),
        matchday: series.id === null ? null : series.matchday,
      };
    })
    .sort((a, b) => byPublication(a.first, b.first));
}

/** Les matchs publiés entre deux équipes permanentes, vus comme des manches. */
function publishedGames(facts: PlayedFacts): PublishedGame[] {
  const inOrder = publicationsInOrder(facts.publications);
  const rankOf = publicationRank(inOrder);
  const teams = facts.teams.toSorted((a, b) => compareStrings(a.id, b.id));
  const performances = Map.groupBy(facts.performances, (p) => p.matchId);
  return facts.matches.flatMap((match) => {
    const rank = rankOf(match.id);
    const publication = inOrder[rank];
    const [teamA, teamB] = (['A', 'B'] as const).map((side) => {
      const name = performances.get(match.id)?.find((p) => p.side === side)?.team;
      return name === undefined ? undefined : permanentTeam(teams, name);
    });
    if (!publication || !teamA || !teamB) return [];
    const { matchNumber, isFinal, matchday, series } = match;
    const { publishedAt } = publication;
    const winnerTeam = permanentTeam(teams, match.winnerTeam)?.id ?? '';
    const game = { matchNumber, isFinal, matchday, series, winnerTeam };
    return { ...game, match, rank, publishedAt, teams: [teamA.id, teamB.id] as const };
  });
}

const byPublication = (a: PublishedGame, b: PublishedGame): number =>
  a.rank - b.rank || a.matchNumber - b.matchNumber || compareStrings(a.match.id, b.match.id);

/** Les deux mêmes équipes dans la même édition ; le côté de chacune ne compte pas. */
const keyOf = (editionId: string, teamIds: ScheduledMatchFact['teamIds']): string =>
  [editionId, ...teamIds.toSorted()].join(' ');
