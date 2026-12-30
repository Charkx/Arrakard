import { LOCAL_DATABASE_URL } from '@arrakis/backend/infrastructure';
import postgres from 'postgres';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { loadPlan } from '#src/load.ts';
import { moveLogos } from '#src/move-logos.ts';
import { planMigration } from '#src/plan.ts';
import { removeOrganization } from '#support/db.ts';
import { demoBackupCopy } from '#support/demo-backup.ts';

/** La reprise des logos, sur la base locale, avec des images inventées et un faux stockage. */
const ORGANIZATION = { slug: 'essai-logos', name: 'Essai des logos' };
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAAA';
const SVG = `data:image/svg+xml;base64,${btoa('<svg/>')}`;

const sql = postgres(LOCAL_DATABASE_URL, { onnotice: () => undefined });

/** Un stockage qui retient chaque dépôt. */
function storage() {
  const puts: string[] = [];
  return {
    puts,
    files: {
      nameFor: (teamId: string) => Promise.resolve(`${teamId}/${'a'.repeat(32)}.png`),
      put(file: string) {
        puts.push(file);
        return Promise.resolve();
      },
    },
  };
}

const logos = () => sql<{ tag: string; logo_url: string | null; logo_file: string | null }[]>`
  select tag, logo_url, logo_file from teams t
  join organizations o on o.id = t.organization_id
  where o.slug = ${ORGANIZATION.slug} order by tag`;

beforeEach(async () => {
  await removeOrganization(sql, ORGANIZATION.slug);
  // Une copie : la base locale peut déjà contenir la démonstration d'origine.
  const backup = demoBackupCopy(5);
  await loadPlan(
    sql,
    planMigration({
      ...backup,
      teams: backup.teams.map((team, i) => ({ ...team, logo_url: [PNG, SVG][i] ?? null })),
    }),
    ORGANIZATION,
    { replace: true },
  );
});

afterAll(async () => {
  await removeOrganization(sql, ORGANIZATION.slug);
  await sql.end();
});

describe('reprendre les logos de la v1', () => {
  it('à blanc, dit ce qui serait repris sans rien écrire', async () => {
    const before = await logos();

    const results = await moveLogos(sql, ORGANIZATION.slug, null);

    expect(results.filter(({ kind }) => kind === 'move')).toHaveLength(1);
    expect(results.filter(({ kind }) => kind === 'refused')).toHaveLength(1);
    expect(await logos()).toEqual(before);
  });

  it('dépose l’image, la nomme sur l’équipe et vide l’ancienne colonne', async () => {
    const { files, puts } = storage();

    await moveLogos(sql, ORGANIZATION.slug, files);

    expect(puts).toHaveLength(1);
    const rows = await logos();
    expect(rows.filter(({ logo_file }) => logo_file !== null)).toMatchObject([
      { logo_url: null, logo_file: puts[0] },
    ]);
    // Le SVG reste où il était : l'admin enverra une image.
    expect(rows.filter(({ logo_url }) => logo_url !== null)).toMatchObject([
      { logo_url: SVG, logo_file: null },
    ]);
  });

  it('se rejoue sans rien déposer de plus', async () => {
    await moveLogos(sql, ORGANIZATION.slug, storage().files);
    const before = await logos();
    const { files, puts } = storage();

    const results = await moveLogos(sql, ORGANIZATION.slug, files);

    expect(puts).toEqual([]);
    expect(results.filter(({ kind }) => kind === 'kept')).toHaveLength(1);
    expect(await logos()).toEqual(before);
  });

  it('garde le logo qu’un admin a donné entre-temps, et ne l’annonce pas comme repris', async () => {
    const { files } = storage();
    const given = async (teamId: string) => {
      const file = `${teamId}/${'b'.repeat(32)}.webp`;
      await sql`update teams set logo_file = ${file} where id = ${teamId}`;
      return file;
    };
    let adminFile = '';

    const results = await moveLogos(sql, ORGANIZATION.slug, {
      ...files,
      async put(file: string) {
        adminFile = await given(file.split('/')[0] ?? '');
      },
    });

    expect(results.filter(({ kind }) => kind === 'move')).toEqual([]);
    expect(results.filter(({ kind }) => kind === 'kept')).toHaveLength(1);
    expect((await logos()).filter(({ logo_file }) => logo_file !== null)).toMatchObject([
      { logo_url: null, logo_file: adminFile },
    ]);
  });

  it('oublie le logo de la v1 d’une équipe qui a déjà le sien : retiré, il ne reviendra pas', async () => {
    await sql`
      update teams set logo_file = id::text || '/' || repeat('b', 32) || '.webp'
      where logo_url = ${PNG}
        and organization_id = (select id from organizations where slug = ${ORGANIZATION.slug})`;

    await moveLogos(sql, ORGANIZATION.slug, null);
    expect((await logos()).some(({ logo_url }) => logo_url === PNG)).toBe(true);
    await moveLogos(sql, ORGANIZATION.slug, storage().files);

    expect((await logos()).some(({ logo_url }) => logo_url === PNG)).toBe(false);
  });

  it('refuse une organisation inconnue', async () => {
    await expect(moveLogos(sql, 'nulle-part', null)).rejects.toThrow('nulle-part');
  });
});
