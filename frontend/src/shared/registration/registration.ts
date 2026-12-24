import type { DesiredRole, Tier } from '@arrakis/backend/domain';

/** Un inscrit à une édition (vue `edition_registrations_view`). */
export interface RegisteredPlayer {
  /** Sa carte ; null s'il s'est inscrit avec son nom Discord. */
  readonly playerId: string | null;
  readonly nickname: string;
  readonly role: DesiredRole;
  /** Sa note et son palier de la saison active, ou null. */
  readonly rating: number | null;
  readonly tier: Tier | null;
  readonly teamTag: string | null;
}

/** Ce que l'utilisateur peut faire de son inscription. */
export type MyRegistration =
  | { readonly status: 'loading' }
  | { readonly status: 'signedOut' }
  /** Connecté, mais pas membre du Discord : le serveur refuserait (ADR 0030). */
  | { readonly status: 'notMember' }
  /** La connexion n'est plus valable, alors que la page le croit connecté. */
  | { readonly status: 'expired' }
  /** On n'a pas pu savoir s'il est inscrit : ce n'est pas « pas inscrit ». */
  | { readonly status: 'unavailable' }
  | {
      readonly status: 'ready';
      /** Son rôle souhaité, ou null s'il n'est pas inscrit. */
      readonly role: DesiredRole | null;
      /** Aucune carte n'est liée à son compte. */
      readonly withoutCard: boolean;
    };

/** Pourquoi une action n'a pas abouti. */
export type RegistrationFailure = 'full' | 'notMember' | 'closed' | 'signIn' | 'other';

/** Le texte d'un rôle souhaité : ceux du classement, plus « Peu importe ». */
export const desiredRoleKey = (role: DesiredRole) =>
  role === 'FILL' ? 'registration.anyRole' : (`lb.role.${role}` as const);

/** Ce que les pages montrent et proposent d'une inscription ; une action rend son échec, ou null. */
export interface RegistrationActions {
  readonly signIn: () => Promise<RegistrationFailure | null>;
  readonly register: (role: DesiredRole) => Promise<RegistrationFailure | null>;
  readonly unregister: () => Promise<RegistrationFailure | null>;
}

/** De la plus haute note à la plus basse, puis ceux qui n'en ont pas : cartes d'abord, par nom. */
export function sortRegistered<
  T extends Pick<RegisteredPlayer, 'playerId' | 'nickname' | 'rating'>,
>(players: readonly T[]): T[] {
  return players.toSorted(
    (a, b) =>
      (b.rating ?? -1) - (a.rating ?? -1) ||
      Number(a.playerId === null) - Number(b.playerId === null) ||
      a.nickname.localeCompare(b.nickname, 'fr'),
  );
}
