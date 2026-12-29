/**
 * Ajoute les publications qui manquent aux éditions de la v1 (ADR 0045), puis recalcule. Par
 * défaut, un essai à blanc : il dit ce qui serait ajouté, sans rien écrire.
 *
 *   pnpm --filter @arrakis/migrate-v1 publications [--organization=arrakis-essai] [--write] [--confirm-hosted]
 *
 * La base visée est la base locale de Supabase, ou celle de la variable DATABASE_URL. Écrire dans
 * une base hébergée exige aussi --confirm-hosted. La marche à suivre est dans
 * docs/operations/mise-en-ligne.md.
 */
import { LOCAL_DATABASE_URL } from '@arrakis/backend/infrastructure';
import postgres from 'postgres';
import { backfillPublications } from './backfill-publications.ts';
import { BACKFILL_USAGE, formatBackfill, parseBackfillArgs } from './backfill.ts';
import { assertTargetAllowed } from './target.ts';

const args = parseBackfillArgs(process.argv.slice(2));
if (!args) {
  console.error(BACKFILL_USAGE);
  process.exit(1);
}
const { slug, write, confirmHosted } = args;

const databaseUrl = process.env.DATABASE_URL ?? LOCAL_DATABASE_URL;
try {
  if (write) assertTargetAllowed(databaseUrl, confirmHosted);
} catch (refusal) {
  console.error(refusal instanceof Error ? refusal.message : refusal);
  process.exit(1);
}

const sql = postgres(databaseUrl, { onnotice: () => undefined });
try {
  // L'hôte d'abord : sans DATABASE_URL, c'est la base locale qui est visée.
  console.log(`## Publications de ${slug}, dans ${new URL(databaseUrl).hostname}\n`);
  const backfill = await backfillPublications(sql, slug, { write });
  console.log(`${formatBackfill(backfill)}\n`);
  if (!write) console.log('Essai à blanc : rien n’a été écrit.');
  else if (backfill.missing.length > 0) console.log('C’est écrit, et tout est recalculé.');
} catch (failure) {
  console.error(failure instanceof Error ? failure.message : failure);
  if (write) console.error('\nTout est annulé : rien n’a été écrit.');
  process.exitCode = 1;
} finally {
  await sql.end();
}
