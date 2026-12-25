import type { Facts, ScheduledMatchFact } from '../facts.ts';
import { compareStrings, publicationRank, publicationsInOrder } from '../projection/played.ts';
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

/** Une affiche publiée : un match, ou toutes les manches de la finale (ADR 0047). */
interface PublishedMatchup {
  readonly matchIds: readonly string[];
  readonly key: string;
  readonly publishedAt: string;
}

/**
 * Quel match à venir chaque match publié a joué (ADR 0062). Dans l'ordre des publications,
 * une affiche en joue un seul : le premier par la date, parmi ceux de son édition entre les
 * mêmes équipes. Un match à venir saisi après la publication, pour une date encore plus
 * tardive, est un autre match, le retour : elle ne le joue pas. Un match annulé ou perdu par
 * forfait n'est joué par personne (ADR 0064).
 */
export function scheduledMatchResults(
  facts: Pick<Facts, 'matches' | 'performances' | 'publications' | 'teams' | 'scheduledMatches'>,
): ScheduledMatchResult[] {
  if (facts.scheduledMatches.length === 0) return [];
  const toPlay = facts.scheduledMatches
    .filter(({ ruling }) => ruling === undefined)
    .toSorted(compareScheduledMatches);
  const played = new Set<string>();
  return publishedMatchups(facts).flatMap(({ matchIds, key, publishedAt }) => {
    const scheduled = toPlay.find(
      (s) =>
        !played.has(s.id) &&
        keyOf(s.editionId, s.teamIds) === key &&
        (s.enteredAt <= publishedAt || s.startsAt <= publishedAt),
    );
    if (scheduled === undefined) return [];
    played.add(scheduled.id);
    return matchIds.map((matchId) => ({ matchId, scheduledMatchId: scheduled.id }));
  });
}

/** Les affiches publiées entre équipes permanentes, de la plus ancienne à la plus récente. */
function publishedMatchups(
  facts: Pick<Facts, 'matches' | 'performances' | 'publications' | 'teams'>,
): PublishedMatchup[] {
  const inOrder = publicationsInOrder(facts.publications);
  const rankOf = publicationRank(inOrder);
  const teams = facts.teams.toSorted((a, b) => compareStrings(a.id, b.id));
  const performances = Map.groupBy(facts.performances, (p) => p.matchId);

  const matches = facts.matches.flatMap((match) => {
    const publication = inOrder[rankOf(match.id)];
    const [teamA, teamB] = (['A', 'B'] as const).map((side) => {
      const name = performances.get(match.id)?.find((p) => p.side === side)?.team;
      return name === undefined ? undefined : permanentTeam(teams, name);
    });
    if (!publication || !teamA || !teamB) return [];
    const key = keyOf(match.editionId, [teamA.id, teamB.id]);
    return [{ match, key, publishedAt: publication.publishedAt }];
  });
  matches.sort(
    (a, b) =>
      rankOf(a.match.id) - rankOf(b.match.id) ||
      a.match.matchNumber - b.match.matchNumber ||
      compareStrings(a.match.id, b.match.id),
  );
  return [
    ...Map.groupBy(matches, ({ match, key }) =>
      match.isFinal === true ? `finale ${key}` : match.id,
    ).values(),
  ].flatMap((games) => {
    const [first] = games;
    return first === undefined ? [] : [{ ...first, matchIds: games.map(({ match }) => match.id) }];
  });
}

/** Les deux mêmes équipes dans la même édition ; le côté de chacune ne compte pas. */
const keyOf = (editionId: string, teamIds: ScheduledMatchFact['teamIds']): string =>
  [editionId, ...teamIds.toSorted()].join(' ');
