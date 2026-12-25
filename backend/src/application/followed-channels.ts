/** Les chaînes Twitch qu'une organisation suit : une liste ordonnée de noms, sans doublon. */
export interface FollowedChannelRepository {
  /** Les noms, dans l'ordre choisi par les admins. */
  list(organizationId: string): Promise<readonly string[]>;
  /** Remplace toute la liste par celle-ci, dans cet ordre. */
  replaceAll(organizationId: string, logins: readonly string[]): Promise<void>;
}

/** Ce que le serveur demande à Twitch sur une chaîne. */
export interface ChannelDirectory {
  /** Une chaîne porte-t-elle ce nom ? Échoue (`twitch_unavailable`) si Twitch ne peut pas le dire. */
  exists(login: string): Promise<boolean>;
}
