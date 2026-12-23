import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandFailed, type AdminSource } from '#src/data/admin-source.ts';
import { adminAuth, anEditionMatch, league, servingMatches } from '#support/edition-matches.ts';
import { openSite } from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const openEdition = (admin: AdminSource) =>
  openSite('/admin/editions/e-1', { auth: adminAuth, admin });
const mvpSelect = () => screen.findByRole<HTMLSelectElement>('combobox', { name: 'MVP de soirée' });
const choose = async (playerId: string) => {
  fireEvent.change(await mvpSelect(), { target: { value: playerId } });
};
const saveButton = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: 'Enregistrer le MVP' });

describe('le MVP de soirée d’une édition publiée, dans l’espace admin', () => {
  it('propose les joueurs des matchs publiés, ou aucun', async () => {
    // Joueur 0 ne joue que le brouillon.
    const published = anEditionMatch();
    const withoutPlayer0 = {
      ...published,
      performances: published.performances.filter((p) => p.playerId !== 'p-0'),
    };
    openEdition(servingMatches([withoutPlayer0, anEditionMatch({ matchId: 'm-2', draft: true })]));

    const options = within(await mvpSelect()).getAllByRole('option');

    expect(options.map((o) => o.textContent)).toEqual([
      'Pas de MVP',
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `Joueur ${String(n)}`),
    ]);
  });

  it('montre le MVP actuel, et n’enregistre que s’il change', async () => {
    openEdition(servingMatches(undefined, league('s-3', 'p-4')));

    expect((await mvpSelect()).value).toBe('p-4');
    expect(saveButton().disabled).toBe(true);
    await choose('p-7');

    expect(saveButton().disabled).toBe(false);
  });

  it('enregistre le MVP choisi, à la version lue, puis relit l’édition', async () => {
    const admin = servingMatches();
    openEdition(admin);

    await choose('p-7');
    fireEvent.click(saveButton());

    expect(await screen.findByText('MVP de soirée enregistré.')).toBeTruthy();
    expect(admin.changeEventMvp).toHaveBeenCalledWith('e-1', 3, 'p-7');
    await waitFor(() => {
      expect(admin.editionForm).toHaveBeenCalledTimes(2);
    });
  });

  it('« Pas de MVP » retire le titre', async () => {
    const admin = servingMatches(undefined, league('s-3', 'p-4'));
    openEdition(admin);

    await choose('');
    fireEvent.click(saveButton());

    expect(await screen.findByText('MVP de soirée retiré.')).toBeTruthy();
    expect(admin.changeEventMvp).toHaveBeenCalledWith('e-1', 3, null);
  });

  it('avertit dans une saison clôturée, et seulement là', async () => {
    openEdition(servingMatches(undefined, league('s-2')));
    await mvpSelect();
    expect(screen.getByText(/classement de soirée va bouger, pas les notes/)).toBeTruthy();
    cleanup();

    openEdition(servingMatches());
    await mvpSelect();
    expect(screen.queryByText(/classement de soirée va bouger/)).toBeNull();
  });

  it('n’apparaît pas tant que rien n’est publié', async () => {
    openEdition(servingMatches([anEditionMatch({ draft: true })]));

    await screen.findByRole('heading', { name: 'Matchs' });

    expect(screen.queryByRole('combobox', { name: 'MVP de soirée' })).toBeNull();
  });

  it('montre le refus du serveur', async () => {
    const admin = servingMatches();
    admin.changeEventMvp.mockRejectedValue(new CommandFailed('Joueur refusé.', 'conflict'));
    openEdition(admin);

    await choose('p-7');
    fireEvent.click(saveButton());

    expect((await screen.findByRole('alert')).textContent).toContain('Joueur refusé.');
  });

  it('une version périmée relit l’édition et le dit', async () => {
    const admin = servingMatches();
    admin.changeEventMvp.mockRejectedValue(new CommandFailed('Périmée.', 'stale_version'));
    openEdition(admin);

    await choose('p-7');
    fireEvent.click(saveButton());

    await waitFor(() => {
      expect(admin.editionForm).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText(/Un autre admin a modifié cette édition/)).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('enregistrer l’édition n’envoie pas son MVP', async () => {
    const updateEdition = vi.fn<AdminSource['updateEdition']>(() => Promise.resolve());
    openEdition({ ...servingMatches(undefined, league('s-3', 'p-4')), updateEdition });
    await screen.findByLabelText('Nom');

    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(updateEdition.mock.calls[0]?.[2]).not.toHaveProperty('eventMvpPlayerId');
  });
});
