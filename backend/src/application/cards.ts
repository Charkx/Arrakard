import type {
  BadgeKind,
  CardBackground,
  CardTitle,
  Career,
  EditionStatusFacts,
  RiotAccount,
} from '../domain/index.ts';

/** Ce qu'un joueur change de sa personnalisation : ce qui est absent ne bouge pas. */
export interface CustomizationChange {
  /** null retire le titre. */
  readonly title?: CardTitle | null | undefined;
  /** null remet le fond du palier. */
  readonly background?: CardBackground | null | undefined;
  /** Les badges de sa carte ; une liste vide lui rend ses plus rares (ADR 0078). */
  readonly badges?: readonly BadgeKind[] | undefined;
  /** Toute la liste des comptes, qui remplace la précédente. */
  readonly riotAccounts?: readonly RiotAccount[] | undefined;
}

/** Un badge que le recalcul a donné à un joueur, et l'édition d'où il vient. */
export interface AwardedBadge {
  readonly kind: BadgeKind;
  readonly edition: Omit<EditionStatusFacts, 'seasonClosed'>;
}

/** Lit la carte d'un joueur et écrit sa personnalisation (ADR 0055). */
export interface CardRepository {
  /**
   * La carte liée à ce compte Discord, et le parcours qui débloque ses options.
   * Un profil fusionné ou archivé n'est plus une carte (ADR 0053).
   */
  ownCard(
    organizationId: string,
    discordUserId: string,
  ): Promise<{ readonly playerId: string; readonly career: Career } | undefined>;
  /** Les badges d'un joueur, ceux d'une édition à venir compris (ADR 0061). */
  awardedBadges(organizationId: string, playerId: string): Promise<readonly AwardedBadge[]>;
  /** Écrit ces changements, et eux seuls. */
  customize(organizationId: string, playerId: string, change: CustomizationChange): Promise<void>;
}
