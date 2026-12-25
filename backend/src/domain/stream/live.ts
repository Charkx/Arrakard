/** Une chaîne en direct (glossaire), d'après Twitch. */
export interface LiveStream {
  /** Le nom de la chaîne (`login`). */
  readonly channel: string;
  /** Le titre de la diffusion, écrit par celui qui diffuse ; il peut être vide. */
  readonly title: string;
}

/** Les chaînes suivies en direct, dans l'ordre des chaînes suivies : l'accueil montre la première. */
export const liveInOrder = (
  followed: readonly string[],
  live: readonly LiveStream[],
): readonly LiveStream[] =>
  followed.flatMap((login) => live.find(({ channel }) => channel === login) ?? []);
