/**
 * Liste les champions déjà en base que la règle de la saisie refuserait (ADR 0071), sans rien
 * modifier : la lecture se fait dans une transaction en lecture seule.
 *
 *   pnpm --filter @arrakis/migrate-v1 champions [--organization=arrakis-essai]
 *
 * La base lue est la base locale de Supabase, ou celle de la variable DATABASE_URL. Sa sortie
 * nomme les éditions et les places, jamais les joueurs.
 */
import { LOCAL_DATABASE_URL } from '@arrakis/backend/infrastructure';
import { checkChampions, formatChampions } from './champions.ts';
import { readPlayedChampions } from './read-champions.ts';
import { PRODUCTION_SLUG } from './rekey.ts';
import { openDatabase } from './target.ts';

const OPTION = '--organization=';
const args = process.argv.slice(2);
if (args.length > 1 || args.some((arg) => !arg.startsWith(OPTION))) {
  console.error('Usage : champions [--organization=arrakis-essai]');
  process.exit(1);
}
const slug = args[0]?.slice(OPTION.length) ?? PRODUCTION_SLUG;

const open = () => {
  try {
    return openDatabase(process.env.DATABASE_URL ?? LOCAL_DATABASE_URL);
  } catch (refusal) {
    console.error(refusal instanceof Error ? refusal.message : refusal);
    process.exit(1);
  }
};

const { sql, host } = open();
try {
  const played = await readPlayedChampions(sql, slug);
  // L'hôte d'abord : sans DATABASE_URL, c'est la base locale qui a été lue.
  console.log(`## Champions de ${slug}, dans ${host}\n`);
  console.log(formatChampions(checkChampions(played)));
} catch (failure) {
  console.error(failure instanceof Error ? failure.message : failure);
  process.exitCode = 1;
} finally {
  await sql.end();
}
