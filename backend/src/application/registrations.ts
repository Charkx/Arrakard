import type { DesiredRole } from '../domain/index.ts';

/** L'inscription d'un compte Discord à une édition (glossaire). */
export interface Registration {
  readonly editionId: string;
  readonly discordUserId: string;
  /** Son nom Discord, même avec une carte liée : la liste publique montre alors la carte. */
  readonly pseudo: string;
  readonly role: DesiredRole;
}

/** Lit et écrit les inscriptions aux éditions d'une organisation (ADR 0054). */
export interface RegistrationRepository {
  /** Combien d'inscrits compte cette édition. */
  count(organizationId: string, editionId: string): Promise<number>;
  /** Ce compte Discord y est-il inscrit ? */
  isRegistered(organizationId: string, editionId: string, discordUserId: string): Promise<boolean>;
  /** L'inscrit ; s'il l'est déjà, remplace son pseudo et son rôle. */
  save(organizationId: string, registration: Registration): Promise<void>;
  /** Retire l'inscription de ce compte. */
  remove(organizationId: string, editionId: string, discordUserId: string): Promise<void>;
  /** Retire cette inscription de cette édition ; faux si elle n'y est pas. */
  removeById(organizationId: string, editionId: string, registrationId: string): Promise<boolean>;
}
