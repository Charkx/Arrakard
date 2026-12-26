import { DESIRED_ROLES, type DesiredRole, type EditionStatusFacts } from '@arrakis/backend/domain';
import { sortRegistered, type RegisteredPlayer } from '../../shared/registration/registration.ts';
import type { EditionForm } from './edition-form.ts';
import type { EditionMatch } from './edition-matches.ts';

/** Un inscrit tel que l'admin le lit (`admin_registrations`) : celui de la liste publique, sans son équipe. */
export interface AdminRegistration extends Omit<RegisteredPlayer, 'teamTag'> {
  /** Ce que la commande `removeRegistration` désigne ; jamais public (ADR 0054). */
  readonly registrationId: string;
}

/**
 * Cet inscrit, dont l'inscription n'existe plus, est-il revenu dans la liste relue ?
 * Se réinscrire donne un nouvel identifiant : seule une inscription absente de
 * `before` peut être la sienne. Deux cartes se comparent entre elles ; sinon, le nom.
 */
export const isBack = (
  gone: AdminRegistration,
  before: readonly AdminRegistration[],
  after: readonly AdminRegistration[],
): boolean =>
  after.some(
    (r) =>
      !before.some((b) => b.registrationId === r.registrationId) &&
      (gone.playerId !== null && r.playerId !== null
        ? r.playerId === gone.playerId
        : r.nickname === gone.nickname),
  );

/** Les inscrits par rôle souhaité, dans l'ordre des rôles ; un rôle que personne ne veut est omis. */
export function byDesiredRole(
  registrations: readonly AdminRegistration[],
): { readonly role: DesiredRole; readonly registrations: readonly AdminRegistration[] }[] {
  return DESIRED_ROLES.map((role) => ({
    role,
    registrations: sortRegistered(registrations.filter((r) => r.role === role)),
  })).filter((group) => group.registrations.length > 0);
}

/** Les faits dont le domaine tire si les inscriptions sont ouvertes, et si l'on peut encore retirer un inscrit. */
export const registrationFacts = (
  { type, date, closedAt }: NonNullable<EditionForm['edition']>,
  seasonClosed: boolean,
  matches: readonly EditionMatch[],
): EditionStatusFacts => ({
  type,
  date,
  closedAt,
  seasonClosed,
  hasPublishedResults: matches.some((m) => !m.draft),
  hasPublishedFinal: matches.some((m) => !m.draft && m.isFinal),
});
