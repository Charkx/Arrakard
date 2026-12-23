import { stableUuid } from './identity.ts';
import type { V1Edition, V1Match } from './v1.ts';
import type { V2Publication } from './v2.ts';

/**
 * Les publications des éditions de la v1, qui n'en avait pas (ADR 0012) : une
 * par journée quand elle est connue, sinon une pour toute l'édition. Une
 * édition sans match n'en a pas.
 *
 * Leur identifiant est tiré de l'édition et de la journée : deux migrations
 * donnent les mêmes, donc l'adresse d'un récap ne change pas.
 *
 * La dernière publication d'une édition qui a un MVP de soirée le désigne (ADR 0048).
 */
export function planPublications(
  editions: readonly V1Edition[],
  matches: readonly V1Match[],
  hasEventMvp: (edition: V1Edition) => boolean,
): V2Publication[] {
  const matchesByEdition = Map.groupBy(matches, (m) => m.edition_id);
  const inOrder = editions.toSorted((a, b) => (a.id < b.id ? -1 : 1));

  return [...Map.groupBy(inOrder, (e) => e.date)].flatMap(([date, sameDay]) =>
    sameDay
      .flatMap((edition) =>
        matchdaysOf(edition, matchesByEdition.get(edition.id) ?? []).map((matchday, i, all) => ({
          ...matchday,
          designates_event_mvp: i === all.length - 1 && hasEventMvp(edition),
        })),
      )
      .map((matchday, rank) => ({ ...matchday, published_at: publishedAt(date, rank) })),
  );
}

/** Les journées d'une édition, par numéro ; les matchs sans journée viennent en dernier. */
function matchdaysOf(
  edition: V1Edition,
  matches: readonly V1Match[],
): Omit<V2Publication, 'published_at' | 'designates_event_mvp'>[] {
  return [...Map.groupBy(matches, (m) => m.journee)]
    .sort(([a], [b]) => (a ?? Infinity) - (b ?? Infinity))
    .map(([matchday, played]) => ({
      id: stableUuid(`publication|${edition.id}|${matchday ?? ''}`),
      edition_id: edition.id,
      match_ids: played.toSorted((a, b) => a.match_number - b.match_number).map((m) => m.id),
    }));
}

/**
 * La v1 ne connaît que la date de l'édition. Midi UTC tombe le même jour en
 * France ; une seconde par publication du même jour garde leur ordre
 * (`projectRecaps`) : édition par édition, puis journée par journée.
 */
function publishedAt(date: string, rank: number): string {
  return new Date(Date.parse(`${date}T12:00:00Z`) + rank * 1000).toISOString();
}
