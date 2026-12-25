/** Une chaîne en direct (glossaire), d'après Twitch. */
export interface LiveStream {
  /** Le nom de la chaîne (`login`). */
  readonly channel: string;
  /** Le titre de la diffusion, écrit par celui qui diffuse ; il peut être vide. */
  readonly title: string;
}

/** La chaîne que montre l'accueil : la première en direct, dans l'ordre des chaînes suivies. */
export function firstLive(
  followed: readonly string[],
  live: readonly LiveStream[],
): LiveStream | null {
  for (const login of followed) {
    const stream = live.find(({ channel }) => channel === login);
    if (stream) return stream;
  }
  return null;
}
