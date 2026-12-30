import type { Performance } from '../performance.ts';
import type { RatingRules } from '../rating/rules.ts';
import type { EditionFact, Facts, MatchFact, PerformanceFact, PublicationFact } from '../facts.ts';

/** Une performance replacée dans son match et son édition. */
export interface Played {
  /** Rang chronologique de l'édition. */
  readonly editionRank: number;
  readonly fact: PerformanceFact;
  readonly match: MatchFact;
  readonly edition: EditionFact;
  readonly performance: Performance;
  readonly counts: boolean;
}

/** Les éditions, de la plus ancienne à la plus récente. */
export function editionsInOrder(facts: Facts): EditionFact[] {
  return [...facts.editions].sort(
    (a, b) => compareStrings(a.date, b.date) || compareStrings(a.id, b.id),
  );
}

/** Les publications, de la plus ancienne à la plus récente. */
export const publicationsInOrder = (publications: readonly PublicationFact[]): PublicationFact[] =>
  publications.toSorted(
    (a, b) => compareStrings(a.publishedAt, b.publishedAt) || compareStrings(a.id, b.id),
  );

/** Le rang de la publication d'un match, dans cet ordre ; -1 s'il n'en a pas : il précède toutes les autres. */
export function publicationRank(inOrder: readonly PublicationFact[]): (matchId: string) => number {
  const rankOf = new Map(inOrder.flatMap((p, rank) => p.matchIds.map((id) => [id, rank])));
  return (matchId) => rankOf.get(matchId) ?? -1;
}

/** Les performances dans l'ordre où elles ont été jouées. */
export function chronological(
  facts: Facts,
  editions: readonly EditionFact[],
  rules: RatingRules,
): Played[] {
  const editionById = new Map(editions.map((edition, rank) => [edition.id, { edition, rank }]));
  const matchById = new Map(facts.matches.map((m) => [m.id, m]));

  const played = facts.performances.flatMap((fact): Played[] => {
    const match = matchById.get(fact.matchId);
    const ranked = match && editionById.get(match.editionId);
    if (!match || !ranked) return [];
    const { edition, rank } = ranked;
    return [
      {
        editionRank: rank,
        fact,
        match,
        edition,
        counts: rules.countsTowardRating(edition),
        performance: {
          role: fact.role,
          result: fact.result,
          kills: fact.kills,
          deaths: fact.deaths,
          assists: fact.assists,
          gold: fact.gold,
          gpm: goldPerMinute(fact.gold, match.durationSeconds),
          weight: rules.weightOf(edition),
        },
      },
    ];
  });

  return played.sort(
    (a, b) =>
      a.editionRank - b.editionRank ||
      a.match.matchNumber - b.match.matchNumber ||
      compareStrings(a.match.id, b.match.id) ||
      a.fact.line - b.fact.line ||
      compareStrings(a.fact.side, b.fact.side),
  );
}

/** Or par minute, arrondi au dixième (règle v1) ; 0 si la durée est inconnue. */
function goldPerMinute(gold: number, durationSeconds: number): number {
  if (durationSeconds <= 0) return 0;
  return Math.round((gold / (durationSeconds / 60)) * 10) / 10;
}

/** Le pseudo d'un joueur ; son identifiant s'il est inconnu. */
export function nicknamesOf(facts: Pick<Facts, 'players'>): (playerId: string) => string {
  const nicknames = new Map(facts.players.map((p) => [p.id, p.nickname]));
  return (playerId) => nicknames.get(playerId) ?? playerId;
}

/** Où se place un match : dans quelle édition, et à quel numéro. */
interface PlayedMatch {
  readonly editionId: string;
  /** Date ISO (AAAA-MM-JJ). */
  readonly editionDate: string;
  readonly matchNumber: number;
}

/** Du premier match joué au dernier : un match n'a pas de date, son édition si. */
export const comparePlayingOrder = (a: PlayedMatch, b: PlayedMatch): number =>
  compareStrings(a.editionDate, b.editionDate) ||
  compareStrings(a.editionId, b.editionId) ||
  a.matchNumber - b.matchNumber;

/** Un ordre fixe, le même sur toutes les machines. */
export function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
