import {
  awaitsResults,
  editionStatus,
  rankLeaderboard,
  type EditionStatus,
  type LeaderboardPlayer,
  type RegistrationFacts,
  type Role,
  type Tier,
} from '@arrakis/backend/domain';
import { compareEditions, compareLatestFirst } from '../../shared/edition-order.ts';
import type { FinalScore } from '../../shared/final-score.ts';
import type { RecapData } from '../../shared/recap/recap.ts';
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

/** Le récap de la dernière publication (glossaire), et ce que l'accueil y ajoute. */
export interface HomeRecap extends RecapData {
  /** Le score de la finale ; null s'il n'est pas connu. */
  readonly final: FinalScore | null;
  /** Le rôle du MVP dans l'édition ; null sans MVP, ou s'il n'est pas connu. */
  readonly eventMvpRole: Role | null;
}

export interface HomeData {
  /** Toutes les éditions, sans les archivées. */
  readonly editions: readonly HomeEdition[];
  /** Les joueurs de la saison active ; aucun sans saison active. */
  readonly players: readonly HomePlayer[];
  /** La fin prévue de la saison active (AAAA-MM-JJ) ; null sans saison active ni fin prévue. */
  readonly plannedEndDate: string | null;
  /** Null tant que rien n'est publié : l'accueil masque alors le bloc. */
  readonly lastRecap: HomeRecap | null;
}

/** Les éditions en cours, puis celles à venir, sans la prochaine (glossaire). */
export interface HomeAgenda {
  readonly ongoing: readonly HomeEdition[];
  readonly following: readonly HomeEdition[];
}

/** Au-delà, l'agenda renvoie à la page Événements. */
const MAX_FOLLOWING = 4;

/**
 * Ce que l'accueil annonce au jour `today` (AAAA-MM-JJ). L'édition du jour reste
 * la prochaine (glossaire) jusqu'à ses premiers résultats ; null s'il n'y en a aucune.
 */
export function announcedEditions(
  editions: readonly HomeEdition[],
  today: string,
): { readonly nextEdition: HomeEdition | null; readonly agenda: HomeAgenda } {
  const nextEdition =
    editions
      .filter((edition) => edition.date >= today && awaitsResults(edition, today))
      .toSorted(compareEditions)[0] ?? null;
  const others = (status: EditionStatus) =>
    editions.filter(
      (edition) => edition !== nextEdition && editionStatus(edition, today) === status,
    );
  return {
    nextEdition,
    agenda: {
      ongoing: others('ongoing').toSorted(compareLatestFirst),
      following: others('upcoming').toSorted(compareEditions).slice(0, MAX_FOLLOWING),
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

/** Le palier du MVP du récap dans la saison active ; null s'il n'y a pas de note. */
export const tierOfMvp = (
  { eventMvp }: Pick<HomeRecap, 'eventMvp'>,
  players: readonly HomePlayer[],
): Tier | null => players.find((player) => player.playerId === eventMvp?.playerId)?.tier ?? null;

/** Les jours avant la fin prévue de la saison ; null si elle est inconnue ou passée. */
export function daysToSeasonEnd(plannedEndDate: string | null, today: string): number | null {
  if (plannedEndDate === null) return null;
  const days = daysUntil(plannedEndDate, today);
  return days < 0 ? null : days;
}
