import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandFailed, type AdminSource } from '#src/data/admin-source.ts';
import type { AdminScheduledMatch, ScheduledForm } from '#src/features/admin/scheduled.ts';
import { adminAuth, league, servingMatches } from '#support/edition-matches.ts';
import { openSite } from '#support/render.tsx';
import { aScheduledMatch } from '#support/site-data.ts';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-15T12:00:00Z') });
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

const scheduled = (overrides: Partial<AdminScheduledMatch> = {}): AdminScheduledMatch => ({
  ...aScheduledMatch(),
  played: false,
  ...overrides,
});

/** La « Ligue D2 #1 », à la version 3 : ces matchs à venir, deux équipes de D2 et une de D1. */
function serving(
  matches: readonly AdminScheduledMatch[] = [scheduled()],
  {
    form = league(),
    ...change
  }: Partial<ScheduledForm> & { form?: ReturnType<typeof league> } = {},
) {
  return {
    ...servingMatches([], form),
    scheduledMatches: vi.fn<AdminSource['scheduledMatches']>(() =>
      Promise.resolve({
        matches,
        teams: [
          { id: 't-1', name: 'Les Phares', divisions: ['div2'] },
          { id: 't-2', name: 'Marées', divisions: ['div2'] },
          { id: 't-3', name: 'Brisants', divisions: ['div1'] },
        ],
        ...change,
      }),
    ),
    scheduleMatch: vi.fn<AdminSource['scheduleMatch']>(() => Promise.resolve()),
    correctScheduledMatch: vi.fn<AdminSource['correctScheduledMatch']>(() => Promise.resolve()),
    deleteScheduledMatch: vi.fn<AdminSource['deleteScheduledMatch']>(() => Promise.resolve()),
  } satisfies AdminSource;
}

const openEdition = (admin: AdminSource) =>
  openSite('/admin/editions/e-1', { auth: adminAuth, admin });
const entry = (name = 'Saisir un match à venir') => screen.findByRole('form', { name });
const fill = (form: HTMLElement, label: string, value: string) => {
  fireEvent.change(within(form).getByLabelText(label), { target: { value } });
};
const CORRECT = 'Corriger Les Phares contre Marées, journée 3';
const DELETE = 'Supprimer Les Phares contre Marées, journée 3';

