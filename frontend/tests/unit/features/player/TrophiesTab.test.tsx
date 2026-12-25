import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlayerPageData } from '#src/features/player/player.ts';
import { aProfile, openSite } from '#support/render.tsx';
import { aBadge, aMatch } from '#support/site-data.ts';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const openTrophies = async (data: Partial<PlayerPageData>) => {
  openSite('/player/p-lanterne?tab=trophies', {
    players: { 'p-lanterne': { profile: aProfile(), matches: [], ...data } },
  });
  await screen.findByRole('tab', { name: 'Trophées', selected: true });
  return within(screen.getByRole('tabpanel'));
};

describe('l’onglet Trophées', () => {
  it('montre un badge, combien de fois il est gagné, comment, et ses éditions datées', async () => {
    const tab = await openTrophies({
      badges: [
        aBadge(),
        aBadge({
          count: 2,
          editionId: 'e-2',
          editionName: 'Tournoi de Noël',
          editionDate: '2026-12-20',
        }),
      ],
    });

    expect(tab.getByRole('heading', { level: 3 }).textContent).toBe('Bourreau ×3');
    expect(tab.getByText('Le plus de kills de la soirée.')).toBeDefined();
    const origins = within(tab.getByRole('list', { name: 'D’où vient « Bourreau »' }));
    expect(origins.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Tournoi de Noël 20 déc. 2026 · ×2',
      'IH #1 20 nov. 2026',
    ]);
    expect(origins.getByRole('link', { name: 'Tournoi de Noël' }).getAttribute('href')).toBe(
      '/event/e-2',
    );
  });

  it('range les badges par rareté, sans rareté vide, et sans ×1', async () => {
    const tab = await openTrophies({
      badges: [aBadge({ kind: 'lan' }), aBadge({ kind: 'attendee' }), aBadge({ kind: 'champion' })],
    });

    expect(tab.getAllByRole('heading').map((h) => h.textContent)).toEqual([
      'Légendaire',
      'Champion',
      'Rare',
      'En LAN',
      'Commun',
      'Présent',
    ]);
  });

  it('montre les trois éditions les plus récentes, et replie les autres', async () => {
    const tab = await openTrophies({
      badges: [1, 2, 3, 4, 5].map((n) =>
        aBadge({
          editionId: `e-${String(n)}`,
          editionName: `IH #${String(n)}`,
          editionDate: `2026-11-0${String(n)}`,
        }),
      ),
    });

    const folded = tab.getByText('2 autres éditions').closest('details');
    expect(folded?.open).toBe(false);
    expect([...(folded?.querySelectorAll('a') ?? [])].map((a) => a.textContent)).toEqual([
      'IH #2',
      'IH #1',
    ]);
  });

  it('dit comment gagner les badges qui manquent', async () => {
    const tab = await openTrophies({ badges: [aBadge()] });

    const missing = tab.getByText('Les 28 autres badges, et comment les gagner');
    expect(missing.closest('details')?.textContent).toContain('Participer à 10 éditions.');
    expect(missing.closest('details')?.textContent).not.toContain('Bourreau');
  });

  it('dit une fois par liste d’où viennent les badges « de la soirée »', async () => {
    const note = /ne se gagnent que dans une In House ou un tournoi/;
    const own = await openTrophies({ badges: [aBadge()] });

    const [first, second, ...others] = own.getAllByText(note);
    expect(first?.closest('details')).toBeNull();
    expect(second?.closest('details')).not.toBeNull();
    expect(others).toEqual([]);

    cleanup();
    const none = await openTrophies({ badges: [] });
    expect(none.getAllByText(note)).toHaveLength(1);
  });

  it('sans badge, le dit et explique comment en gagner', async () => {
    const tab = await openTrophies({ badges: [] });

    expect(tab.getByText('Aucun badge pour l’instant')).toBeDefined();
    expect(tab.getByText('Le plus de kills de la soirée.')).toBeDefined();
    expect(tab.getByText('Participer à une édition.')).toBeDefined();
  });

  it.each([
    ['la base en ligne n’a pas la vue', {}],
    ['le recalcul n’a pas encore eu lieu', { badges: [], matches: [aMatch()] }],
  ])('ne prétend pas que le joueur n’en a aucun quand %s', async (_case, data) => {
    const tab = await openTrophies(data);

    expect(tab.getByText(/Les trophées ne sont pas disponibles/)).toBeDefined();
    expect(tab.queryByText('Aucun badge pour l’instant')).toBeNull();
  });
});
