import {
  editionStatus,
  rankLeaderboard,
  type LeaderboardPlayer,
  type RegistrationFacts,
  type Tier,
} from '@arrakis/backend/domain';
import { compareEditions, compareLatestFirst } from '../../shared/edition-order.ts';
import { daysUntil } from '../../shared/today.ts';

/** Une édition de l'accueil : ce qu'il en affiche, et les faits de son statut et de ses inscriptions. */
export interface HomeEdition extends RegistrationFacts {
  readonly editionId: string;
  readonly name: string;
  readonly subtitle: string | null;
  readonly streamed: boolean;
  readonly capacity: number | null;
}

/** Un joueur de la saison active : son rang, et ce que montre sa carte. */
export interface HomePlayer extends LeaderboardPlayer {
  readonly teamTag: string | null;
  readonly tier: Tier;
  readonly impact: number;
  readonly consistency: number;
  readonly clutch: number;
  readonly editionsPlayed: number;
}

export interface HomeData {
  /** Toutes les éditions, sans les archivées. */
  readonly editions: readonly HomeEdition[];
  /** Les joueurs de la saison active ; aucun sans saison active. */
  readonly players: readonly HomePlayer[];
  /** La fin prévue de la saison active (AAAA-MM-JJ) ; null sans saison active ni fin prévue. */
  readonly plannedEndDate: string | null;
}

/** Les éditions en cours, puis celles qui suivent la prochaine (glossaire). */
export interface HomeAgenda {
  readonly ongoing: readonly HomeEdition[];
  /** Les éditions à venir après la prochaine. */
  readonly following: readonly HomeEdition[];
}

/** Au-delà, l'agenda renvoie à la page Événements. */
const MAX_FOLLOWING = 4;

/** Ce que l'accueil annonce au jour `today` (AAAA-MM-JJ) ; `nextEdition` est null sans édition à venir. */
export function announcedEditions(
  editions: readonly HomeEdition[],
  today: string,
): { readonly nextEdition: HomeEdition | null; readonly agenda: HomeAgenda } {
  const [nextEdition = null, ...following] = editions
    .filter((edition) => editionStatus(edition, today) === 'upcoming')
    .toSorted(compareEditions);
  return {
    nextEdition,
    agenda: {
      ongoing: editions
        .filter((edition) => editionStatus(edition, today) === 'ongoing')
        .toSorted(compareLatestFirst),
      following: following.slice(0, MAX_FOLLOWING),
    },
  };
}

/** Les trois premiers du classement de la saison, du premier au troisième, ou moins. */
export function topThree(players: readonly HomePlayer[]): readonly HomePlayer[] {
  const byId = new Map(players.map((player) => [player.playerId, player]));
  return rankLeaderboard(players)
    .slice(0, 3)
    .flatMap(({ playerId }) => byId.get(playerId) ?? []);
}

/** Les jours avant la fin prévue de la saison ; null si elle est inconnue ou passée. */
export function daysToSeasonEnd(plannedEndDate: string | null, today: string): number | null {
  if (plannedEndDate === null) return null;
  const days = daysUntil(plannedEndDate, today);
  return days < 0 ? null : days;
}
