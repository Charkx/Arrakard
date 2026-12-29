/** Le rôle d'un utilisateur dans une organisation (ADR 0008). */
export type MemberRole = 'admin' | 'member';

/** Le serveur Discord d'une organisation, et le rôle qui y fait un admin (ADR 0008). */
export interface DiscordConfig {
  readonly guildId: string;
  readonly adminRoleId: string;
}

/** Les adhésions : qui est admin ou membre de quelle organisation (ADR 0008). */
export interface MembershipRepository {
  /**
   * Est-il admin de l'organisation ? Un rôle admin non revérifié depuis 7
   * jours ne compte plus (ADR 0030).
   */
  isAdmin(organizationId: string, userId: string): Promise<boolean>;
  /**
   * A-t-il une adhésion, membre ou admin ? Un rôle admin trop ancien compte
   * encore ici : il ne donne que les droits d'un membre.
   */
  isMember(organizationId: string, userId: string): Promise<boolean>;
  /** Donne ce rôle, vérifié à cette date ISO ; `null` retire l'adhésion. */
  setRole(
    organizationId: string,
    userId: string,
    role: MemberRole | null,
    syncedAt: string,
  ): Promise<void>;
}

/** Un compte Discord : son identifiant et le nom qu'il affiche. */
export interface DiscordAccount {
  readonly id: string;
  readonly name: string;
}

/** La photo d'un compte Discord : son adresse chez Discord, ou null si la connexion n'en a pas donné. */
export interface DiscordAvatar {
  readonly discordUserId: string;
  readonly url: string | null;
}

/** Les comptes avec lesquels un utilisateur s'est connecté (Supabase Auth). */
export interface IdentityRepository {
  /** Son identifiant Discord, ou `undefined` s'il ne s'est pas connecté avec Discord. */
  discordUserId(userId: string): Promise<string | undefined>;
  /** Son compte Discord, ou `undefined` s'il n'en a pas ou si on n'en connaît pas le nom. */
  discordAccount(userId: string): Promise<DiscordAccount | undefined>;
  /** Son identifiant Discord et l'adresse de sa photo telle que la connexion l'a reçue (ADR 0075). */
  discordAvatar(userId: string): Promise<DiscordAvatar | undefined>;
}
