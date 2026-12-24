import type { CardBackground, CardTitle, Career, RiotAccount } from '../domain/index.ts';

/** Ce qu'un joueur change de sa personnalisation : ce qui est absent ne bouge pas. */
export interface CustomizationChange {
  /** null retire le titre. */
  readonly title?: CardTitle | null | undefined;
  /** null remet le fond du palier. */
  readonly background?: CardBackground | null | undefined;
  /** Toute la liste des comptes, qui remplace la précédente. */
  readonly riotAccounts?: readonly RiotAccount[] | undefined;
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
  /** Écrit ces changements, et eux seuls. */
  customize(organizationId: string, playerId: string, change: CustomizationChange): Promise<void>;
}
