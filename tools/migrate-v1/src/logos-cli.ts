/**
 * Reprend les logos de la v1 (ADR 0079). Par défaut, un essai à blanc : il dit quels logos
 * seraient repris, sans rien écrire.
 *
 *   pnpm --filter @arrakis/migrate-v1 logos [--organization=arrakis-essai] [--write] [--confirm-hosted]
 *
 * La base visée est la base locale de Supabase, ou celle de la variable DATABASE_URL. Écrire
 * demande aussi SUPABASE_SERVICE_ROLE_KEY, la clé du stockage. La marche à suivre est dans
 * docs/operations/reprendre-les-logos.md.
 */
import { LOCAL_DATABASE_URL, storedTeamLogos } from '@arrakis/backend/infrastructure';
import { parseBackfillArgs } from './backfill.ts';
import { formatLogos, storageUrlOf } from './logos.ts';
import { moveLogos } from './move-logos.ts';
import { assertTargetAllowed, openDatabase } from './target.ts';

const args = parseBackfillArgs(process.argv.slice(2));
if (!args) {
  console.error('Usage : logos [--organization=arrakis-essai] [--write] [--confirm-hosted]');
  process.exit(1);
}
const { slug, write, confirmHosted } = args;

const databaseUrl = process.env.DATABASE_URL ?? LOCAL_DATABASE_URL;

function storage() {
  assertTargetAllowed(databaseUrl, confirmHosted);
  const supabaseUrl = storageUrlOf(databaseUrl);
  if (supabaseUrl === null) {
    throw new Error(
      'Pour écrire, DATABASE_URL doit être l’adresse « Session pooler » du projet en ligne : la base locale n’a pas de stockage.',
    );
  }
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) throw new Error('Variable SUPABASE_SERVICE_ROLE_KEY manquante.');
  return storedTeamLogos({ supabaseUrl, serviceKey });
}

const open = () => {
  try {
    return { files: write ? storage() : null, ...openDatabase(databaseUrl) };
  } catch (refusal) {
    console.error(refusal instanceof Error ? refusal.message : refusal);
    process.exit(1);
  }
};

const { sql, host, files } = open();
try {
  // L'hôte d'abord : sans DATABASE_URL, c'est la base locale qui est visée.
  console.log(`## Logos de ${slug}, dans ${host}\n`);
  console.log(`${formatLogos(await moveLogos(sql, slug, files), { written: write })}\n`);
  console.log(write ? 'C’est fait.' : 'Essai à blanc : rien n’a été écrit.');
} catch (failure) {
  console.error(failure instanceof Error ? failure.message : failure);
  if (write) {
    console.error('\nArrêté en route. Les logos déjà repris le restent : relance la même ligne.');
  }
  process.exitCode = 1;
} finally {
  await sql.end();
}
