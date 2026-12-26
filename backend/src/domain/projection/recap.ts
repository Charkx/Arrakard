import type { Facts, PublicationFact } from '../facts.ts';
import { lastDesignatingPublication } from '../edition/event-mvp.ts';
import type { Tier } from '../rating/tier.ts';
import type { RatingRules } from '../rating/rules.ts';
import { compareStrings, publicationRank, publicationsInOrder } from './played.ts';
import { changesTier, isNewcomer, previewCurrent, type PreviewRow } from './preview.ts';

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

/** Un nouveau (glossaire) : la publication lui donne sa première note de la saison. */
export interface Newcomer {
  readonly playerId: string;
  /** Cette première note, et son palier. */
  readonly rating: number;
  readonly tier: Tier;
}

/**
 * Récap (glossaire) : ce qu'une publication a changé, montré à tous. Il est
 * public, donc il ne nomme pas les joueurs qui baissent : il les compte. Il
 * nomme ceux qui montent et les nouveaux (ADR 0070).
 */
export interface Recap {
  readonly publicationId: string;
  readonly editionId: string;
  /** Le vainqueur de l'édition (glossaire) ; null tant qu'aucune finale n'est publiée. */
  readonly winnerTeam: string | null;
  /** Le MVP de soirée, si cette publication est la dernière à l'avoir désigné ; sinon null (ADR 0048). */
  readonly eventMvpPlayerId: string | null;
  /** De la plus grosse hausse à la plus petite. */
  readonly risers: readonly Riser[];
  /** Les joueurs qui changent de palier, à la hausse ou à la baisse. */
  readonly tierChangeCount: number;
  /** Ni hausse, ni changement de palier ; de la meilleure note à la plus basse. */
  readonly newcomers: readonly Newcomer[];
}

/** Un joueur qui avait déjà une note dans la saison : il peut monter, baisser, changer de palier. */
type Change = { readonly [K in keyof PreviewRow]: NonNullable<PreviewRow[K]> };

/**
 * Le récap de chaque publication, de la plus ancienne à la plus récente
 * (ADR 0012, ADR 0044). C'est l'aperçu de ses matchs, comme si elle n'était pas
 * encore faite : « avant » compte les matchs des publications précédentes, avec
 * leurs corrections, et ceux qui n'ont pas de publication.
 */
export function projectRecaps(facts: Facts, rules: RatingRules): Recap[] {
  const publications = publicationsInOrder(facts.publications);
  const rank = publicationRank(publications);

  return publications.map((publication, current) =>
    recap(
      publication,
      lastDesignatingPublication(
        publications.filter((p) => p.editionId === publication.editionId),
      ) === publication.id,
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
  showsEventMvp: boolean,
  publishedBefore: Facts,
  published: Pick<Facts, 'matches' | 'performances'>,
  rules: RatingRules,
): Recap {
  const { players, winnerTeam, eventMvpPlayerId } = previewCurrent(
    publishedBefore,
    { editionId, ...published },
    rules,
  );
  const changes = players.filter(isChange);

  return {
    publicationId: id,
    editionId,
    winnerTeam,
    eventMvpPlayerId: showsEventMvp ? eventMvpPlayerId : null,
    risers: changes
      .filter((c) => c.ratingAfter > c.ratingBefore)
      .sort(compareRisers)
      .map(({ playerId, ratingBefore, ratingAfter, tierBefore, tierAfter }) => ({
        playerId,
        ratingBefore,
        ratingAfter,
        tier: tierAfter,
        tierUp: tierAfter !== tierBefore,
      })),
    tierChangeCount: players.filter(changesTier).length,
    newcomers: players
      .filter(isNewcomer)
      .map(({ playerId, ratingAfter, tierAfter }) => ({
        playerId,
        rating: ratingAfter,
        tier: tierAfter,
      }))
      .sort((a, b) => b.rating - a.rating || compareStrings(a.playerId, b.playerId)),
  };
}

const isChange = (row: PreviewRow): row is Change =>
  row.ratingBefore !== null && row.ratingAfter !== null;

/** L'ordre de « Qui monte » : la plus grosse hausse d'abord ; à égalité, par identifiant de joueur. */
export function compareRisers(a: RiserGain, b: RiserGain): number {
  return gain(b) - gain(a) || compareStrings(a.playerId, b.playerId);
}

/**
 * La plus grosse progression (glossaire) : le premier de tous ces joueurs qui
 * montent, d'un ou de plusieurs récaps, et son gain. Null si personne ne monte.
 */
export function topRiser<T extends RiserGain>(
  risers: readonly T[],
): { readonly riser: T; readonly gain: number } | null {
  const [riser] = risers.toSorted(compareRisers);
  return riser === undefined ? null : { riser, gain: gain(riser) };
}

type RiserGain = Pick<Riser, 'playerId' | 'ratingBefore' | 'ratingAfter'>;

export const gain = (riser: RiserGain): number => riser.ratingAfter - riser.ratingBefore;
