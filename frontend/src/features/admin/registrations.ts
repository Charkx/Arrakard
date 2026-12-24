import {
  DESIRED_ROLES,
  type DesiredRole,
  type RegistrationFacts,
  type Tier,
} from '@arrakis/backend/domain';
import { sortRegistered } from '../../shared/registration/registration.ts';
import type { EditionForm } from './edition-form.ts';
import type { EditionMatch } from './edition-matches.ts';

/** Un inscrit tel que l'admin le lit (`admin_registrations`) : sa carte, ou son nom Discord sans carte. */
export interface AdminRegistration {
  /** Ce que la commande `removeRegistration` désigne ; jamais public (ADR 0054). */
  readonly registrationId: string;
  /** Null sans carte liée. */
  readonly playerId: string | null;
  readonly nickname: string;
  readonly role: DesiredRole;
  /** Sa note et son palier de la saison active, ou null. */
  readonly rating: number | null;
  readonly tier: Tier | null;
}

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
): RegistrationFacts => ({
  type,
  date,
  closedAt,
  seasonClosed,
  hasPublishedResults: matches.some((m) => !m.draft),
  hasPublishedFinal: matches.some((m) => !m.draft && m.isFinal),
});