describe('les matchs à venir d’une ligue, dans l’espace admin', () => {
  it('les liste du plus proche au plus lointain, à l’heure de Paris, et dit lesquels sont joués', async () => {
    openEdition(
      serving([
        scheduled(),
        scheduled({
          scheduledMatchId: 'sm-0',
          matchday: 2,
          startsAt: '2026-12-11T19:30:00.000Z',
          played: true,
        }),
      ]),
    );

    const rows = within(await screen.findByRole('list', { name: 'Matchs à venir' })).getAllByRole(
      'listitem',
    );
    expect(rows.map((row) => row.querySelector('.admin-draft-phase')?.textContent)).toEqual([
      'J2 · ven. 11 déc., 20:30 · Joué',
      'J3 · ven. 18 déc., 21:00',
    ]);
  });

  it('montre le vrai tag de chaque équipe sur son écu', async () => {
    openEdition(serving());

    const row = within(await screen.findByRole('list', { name: 'Matchs à venir' })).getByRole(
      'listitem',
    );

    expect([...row.querySelectorAll('.ak-crest')].map((crest) => crest.textContent)).toEqual([
      'PHA',
      'MAR',
    ]);
  });

  it('en ajoute un : journée, deux équipes de la division, jour et heure', async () => {
    const admin = serving([]);
    openEdition(admin);
    const form = await entry();
    const choices = within(form).getByLabelText('Équipe A').querySelectorAll('option');
    expect([...choices].map((option) => option.textContent)).toEqual([
      'Choisir…',
      'Les Phares',
      'Marées',
    ]);

    fill(form, 'Journée', '4');
    fill(form, 'Équipe A', 't-1');
    fill(form, 'Équipe B', 't-2');
    fill(form, 'Jour', '2026-12-20');
    fill(form, 'Heure (Paris)', '20:30');
    fireEvent.submit(form);

    expect(await screen.findByText('Match à venir ajouté.')).toBeTruthy();
    expect(admin.scheduleMatch).toHaveBeenCalledWith('e-1', 3, {
      matchday: 4,
      teamIds: ['t-1', 't-2'],
      date: '2026-12-20',
      time: '20:30',
    });
    await waitFor(() => {
      expect(admin.scheduledMatches).toHaveBeenCalledTimes(2);
    });
  });

  it('n’envoie pas une équipe contre elle-même', async () => {
    const admin = serving([]);
    openEdition(admin);
    const form = await entry();

    fill(form, 'Équipe A', 't-1');
    fill(form, 'Équipe B', 't-1');
    fireEvent.submit(form);

    expect(screen.getByRole('alert').textContent).toBe('Choisissez deux équipes différentes.');
    expect(admin.scheduleMatch).not.toHaveBeenCalled();
  });

  it('en corrige un, à partir de ce qui est saisi', async () => {
    const admin = serving();
    openEdition(admin);

    fireEvent.click(await screen.findByRole('button', { name: CORRECT }));
    const form = await entry('Corriger le match à venir');
    expect(document.activeElement).toBe(form);
    fill(form, 'Heure (Paris)', '20:00');
    fireEvent.submit(form);

    expect(await screen.findByText('Match à venir corrigé.')).toBeTruthy();
    expect(admin.correctScheduledMatch).toHaveBeenCalledWith('e-1', 3, 'sm-1', {
      matchday: 3,
      teamIds: ['t-1', 't-2'],
      date: '2026-12-18',
      time: '20:00',
    });
    expect(await entry()).toBeTruthy();
  });

  it('« Annuler » laisse la correction, et rend le focus au bouton', async () => {
    const admin = serving();
    openEdition(admin);

    fireEvent.click(await screen.findByRole('button', { name: CORRECT }));
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(await entry()).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: CORRECT }));
    expect(admin.correctScheduledMatch).not.toHaveBeenCalled();
  });

  it('en supprime un après confirmation', async () => {
    const admin = serving();
    openEdition(admin);

    fireEvent.click(await screen.findByRole('button', { name: DELETE }));
    expect(admin.deleteScheduledMatch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Oui, supprimer' }));

    expect(await screen.findByText('Match à venir supprimé.')).toBeTruthy();
    expect(admin.deleteScheduledMatch).toHaveBeenCalledWith('e-1', 3, 'sm-1');
  });

  it('un match à venir déjà joué se corrige, mais ne se supprime pas', async () => {
    openEdition(serving([scheduled({ played: true })]));

    expect(await screen.findByRole('button', { name: CORRECT })).toBeTruthy();
    expect(screen.queryByRole('button', { name: DELETE })).toBeNull();
  });

  it('dans une saison clôturée, on ne peut que supprimer', async () => {
    openEdition(serving([scheduled()], { form: league('s-2') }));

    expect(await screen.findByRole('button', { name: DELETE })).toBeTruthy();
    expect(screen.queryByRole('button', { name: CORRECT })).toBeNull();
    expect(screen.queryByRole('form', { name: 'Saisir un match à venir' })).toBeNull();
  });

  it('dit qu’il manque des équipes dans la division', async () => {
    openEdition(serving([], { teams: [] }));

    expect(await screen.findByText(/au moins deux équipes/)).toBeTruthy();
  });

  it('montre le refus du serveur', async () => {
    const admin = serving();
    admin.deleteScheduledMatch.mockRejectedValue(new CommandFailed('Déjà joué.', 'conflict'));
    openEdition(admin);

    fireEvent.click(await screen.findByRole('button', { name: DELETE }));
    fireEvent.click(screen.getByRole('button', { name: 'Oui, supprimer' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Déjà joué.');
  });

  it('relit l’édition si elle a changé entre-temps', async () => {
    const admin = serving();
    admin.deleteScheduledMatch.mockRejectedValue(new CommandFailed('Périmée.', 'stale_version'));
    openEdition(admin);

    fireEvent.click(await screen.findByRole('button', { name: DELETE }));
    fireEvent.click(screen.getByRole('button', { name: 'Oui, supprimer' }));

    await waitFor(() => {
      expect(admin.editionForm).toHaveBeenCalledTimes(2);
    });
    expect(screen.queryByRole('button', { name: 'Oui, supprimer' })).toBeNull();
  });

  it('n’a pas de panneau tant que la base en ligne n’a pas la vue', async () => {
    openEdition({ ...serving(), scheduledMatches: () => Promise.resolve(null) });

    await screen.findByLabelText('Nom');
    expect(screen.queryByRole('heading', { name: 'Matchs à venir' })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('une lecture en panne se dit, sans empêcher de modifier l’édition', async () => {
    openEdition({ ...serving(), scheduledMatches: () => Promise.reject(new Error('panne')) });

    expect(await screen.findByLabelText('Nom')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('matchs à venir');
  });

  it('n’existe pas hors d’une ligue', async () => {
    const form = league();
    if (form.edition === null) throw new Error('Une édition est attendue.');
    const admin = serving([], { form: { ...form, edition: { ...form.edition, type: 'inhouse' } } });
    openEdition(admin);

    await screen.findByLabelText('Nom');
    expect(admin.scheduledMatches).not.toHaveBeenCalled();
    expect(screen.queryByRole('heading', { name: 'Matchs à venir' })).toBeNull();
  });
});
