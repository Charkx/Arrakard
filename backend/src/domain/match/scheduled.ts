import type { Facts, MatchFact, ScheduledMatchFact } from '../facts.ts';
import { compareStrings, publicationRank, publicationsInOrder } from '../projection/played.ts';
import { toSeries, type SeriesGame } from '../series/series.ts';
import { permanentTeam } from '../team/permanent.ts';
import { teamKey } from './entry.ts';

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
  readonly publishedAt: string;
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
  return publishedMatchups(facts).flatMap(({ matchIds, key, publishedAt, matchday }) => {
    const scheduled = toPlay.find(
      (s) =>
        !played.has(s.id) &&
        keyOf(s.editionId, s.teamIds) === key &&
        (matchday === null || s.matchday === matchday) &&
        (s.enteredAt <= publishedAt || s.startsAt <= publishedAt),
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
}

/**
 * Les affiches publiées entre équipes permanentes, de la plus ancienne à la plus récente. Une
 * série saisie et la finale réunissent leurs manches, même publiées en plusieurs fois ; les
 * matchs sans série ne se regroupent que dans une même publication.
 */
function publishedMatchups(facts: PlayedFacts): PublishedMatchup[] {
  const inOrder = publicationsInOrder(facts.publications);
  const rankOf = publicationRank(inOrder);
  const teams = facts.teams.toSorted((a, b) => compareStrings(a.id, b.id));
  const performances = Map.groupBy(facts.performances, (p) => p.matchId);
  const typeOf = new Map(facts.editions.map(({ id, type }) => [id, type]));

  const games = facts.matches.flatMap((match): PublishedGame[] => {
    const rank = rankOf(match.id);
    const names = (['A', 'B'] as const).map(
      (side) => performances.get(match.id)?.find((p) => p.side === side)?.team ?? '',
    );
    const [teamA, teamB] = names.map((name) => permanentTeam(teams, name));
    if (rank === -1 || !teamA || !teamB) return [];
    const winner = teamKey(match.winnerTeam) === teamKey(names[0] ?? '') ? teamA : teamB;
    const { matchNumber, isFinal, matchday, series } = match;
    return [
      {
        match,
        rank,
        matchNumber,
        isFinal,
        matchday,
        series,
        teams: [teamA.id, teamB.id],
        winnerTeam: winner.id,
      },
    ];
  });
  const batches = Map.groupBy(games, ({ match, rank, isFinal, series }) =>
    [match.editionId, isFinal || series ? '' : rank].join(' '),
  );
  return [...batches.values()]
    .flatMap((batch) => {
      const type = typeOf.get(batch[0]?.match.editionId ?? '');
      return type === undefined ? [] : toSeries(type, batch);
    })
    .map((series) => {
      const own = series.games.toSorted(byPublication);
      return { first: own[0], own, matchday: series.id === null ? null : series.matchday };
    })
    .sort((a, b) => (a.first && b.first ? byPublication(a.first, b.first) : 0))
    .flatMap(({ first, own, matchday }) => {
      const publication = first && inOrder[first.rank];
      if (!publication) return [];
      return {
        matchIds: own.map(({ match }) => match.id),
        key: keyOf(first.match.editionId, first.teams),
        publishedAt: publication.publishedAt,
        matchday,
      };
    });
}

const byPublication = (a: PublishedGame, b: PublishedGame): number =>
  a.rank - b.rank || a.matchNumber - b.matchNumber || compareStrings(a.match.id, b.match.id);

/** Les deux mêmes équipes dans la même édition ; le côté de chacune ne compte pas. */
const keyOf = (editionId: string, teamIds: ScheduledMatchFact['teamIds']): string =>
  [editionId, ...teamIds.toSorted()].join(' ');
