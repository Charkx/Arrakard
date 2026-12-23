import { afterEach, describe, expect, it, vi } from 'vitest';
import { supabaseSource } from '#src/data/supabase-source.ts';

afterEach(() => {
  vi.unstubAllGlobals();
});

const EDITION_ID = '20000000-0000-4000-8000-000000000001';

/** Une base qui ne connaît qu'une édition, dont `edition_page_view` rend cette ligne. */
function serveEdition(row: Readonly<Record<string, unknown>>) {
  vi.stubGlobal('fetch', (input: string | URL) => {
    const view = new URL(input).pathname.split('/').at(-1);
    const rows =
      view === 'organizations' ? [{ id: 'org-1' }] : view === 'edition_page_view' ? [row] : [];
    return Promise.resolve(Response.json(rows));
  });
}

describe('lire le motif de bannière d’une édition', () => {
  it('donne le motif choisi par l’admin', async () => {
    serveEdition({ edition_id: EDITION_ID, banner_pattern: 'snow' });

    const page = await supabaseSource().loadEdition(EDITION_ID);

    expect(page?.edition.bannerPattern).toBe('snow');
  });

  it('n’en donne aucun tant que la base en ligne n’a pas la colonne', async () => {
    serveEdition({ edition_id: EDITION_ID });

    const page = await supabaseSource().loadEdition(EDITION_ID);

    expect(page?.edition.bannerPattern).toBeNull();
  });
});

describe('lire la liste des événements', () => {
  it('échoue tant que la base en ligne n’a pas la vue : la page le dira', async () => {
    vi.stubGlobal('fetch', (input: string | URL) =>
      Promise.resolve(
        new URL(input).pathname.endsWith('/organizations')
          ? Response.json([{ id: 'org-1' }])
          : Response.json({ code: 'PGRST205', message: 'Vue inconnue' }, { status: 404 }),
      ),
    );

    await expect(supabaseSource().loadEditions()).rejects.toMatchObject({ code: 'PGRST205' });
  });
});
