import { BADGE_KINDS } from '@arrakis/backend/domain';
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LineupPlayer, PlayerPageData } from '#src/features/player/player.ts';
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
  openSite('/player/p-lanterne', {
    players: { 'p-lanterne': { profile: aProfile(), matches: [], ...data } },
  });
  return within(await screen.findByRole('region', { name: 'Trophées et rencontres' }));
};

const aLine = (playerId: string, side: 'A' | 'B'): LineupPlayer => ({
  matchId: 'm-1',
  side,
  playerId,
  nickname: playerId,
  team: side,
  role: 'JGL',
  result: side === 'A' ? 'win' : 'loss',
});
/** Un match avec Hauban, contre Cabestan. */
const MET = {
  matches: [aMatch()],
  story: {
    titles: [],
    lineups: [aLine('p-lanterne', 'A'), aLine('Hauban', 'A'), aLine('Cabestan', 'B')],
  },
};
/** Les blocs côte à côte, par leur titre. */
const blocks = (section: Awaited<ReturnType<typeof openTrophies>>) =>
  section.getAllByRole('region').map((block) => block.querySelector('h3')?.textContent);

describe('la section « Trophées et rencontres »', () => {
  /** Les badges gagnés, tels qu'ils se lisent dans la grille. */
  const gridOf = (section: Awaited<ReturnType<typeof openTrophies>>) =>
    within(section.getByRole('list', { name: 'Ses trophées' }))
      .getAllByRole('listitem')
      .map((li) => li.textContent);

  it('range les badges du plus rare au plus commun, avec leur rareté et combien de fois', async () => {
    const section = await openTrophies({
      badges: [
        aBadge({ kind: 'attendee', count: 2 }),
        aBadge({ kind: 'lan' }),
        aBadge({ kind: 'champion' }),
      ],
    });

    expect(section.getByRole('heading', { name: 'Ses trophées · 3 sur 29' })).toBeDefined();
    expect(gridOf(section)).toEqual([
      'Champion Légendaireune fois',
      'En LAN Rareune fois',
      'Présent Commun× 2',
    ]);
  });

  it('dit d’où vient un badge : sa règle, et ses éditions datées', async () => {
    const section = await openTrophies({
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

    const fold = section.getByText('D’où viennent ces badges').closest('details');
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
    const section = await openTrophies({
      badges: [1, 2, 3, 4, 5].map((n) =>
        aBadge({
          editionId: `e-${String(n)}`,
          editionName: `IH #${String(n)}`,
          editionDate: `2026-11-0${String(n)}`,
        }),
      ),
    });

    const folded = section.getByText('2 autres éditions').closest('details');
    expect(folded?.open).toBe(false);
    expect([...(folded?.querySelectorAll('a') ?? [])].map((a) => a.textContent)).toEqual([
      'IH #2',
      'IH #1',
    ]);
  });

  it('montre en gris les badges à gagner, chacun avec sa rareté et sa règle', async () => {
    const section = await openTrophies({ badges: [aBadge()] });

    const fold = section.getByText('28 badges encore à gagner').closest('details');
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
    const section = await openTrophies({ badges: BADGE_KINDS.map((kind) => aBadge({ kind })) });

    expect(section.getByRole('heading', { name: 'Ses trophées · 29 sur 29' })).toBeDefined();
    expect(section.queryByText(/encore à gagner/)).toBeNull();
  });

  it('sans badge, le dit et ouvre la liste de ceux à gagner', async () => {
    const section = await openTrophies({ badges: [] });

    expect(section.getByText('Aucun badge pour l’instant')).toBeDefined();
    expect(section.getByText('29 badges encore à gagner').closest('details')?.open).toBe(true);
    expect(section.queryByText('D’où viennent ces badges')).toBeNull();
  });

  it('n’a que les trophées quand ses matchs n’ont pas pu être lus', async () => {
    const section = await openTrophies({ badges: [aBadge()], matches: [aMatch()] });

    expect(blocks(section)).toEqual(['Ses trophées · 1 sur 29']);
    expect(section.queryByText(/partie/)).toBeNull();
    expect(section.queryByRole('button')).toBeNull();
  });

  it('range à côté des trophées ceux qu’il a croisés, chacun avec son bouton sur téléphone', async () => {
    const section = await openTrophies({ badges: [aBadge()], ...MET });

    expect(blocks(section)).toEqual(['Ses trophées · 1 sur 29', 'À ses côtés', 'En face']);
    expect(section.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Trophées',
      'Avec',
      'Contre',
    ]);
  });

  it('ne montre pas « En face » à qui n’a eu personne à son rôle en face', async () => {
    const { matches, story } = MET;
    const lineups = story.lineups.filter(({ side }) => side === 'A');
    const section = await openTrophies({
      badges: [aBadge()],
      matches,
      story: { titles: [], lineups },
    });

    expect(blocks(section)).toEqual(['Ses trophées · 1 sur 29', 'À ses côtés']);
  });

  it('garde les rencontres quand les trophées ne se lisent pas', async () => {
    const section = await openTrophies(MET);

    expect(blocks(section)).toEqual(['Ses trophées', 'À ses côtés', 'En face']);
    expect(section.getByText(/Les trophées ne sont pas disponibles/)).toBeDefined();
  });

  it('donne plus de place aux trophées, sauf à qui n’a joué que quelques parties', async () => {
    const isWide = () => document.querySelector('.pp-trophies .pp-deck--wide-first') !== null;
    await openTrophies({ badges: [aBadge()], ...MET });
    expect(isWide()).toBe(false);

    cleanup();
    const matches = [1, 2, 3, 4, 5].map((n) => aMatch({ matchId: `m-${String(n)}` }));
    await openTrophies({ badges: [aBadge()], ...MET, matches });
    expect(isWide()).toBe(true);
  });

  it('se lit aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    openSite('/player/p-lanterne', {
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
    const section = await openTrophies(data);

    expect(section.getByText(/Les trophées ne sont pas disponibles/)).toBeDefined();
    expect(section.queryByText('Aucun badge pour l’instant')).toBeNull();
  });
});
