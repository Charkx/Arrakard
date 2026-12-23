import type { Facts, MatchFact, PublicationFact } from '../facts.ts';
import type { Tier } from '../rating/tier.ts';
import type { RatingRules } from '../rating/rules.ts';
import { compareStrings } from './played.ts';
import { previewPublication, type PreviewRow } from './preview.ts';

/** Un joueur qui monte (glossaire) : sa note de saison augmente avec la publication. */
export interface Riser {
  readonly playerId: string;
  readonly ratingBefore: number;
  readonly ratingAfter: number;
  /** Son palier après la publication. */
  readonly tier: Tier;
  /** Il vient de gagner ce palier. */
  readonly tierUp: boolean;
}

/**
 * Récap (glossaire) : ce qu'une publication a changé, montré à tous. Il est
 * public, donc il ne nomme pas les joueurs qui baissent : il les compte.
 */
export interface Recap {
  readonly publicationId: string;
  readonly editionId: string;
  /** Le vainqueur de l'édition (glossaire) ; null tant qu'aucune finale n'est publiée. */
  readonly winnerTeam: string | null;
  /** Le MVP de soirée ; null s'il n'est pas désigné. */
  readonly mvpPlayerId: string | null;
  /** De la plus grosse hausse à la plus petite. */
  readonly risers: readonly Riser[];
  /** Les joueurs qui changent de palier, à la hausse ou à la baisse. */
  readonly tierChangeCount: number;
  /** Les joueurs qui reçoivent leur première note de la saison : ni hausse, ni changement de palier. */
  readonly newcomerCount: number;
}

/** Les notes d'un joueur qui en avait déjà une dans la saison. */
interface Change {
  readonly playerId: string;
  readonly ratingBefore: number;
  readonly ratingAfter: number;
  readonly tierBefore: Tier;
  readonly tierAfter: Tier;
}

/**
 * Le récap de chaque publication, de la plus ancienne à la plus récente
 * (ADR 0012, ADR 0044). C'est l'aperçu de ses matchs, comme si elle n'était pas
 * encore faite : « avant » compte les matchs des publications précédentes, avec
 * leurs corrections, et ceux qui n'ont pas de publication.
 */
export function projectRecaps(facts: Facts, rules: RatingRules): Recap[] {
  const publications = facts.publications.toSorted(
    (a, b) => compareStrings(a.publishedAt, b.publishedAt) || compareStrings(a.id, b.id),
  );
  const rankOf = new Map(publications.flatMap((p, rank) => p.matchIds.map((id) => [id, rank])));
  const rank = (matchId: string) => rankOf.get(matchId) ?? -1;

  return publications.map((publication, current) =>
    recap(
      publication,
      {
        ...facts,
        matches: facts.matches.filter((m) => rank(m.id) < current),
        performances: facts.performances.filter((p) => rank(p.matchId) < current),
      },
      {
        matches: facts.matches.filter((m) => rank(m.id) === current),
        performances: facts.performances.filter((p) => rank(p.matchId) === current),
      },
      rules,
    ),
  );
}

function recap(
  { id, editionId }: PublicationFact,
  before: Facts,
  published: Pick<Facts, 'matches' | 'performances'>,
  rules: RatingRules,
): Recap {
  const { players } = previewPublication(before, { editionId, ...published }, rules);
  const changes = players.flatMap(changeOf);
  const edition = before.editions.find((e) => e.id === editionId);

  return {
    publicationId: id,
    editionId,
    winnerTeam: editionWinner(
      [...before.matches, ...published.matches].filter((m) => m.editionId === editionId),
    ),
    mvpPlayerId: edition?.eventMvpPlayerId ?? null,
    risers: changes
      .filter((c) => c.ratingAfter > c.ratingBefore)
      .sort((a, b) => gain(b) - gain(a) || compareStrings(a.playerId, b.playerId))
      .map(({ playerId, ratingBefore, ratingAfter, tierBefore, tierAfter }) => ({
        playerId,
        ratingBefore,
        ratingAfter,
        tier: tierAfter,
        tierUp: tierAfter !== tierBefore,
      })),
    tierChangeCount: changes.filter((c) => c.tierAfter !== c.tierBefore).length,
    newcomerCount: players.filter((p) => p.ratingBefore === null && p.ratingAfter !== null).length,
  };
}

function changeOf({ playerId, ratingBefore, ratingAfter, tierBefore, tierAfter }: PreviewRow) {
  const change: Change[] =
    ratingBefore !== null && ratingAfter !== null && tierBefore !== null && tierAfter !== null
      ? [{ playerId, ratingBefore, ratingAfter, tierBefore, tierAfter }]
      : [];
  return change;
}

const gain = (c: Change): number => c.ratingAfter - c.ratingBefore;

/**
 * Le vainqueur d'une édition (glossaire) : l'équipe qui gagne sa finale. Une
 * finale en plusieurs manches se gagne à la dernière.
 */
function editionWinner(matches: readonly MatchFact[]): string | null {
  const lastGame = matches
    .filter((m) => m.isFinal === true)
    .toSorted((a, b) => a.matchNumber - b.matchNumber)
    .at(-1);
  return lastGame?.winnerTeam ?? null;
}
