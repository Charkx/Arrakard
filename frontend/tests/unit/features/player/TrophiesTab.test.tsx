import { BADGE_KINDS } from '@arrakis/backend/domain';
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
  /** Les badges gagnés, tels qu'ils se lisent dans la grille. */
  const gridOf = (tab: Awaited<ReturnType<typeof openTrophies>>) =>
    within(tab.getByRole('list', { name: 'Ses trophées' }))
      .getAllByRole('listitem')
      .map((li) => li.textContent);

  it('range les badges du plus rare au plus commun, avec leur rareté et combien de fois', async () => {
    const tab = await openTrophies({
      badges: [
        aBadge({ kind: 'attendee', count: 2 }),
        aBadge({ kind: 'lan' }),
        aBadge({ kind: 'champion' }),
      ],
    });

    expect(tab.getByRole('heading', { name: 'Ses trophées · 3 sur 29' })).toBeDefined();
    expect(gridOf(tab)).toEqual([
      'Champion Légendaireune fois',
      'En LAN Rareune fois',
      'Présent Commun× 2',
    ]);
  });

  it('dit d’où vient un badge : sa règle, et ses éditions datées', async () => {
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

    const fold = tab.getByText('D’où viennent ces badges').closest('details');
    expect(fold?.open).toBe(false);
    expect(fold?.textContent).toContain('Le plus de kills de la soirée.');
    const origins = [...(fold?.querySelectorAll('.pp-origins li') ?? [])];
    expect(origins.map((li) => li.textContent)).toEqual([
      'Tournoi de Noël 20 déc. 2026 · ×2',
      'IH #1 20 nov. 2026',
    ]);
    expect(origins[0]?.querySelector('a')?.getAttribute('href')).toBe('/event/e-2');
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

  it('montre en gris les badges à gagner, chacun avec sa rareté et sa règle', async () => {
    const tab = await openTrophies({ badges: [aBadge()] });

    const fold = tab.getByText('28 badges encore à gagner').closest('details');
    expect(fold?.open).toBe(false);
    const missing = [...(fold?.querySelectorAll('.pp-how li') ?? [])];
    expect(missing).toHaveLength(28);
    expect(missing[0]?.textContent).toBe(
      'Vainqueur IH LégendaireFinir 1er du classement de soirée.',
    );
    expect(missing.at(-1)?.textContent).toBe('Présent CommunParticiper à une édition.');
    expect(missing.every((li) => li.querySelector('.ak-badge--missing'))).toBe(true);
    expect(fold?.textContent).not.toContain('Bourreau');
    expect(fold?.textContent).toContain('ne se gagnent que dans une In House ou un tournoi');
  });

  it('quand il les a tous, n’en annonce aucun à gagner', async () => {
    const tab = await openTrophies({ badges: BADGE_KINDS.map((kind) => aBadge({ kind })) });

    expect(tab.getByRole('heading', { name: 'Ses trophées · 29 sur 29' })).toBeDefined();
    expect(tab.queryByText(/encore à gagner/)).toBeNull();
  });

  it('sans badge, le dit et ouvre la liste de ceux à gagner', async () => {
    const tab = await openTrophies({ badges: [] });

    expect(tab.getByText('Aucun badge pour l’instant')).toBeDefined();
    expect(tab.getByText('29 badges encore à gagner').closest('details')?.open).toBe(true);
    expect(tab.queryByText('D’où viennent ces badges')).toBeNull();
  });

  it('se lit aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    openSite('/player/p-lanterne?tab=trophies', {
      players: { 'p-lanterne': { profile: aProfile(), matches: [], badges: [aBadge()] } },
    });

    expect(await screen.findByRole('heading', { name: 'Trophies · 1 of 29' })).toBeDefined();
    expect(screen.getByText('28 badges left to win')).toBeDefined();
    expect(screen.getByText('Where these badges come from')).toBeDefined();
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
