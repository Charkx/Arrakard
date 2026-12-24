/** Ce que Supabase ajoute à l'adresse au retour de Discord, après « ? » ou « # ». */
const RETURN_PARAMS = ['code', 'sb_flow_id', 'error', 'error_code', 'error_description', 'sb'];

/**
 * Cette partie de l'adresse (`?…` ou `#…`) sans ce que le retour de Discord y a
 * mis. Le reste est gardé tel quel.
 */
export function withoutDiscordReturn(part: string): string {
  const params = new URLSearchParams(part.slice(1));
  const added = RETURN_PARAMS.filter((name) => params.has(name));
  if (added.length === 0) return part;
  for (const name of added) params.delete(name);
  const kept = params.toString();
  return kept === '' ? '' : `${part.charAt(0)}${kept}`;
}

/** Discord vient-il de renvoyer le site ici avec un code, donc une connexion à terminer ? */
export function hasDiscordCode(search: string): boolean {
  return new URLSearchParams(search).has('code');
}

/** La page où revenir une fois connecté, le temps de l'aller-retour chez Discord. */
const RETURN_KEY = 'arrakis_return';

/** Une adresse du site : elle commence par un seul « / », et ne mène donc jamais ailleurs. */
const INTERNAL_PATH = /^\/(?![/\\])/;

/** Retient cette page du site avant de partir se connecter. */
export function rememberReturnPath(path: string): void {
  try {
    sessionStorage.setItem(RETURN_KEY, path);
  } catch {
    // Stockage refusé : après la connexion, on restera sur la page de connexion.
  }
}

/** La page retenue, ou null. */
export function returnPath(): string | null {
  try {
    const path = sessionStorage.getItem(RETURN_KEY);
    return path !== null && INTERNAL_PATH.test(path) ? path : null;
  } catch {
    return null;
  }
}

export function forgetReturnPath(): void {
  try {
    sessionStorage.removeItem(RETURN_KEY);
  } catch {
    // Rien n'avait pu être retenu.
  }
}
