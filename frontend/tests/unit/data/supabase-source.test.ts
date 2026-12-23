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
