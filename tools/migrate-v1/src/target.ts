import postgres, { type Sql } from 'postgres';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Refuse d'écrire dans une base qui n'est pas sur cette machine, sauf
 * confirmation explicite : une base hébergée ne se remplit pas par accident.
 */
export function assertTargetAllowed(databaseUrl: string, confirmHosted: boolean): void {
  if (!URL.canParse(databaseUrl)) return; // `openDatabase` le dira, sans citer l'adresse.
  const { hostname } = new URL(databaseUrl);
  if (LOCAL_HOSTS.has(hostname) || confirmHosted) return;
  throw new Error(
    `La base visée (${hostname}) n’est pas locale. Pour écrire dans une base hébergée, relancer avec --confirm-hosted.`,
  );
}

/**
 * Ouvre la base, avec le nom de son hôte à afficher. Une adresse mal écrite est refusée sans être
 * citée : l'erreur de Node la recopie en entier, mot de passe compris.
 */
export function openDatabase(databaseUrl: string): { readonly sql: Sql; readonly host: string } {
  try {
    const { hostname } = new URL(databaseUrl);
    return { sql: postgres(databaseUrl, { onnotice: () => undefined }), host: hostname };
  } catch {
    throw new Error(
      'L’adresse de connexion est mal écrite. Si le mot de passe contient @ : / # ou %, il faut l’encoder (docs/operations/mise-en-ligne.md, étape 4).',
    );
  }
}
