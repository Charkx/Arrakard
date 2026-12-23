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
