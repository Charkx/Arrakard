import { playsSeries, type TeamFact } from '@arrakis/backend/domain';
import type { AdminSource } from '../../data/admin-source.ts';
import type { EditionForm } from './edition-form.ts';

/**
 * Les équipes permanentes, pour reconnaître une affiche écrite autrement (ADR 0068). Null si
 * l'édition ne se joue pas en séries, ou si la base en ligne ne les connaît pas encore.
 */
export async function readSeriesTeams(
  admin: AdminSource,
  { edition, knowsSeries }: Pick<EditionForm, 'edition' | 'knowsSeries'>,
): Promise<readonly TeamFact[] | null> {
  if (!knowsSeries || edition === null || !playsSeries(edition.type)) return null;
  // Sans elles, une équipe se reconnaît encore à son texte.
  return admin.importDirectory().then(
    ({ teams }) => teams,
    () => [],
  );
}
