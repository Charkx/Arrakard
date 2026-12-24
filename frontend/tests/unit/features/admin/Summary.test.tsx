import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ADMIN_ACCOUNT,
  DRAFT_CLOSED,
  DRAFT_INHOUSE,
  DRAFT_LEAGUE,
  editionList,
  servingDrafts,
} from '#support/draft-editions.tsx';
import { openSite } from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('la case « À publier »', () => {
  it('liste les éditions en brouillon avec leur date, et choisit la plus récente qui se publie', async () => {
    openSite('/admin', {
      auth: ADMIN_ACCOUNT,
      admin: servingDrafts([
        DRAFT_LEAGUE,
        DRAFT_CLOSED,
        { ...DRAFT_LEAGUE, editionId: 'e-ligue-2', date: '2026-11-27' },
        DRAFT_INHOUSE,
      ]),
    });

    await screen.findByRole('region', { name: 'À publier' });
    expect([...editionList().options].map((o) => o.text)).toEqual([
      'Coupe des Dunes · 20/12/2026 · saison clôturée',
      'IH #6 · 18/12/2026',
      'Ligue D1 #4 · 04/12/2026',
      'Ligue D1 #4 · 27/11/2026',
    ]);
    expect(editionList().value).toBe('e-ih');
  });

  it('avec une seule édition en brouillon, montre son nom sans liste', async () => {
    openSite('/admin', {
      auth: ADMIN_ACCOUNT,
      admin: servingDrafts([DRAFT_INHOUSE, { ...DRAFT_LEAGUE, draftCount: 0 }]),
    });

    const card = await screen.findByRole('region', { name: 'À publier' });
    expect(within(card).getByText('IH #6')).toBeTruthy();
    expect(within(card).queryByRole('combobox')).toBeNull();
  });

  it('dit pourquoi, sans liste, quand la seule édition en brouillon est d’une saison clôturée', async () => {
    openSite('/admin', { auth: ADMIN_ACCOUNT, admin: servingDrafts([DRAFT_CLOSED]) });

    const card = await screen.findByRole('region', { name: 'À publier' });
    expect(within(card).getByText('Coupe des Dunes')).toBeTruthy();
    expect(within(card).getByText(/^Saison 2 est clôturée/)).toBeTruthy();
    expect(within(card).queryByRole('combobox')).toBeNull();
  });
});
