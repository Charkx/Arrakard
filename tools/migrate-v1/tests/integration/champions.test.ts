import { LOCAL_DATABASE_URL } from '@arrakis/backend/infrastructure';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { checkChampions } from '#src/champions.ts';
import { loadPlan } from '#src/load.ts';
import { planMigration } from '#src/plan.ts';
import { readPlayedChampions } from '#src/read-champions.ts';
import { fingerprint, removeOrganization } from '#support/db.ts';
import { demoBackupCopy } from '#support/demo-backup.ts';

/** Le contrôle des champions, sur la base locale, dans une organisation à lui. */
const ORGANIZATION = { slug: 'essai-champions', name: 'Essai des champions' };

const sql = postgres(LOCAL_DATABASE_URL, { onnotice: () => undefined });

beforeAll(async () => {
  await removeOrganization(sql, ORGANIZATION.slug);
  // Une copie : la base locale peut déjà contenir la démonstration d'origine.
  await loadPlan(sql, planMigration(demoBackupCopy(3)), ORGANIZATION, { replace: true });
});

afterAll(async () => {
  await removeOrganization(sql, ORGANIZATION.slug);
  await sql.end();
});

describe('contrôler les champions de la base locale', () => {
  it('la communauté inventée ne joue que des champions du jeu', async () => {
    const check = checkChampions(await readPlayedChampions(sql, ORGANIZATION.slug));

    expect(check.total).toBeGreaterThan(0);
    expect(check).toMatchObject({ respelled: [], unknown: [] });
  });

  it('dit où est un champion inconnu, sans rien modifier', async () => {
    const [place] = await sql<
      { edition: string; matchNumber: number; role: string; side: string }[]
    >`
      with broken as (
        update performances set champion = 'Garenn'
        where (match_id, line, side) = (
          select p.match_id, p.line, p.side from performances p
          join organizations o on o.id = p.organization_id
          where o.slug = ${ORGANIZATION.slug} limit 1)
        returning match_id, role, side)
      select e.name as edition, m.match_number as "matchNumber", b.role, b.side
      from broken b join matches m on m.id = b.match_id join editions e on e.id = m.edition_id`;
    const before = await fingerprint(sql, ORGANIZATION.slug);

    const { unknown } = checkChampions(await readPlayedChampions(sql, ORGANIZATION.slug));

    expect(unknown).toEqual([{ champion: 'Garenn', places: [{ champion: 'Garenn', ...place }] }]);
    expect(await fingerprint(sql, ORGANIZATION.slug)).toBe(before);
  });

  it('refuse une organisation inconnue, au lieu de dire que tout va bien', async () => {
    await expect(readPlayedChampions(sql, 'nulle-part')).rejects.toThrow('nulle-part');
  });
});
