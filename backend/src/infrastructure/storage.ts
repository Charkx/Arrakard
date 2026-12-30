/** Au-delà, on abandonne : une commande ou une connexion attend. */
const TIMEOUT_MS = 3_000;

export interface StorageAccess {
  readonly supabaseUrl: string;
  /** La clé du serveur, que Supabase donne à chaque Edge Function. Sans elle, le site marche sans image. */
  readonly serviceKey: string | undefined;
}

/** Un espace public de Supabase Storage, par son API : seul le serveur y écrit. */
export function bucket(
  { supabaseUrl, serviceKey }: StorageAccess,
  { name, cacheSeconds }: { readonly name: string; readonly cacheSeconds: number },
  fetchFn: typeof fetch,
) {
  const address = `${supabaseUrl.replace(/\/+$/, '')}/storage/v1/object/${name}`;
  const send = async (
    method: string,
    url: string,
    headers: Readonly<Record<string, string>>,
    body: string | Uint8Array<ArrayBuffer>,
  ) => {
    if (!serviceKey) throw new Error('Variable SUPABASE_SERVICE_ROLE_KEY manquante.');
    const response = await fetchFn(url, {
      method,
      headers: { Authorization: `Bearer ${serviceKey}`, apikey: serviceKey, ...headers },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`Stockage ${name} : ${method} a répondu ${String(response.status)}.`);
    }
  };
  return {
    /** Dépose une image. La déposer deux fois sous le même nom n'est pas une erreur. */
    put: (file: string, type: string, image: Uint8Array<ArrayBuffer>) =>
      send(
        'POST',
        `${address}/${file}`,
        {
          'Content-Type': type,
          'Cache-Control': `max-age=${String(cacheSeconds)}`,
          'x-upsert': 'true',
        },
        image,
      ),
    /** Supprime ces images ; une image déjà absente n'est pas une erreur. */
    remove: (files: readonly string[]) =>
      send(
        'DELETE',
        address,
        { 'Content-Type': 'application/json' },
        JSON.stringify({ prefixes: files }),
      ),
  };
}
