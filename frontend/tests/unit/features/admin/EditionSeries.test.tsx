import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandFailed } from '#src/data/admin-source.ts';
import { adminAuth, anEditionMatch, servingMatches } from '#support/edition-matches.ts';
import { press } from '#support/press.ts';
import { openSite } from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const SERIES = { id: 's-1', round: null, matchday: 4, bestOf: 3 } as const;
const ongoing = () => servingMatches([anEditionMatch({ series: SERIES })]);
const NAME = 'Changer la série Journée 4 : Noxus contre Ionia';

async function openSeries(admin: ReturnType<typeof servingMatches>) {
  openSite('/admin/editions/e-1', { auth: adminAuth, admin });
  const button = await screen.findByRole('button', { name: NAME });
  press(button);
  return within(screen.getByRole('form', { name: 'Changer la série' }));
}

describe('les séries d’une édition, dans l’espace admin', () => {
  it('se listent avec leur place, leur format, leur score et leurs matchs', async () => {
    openSite('/admin/editions/e-1', { auth: adminAuth, admin: ongoing() });

    const row = within(await screen.findByRole('list', { name: 'Séries' })).getByRole('listitem');

    expect(row.textContent).toContain('Journée 4 · BO3');
    expect(row.textContent).toContain('Noxus 0–1 Ionia');
    expect(row.textContent).toContain('Match 1');
  });

  it('ne s’affichent pas quand aucune n’est saisie', async () => {
    openSite('/admin/editions/e-1', { auth: adminAuth, admin: servingMatches() });

    await screen.findByRole('list', { name: 'Matchs' });

    expect(screen.queryByRole('list', { name: 'Séries' })).toBeNull();
  });

  it('changent de format, à la version lue', async () => {
    const admin = ongoing();
    const form = await openSeries(admin);

    fireEvent.change(form.getByLabelText('Format'), { target: { value: '5' } });
    press(form.getByRole('button', { name: 'Enregistrer la série' }));

    const done = await screen.findByText('Série corrigée.');
    expect(admin.correctSeries).toHaveBeenCalledWith('e-1', 3, 's-1', {
      round: null,
      matchday: 4,
      bestOf: 5,
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(done);
    });
  });

  it('changent de tour, au format que le serveur donne à ce tour', async () => {
    const admin = ongoing();
    const form = await openSeries(admin);

    fireEvent.change(form.getByLabelText('Tour'), { target: { value: 'grandFinal' } });
    press(form.getByRole('button', { name: 'Enregistrer la série' }));

    await screen.findByText('Série corrigée.');
    expect(admin.correctSeries).toHaveBeenCalledWith('e-1', 3, 's-1', {
      round: 'grandFinal',
      matchday: null,
    });
  });

  it('un refus se lit, et le formulaire garde le choix', async () => {
    const admin = ongoing();
    admin.correctSeries.mockRejectedValue(new CommandFailed('Trop de manches.', 'conflict'));
    const form = await openSeries(admin);

    fireEvent.change(form.getByLabelText('Format'), { target: { value: '5' } });
    press(form.getByRole('button', { name: 'Enregistrer la série' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Trop de manches.');
    expect(form.getByLabelText<HTMLSelectElement>('Format').value).toBe('5');
  });

  it('« Annuler » rend le focus au bouton', async () => {
    const form = await openSeries(ongoing());

    press(form.getByRole('button', { name: 'Annuler' }));

    expect(document.activeElement).toBe(screen.getByRole('button', { name: NAME }));
  });
});
