/** Un nom seul, ou l'adresse d'une chaîne sur twitch.tv, sans page derrière (une vidéo n'est pas une chaîne). */
const NAME = /^[a-z0-9_]{1,25}$/;
const ADDRESS = /^(?:https?:\/\/)?(?:(?:www|m)\.)?twitch\.tv\/([a-z0-9_]{1,25})\/?(?:[?#].*)?$/;

/**
 * Le nom d'une chaîne Twitch, en minuscules, tel que l'admin l'écrit ou le colle depuis
 * l'adresse de la chaîne ; `null` si ce n'est ni l'un ni l'autre. Dit seulement que le nom
 * est bien écrit : savoir si la chaîne existe, c'est à Twitch.
 */
export function channelLogin(text: string): string | null {
  const written = text.trim().toLowerCase();
  if (NAME.test(written)) return written;
  return ADDRESS.exec(written)?.[1] ?? null;
}
