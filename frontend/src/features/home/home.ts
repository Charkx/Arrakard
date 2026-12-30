import {
  TIER_RANGES,
  awaitsResults,
  editionStatus,
  leagueDivision,
  rankLeaderboard,
  type EditionStatus,
  type LeaderboardPlayer,
  type EditionStatusFacts,
  type Role,
  type Tier,
} from '@arrakis/backend/domain';
import { compareEditions, compareLatestFirst } from '../../shared/edition-order.ts';
import type { EditionStart } from '../../shared/edition-start.ts';
import type { FinalScore } from '../../shared/final-score.ts';
import type { RecapData } from '../../shared/recap/recap.ts';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import type { LeagueFacts } from '../../shared/league-table.ts';
import type { ScheduledMatch } from '../../shared/scheduled-matches.ts';
import { ratingDelta } from '../../shared/rating-delta.ts';

/** Une édition de l'accueil : ce qu'il en affiche, et les faits de son statut et de ses inscriptions. */
export interface HomeEdition extends EditionStatusFacts, EditionStart {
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

/** Une édition de la saison active qui a des matchs publiés : de quoi la compter. */
export interface PlayedEdition {
  readonly matchCount: number;
}

/** Le joueur qui a le plus de titres de MVP de soirée dans la saison. */
export interface MostEventMvps {
  readonly playerId: string;
  readonly nickname: string;
  /** Archivé, il garde son nom mais n'a plus de page. */
  readonly archived: boolean;
  readonly titles: number;
}

/**
 * Qui a le plus de titres, d'après le MVP de soirée de chaque édition ; null sans titre. À égalité,
 * le mieux classé, archivés compris ; un joueur sans rang passe après.
 */
export function mostTitledMvp(
  eventMvpIds: readonly string[],
  players: readonly HomePlayer[],
): Pick<MostEventMvps, 'playerId' | 'titles'> | null {
  const ranked = rankLeaderboard(players.map((player) => ({ ...player, archived: false })));
  const rankOf = new Map(ranked.map(({ playerId, rank }) => [playerId, rank]));
  const place = (playerId: string) => rankOf.get(playerId) ?? ranked.length + 1;
  const [best] = [...Map.groupBy(eventMvpIds, (playerId) => playerId)]
    .map(([playerId, titles]) => ({ playerId, titles: titles.length }))
    .sort(
      (a, b) =>
        b.titles - a.titles ||
        place(a.playerId) - place(b.playerId) ||
        a.playerId.localeCompare(b.playerId),
    );
  return best ?? null;
}

/** La ligue que suit l'accueil, avec de quoi la classer ; ses matchs à venir sont dans `HomeData`. */
export interface HomeLeague extends Omit<LeagueFacts, 'scheduledMatches'> {
  readonly edition: HomeEdition;
}

export interface HomeData {
  /** Toutes les éditions, sans les archivées. */
  readonly editions: readonly HomeEdition[];
  /** Le nom de la saison active ; null sans saison active. */
  readonly seasonName: string | null;
  /** Les joueurs de la saison active ; aucun sans saison active. */
  readonly players: readonly HomePlayer[];
  /** Les équipes permanentes, pour les cartes ; aucune si leur lecture a échoué. */
  readonly teamColors: readonly TeamWithColor[];
  /** La fin prévue de la saison active (AAAA-MM-JJ) ; null sans saison active ni fin prévue. */
  readonly plannedEndDate: string | null;
  /** Null tant que rien n'est publié : l'accueil masque alors le bloc. */
  readonly lastRecap: HomeRecap | null;
  /** Les éditions jouées de la saison active ; aucune sans saison active. */
  readonly playedEditions: readonly PlayedEdition[];
  /** Null si personne n'a de titre dans la saison active, ou s'il n'a pas pu être lu. */
  readonly mostEventMvps: MostEventMvps | null;
  /** Null si aucune ligue de la saison active n'est en cours. */
  readonly league: HomeLeague | null;
  /** Les matchs à venir pas joués, annulés et forfaits compris ; vide si leur lecture échoue. */
  readonly scheduledMatches: readonly ScheduledMatch[];
  /** Une lecture a échoué : le module se masque, il ne dit pas que la saison est vide. */
  readonly seasonUnread: boolean;
  readonly leagueUnread: boolean;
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

/** La ligue en cours que suit l'accueil : la plus récente s'il y en a deux ; null s'il n'y en a pas. */
export const followedLeague = (
  editions: readonly HomeEdition[],
  today: string,
): HomeEdition | null =>
  editions
    .filter(({ type }) => leagueDivision(type) !== null)
    .filter((edition) => editionStatus(edition, today) === 'ongoing')
    .toSorted(compareLatestFirst)[0] ?? null;

/** Le meilleur joueur de la saison sur une mesure, et sa valeur. */
export interface SeasonRecord {
  readonly kind: 'kda' | 'eventMvps' | 'winrate' | 'rise';
  /** Null pour un joueur archivé : il n'a plus de page. */
  readonly playerId: string | null;
  readonly nickname: string;
  readonly value: number;
}

/**
 * Les records de la saison (glossaire). Le KDA, le winrate et la hausse demandent le minimum de
 * parties du classement ; à égalité, le mieux classé. Les titres de MVP de
 * soirée n'ont pas de minimum (`mostTitledMvp`). Un record que personne ne tient manque.
 */
export function seasonRecords(
  players: readonly HomePlayer[],
  mostEventMvps: MostEventMvps | null,
): readonly SeasonRecord[] {
  const byId = new Map(players.map((player) => [player.playerId, player]));
  const ranked = rankLeaderboard(players).flatMap(({ playerId }) => byId.get(playerId) ?? []);
  const record = (
    kind: SeasonRecord['kind'],
    valueOf: (player: HomePlayer) => number,
  ): SeasonRecord[] => {
    const value = Math.max(...ranked.map(valueOf));
    const holder = ranked.find((player) => valueOf(player) === value);
    if (holder === undefined || value <= 0) return [];
    return [{ kind, playerId: holder.playerId, nickname: holder.nickname, value }];
  };
  const eventMvps: SeasonRecord[] =
    mostEventMvps === null
      ? []
      : [
          {
            kind: 'eventMvps',
            playerId: mostEventMvps.archived ? null : mostEventMvps.playerId,
            nickname: mostEventMvps.nickname,
            value: mostEventMvps.titles,
          },
        ];
  return [
    ...record('kda', ({ kda }) => kda),
    ...eventMvps,
    ...record('winrate', ({ winrate }) => winrate),
    ...record('rise', ratingDelta),
  ];
}

/** La communauté en chiffres (glossaire), dans la saison active. */
export interface CommunityFigures {
  readonly players: number;
  readonly editions: number;
  readonly matches: number;
  /** Les joueurs de chaque palier, du plus haut au plus bas ; un palier vide manque. */
  readonly tiers: readonly { readonly tier: Tier; readonly count: number }[];
}

export function communityFigures(
  players: readonly HomePlayer[],
  playedEditions: readonly PlayedEdition[],
): CommunityFigures {
  const shown = players.filter(({ archived }) => !archived);
  return {
    players: shown.length,
    editions: playedEditions.length,
    matches: playedEditions.reduce((sum, { matchCount }) => sum + matchCount, 0),
    tiers: TIER_RANGES.toReversed()
      .map(({ tier }) => ({ tier, count: shown.filter((p) => p.tier === tier).length }))
      .filter(({ count }) => count > 0),
  };
}
