import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Link, MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '#src/App.tsx';
import { DataProvider } from '#src/data/DataContext.tsx';
import { CommandFailed, type AdminSource } from '#src/data/admin-source.ts';
import { I18nProvider } from '#src/shared/i18n/i18n.tsx';
import { adminAuth, anEditionMatch, league, servingMatches } from '#support/edition-matches.ts';
import { inMemorySource, openSite } from '#support/render.tsx';
import { press } from '#support/press.ts';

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
/** La ligue relue à cette version, avec ce MVP. */
const atVersion = (version: number, eventMvpPlayerId: string | null) => {
  const form = league('s-3', eventMvpPlayerId);
  return { ...form, edition: form.edition && { ...form.edition, version } };
};
const mvpSelect = () => screen.findByRole<HTMLSelectElement>('combobox', { name: 'MVP de soirée' });
const choose = async (playerId: string) => {
  fireEvent.change(await mvpSelect(), { target: { value: playerId } });
};
const saveButton = () =>
  screen.getByRole<HTMLButtonElement>('button', { name: 'Enregistrer le MVP' });

const published = anEditionMatch();
/** Un match publié, sans Joueur 0. */
const withoutPlayer0 = {
  ...published,
  performances: published.performances.filter((p) => p.playerId !== 'p-0'),
};

describe('le MVP de soirée d’une édition publiée, dans l’espace admin', () => {
  it('propose les joueurs des matchs publiés, ou aucun', async () => {
    // Joueur 0 ne joue que le brouillon.
    openEdition(servingMatches([withoutPlayer0, anEditionMatch({ matchId: 'm-2', draft: true })]));

    const options = within(await mvpSelect()).getAllByRole('option');

    expect(options.map((o) => o.textContent)).toEqual([
      'Pas de MVP',
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `Joueur ${String(n)}`),
    ]);
  });

  it('montre le MVP actuel, sans rien à enregistrer', async () => {
    openEdition(servingMatches(undefined, league('s-3', 'p-4')));

    expect((await mvpSelect()).value).toBe('p-4');
    expect(saveButton().getAttribute('aria-disabled')).toBe('true');
  });

  it('montre un MVP de la v1 sans match publié', async () => {
    openEdition(servingMatches([withoutPlayer0], league('s-3', 'p-0')));

    expect((await mvpSelect()).value).toBe('p-0');
  });

  it('retire un MVP de la v1 sans match publié', async () => {
    const admin = servingMatches([withoutPlayer0], league('s-3', 'p-0'));
    openEdition(admin);

    await choose('');
    fireEvent.click(saveButton());

    await waitFor(() => {
      expect(admin.changeEventMvp).toHaveBeenCalledWith('e-1', 3, null);
    });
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

  it('n’annonce plus le MVP enregistré quand supprimer un match lui a retiré son titre', async () => {
    const admin = servingMatches();
    openEdition(admin);
    await choose('p-7');
    admin.editionForm.mockResolvedValue(atVersion(4, 'p-7'));
    fireEvent.click(saveButton());
    await waitFor(() => {
      expect(admin.editionForm).toHaveBeenCalledTimes(2);
    });
    expect(screen.getByText('MVP de soirée enregistré.')).toBeTruthy();

    admin.editionForm.mockResolvedValue(atVersion(5, null));
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer le match 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Oui, supprimer' }));

    await waitFor(() => {
      expect(screen.queryByText('MVP de soirée enregistré.')).toBeNull();
    });
    expect((await mvpSelect()).value).toBe('');
  });

  it('« Pas de MVP » retire le titre', async () => {
    const admin = servingMatches(undefined, league('s-3', 'p-4'));
    openEdition(admin);

    await choose('');
    fireEvent.click(saveButton());

    expect(await screen.findByText('MVP de soirée retiré.')).toBeTruthy();
    expect(admin.changeEventMvp).toHaveBeenCalledWith('e-1', 3, null);
  });

  it('avertit dans une saison clôturée', async () => {
    openEdition(servingMatches(undefined, league('s-2')));

    await mvpSelect();

    expect(screen.getByText(/classement des joueurs va bouger, pas les notes/)).toBeTruthy();
  });

  it('avertit pour une In House en parlant du classement de soirée', async () => {
    const form = league('s-2');
    const inhouse = {
      ...form,
      edition: form.edition && { ...form.edition, type: 'inhouse' as const },
    };
    openEdition(servingMatches(undefined, inhouse));

    await mvpSelect();

    expect(screen.getByText(/classement de soirée va bouger, pas les notes/)).toBeTruthy();
  });

  it('n’avertit pas dans une saison ouverte', async () => {
    openEdition(servingMatches());

    await mvpSelect();

    expect(screen.queryByText(/va bouger, pas les notes/)).toBeNull();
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

  it('un nouveau choix efface le refus du précédent', async () => {
    const admin = servingMatches();
    admin.changeEventMvp.mockRejectedValue(new CommandFailed('Joueur refusé.', 'conflict'));
    openEdition(admin);
    await choose('p-7');
    fireEvent.click(saveButton());
    await screen.findByRole('alert');

    await choose('p-2');

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('repart de zéro en passant à une autre édition, même à la même version', async () => {
    const admin = servingMatches();
    render(
      <MemoryRouter initialEntries={['/admin/editions/e-1']}>
        <I18nProvider>
          <DataProvider source={inMemorySource({})} auth={adminAuth} admin={admin}>
            <App />
            <Link to="/admin/editions/e-2">Autre édition</Link>
          </DataProvider>
        </I18nProvider>
      </MemoryRouter>,
    );
    await choose('p-7');
    fireEvent.click(saveButton());
    await screen.findByText('MVP de soirée enregistré.');

    fireEvent.click(screen.getByRole('link', { name: 'Autre édition' }));
    await waitFor(() => {
      expect(admin.editionMatches).toHaveBeenCalledWith('e-2');
    });

    expect((await mvpSelect()).value).toBe('');
    expect(screen.queryByText('MVP de soirée enregistré.')).toBeNull();
    await choose('p-7');
    expect(saveButton().getAttribute('aria-disabled')).toBe('false');
  });

  it('une version périmée montre le MVP qu’un autre admin a choisi, pas l’ancien choix', async () => {
    const admin = servingMatches();
    admin.changeEventMvp.mockRejectedValue(new CommandFailed('Périmée.', 'stale_version'));
    openEdition(admin);
    await choose('p-7');
    admin.editionForm.mockResolvedValue(atVersion(4, 'p-2'));

    fireEvent.click(saveButton());

    expect(await screen.findByText(/Un autre admin a modifié cette édition/)).toBeTruthy();
    // Le message paraît avant la fin de la relecture.
    await waitFor(async () => {
      expect((await mvpSelect()).value).toBe('p-2');
    });
    expect(saveButton().getAttribute('aria-disabled')).toBe('true');
  });

  it('ne se renvoie pas tant que l’édition n’est pas relue', async () => {
    const admin = servingMatches();
    openEdition(admin);
    await choose('p-7');
    admin.editionForm.mockReturnValue(new Promise(() => undefined));

    fireEvent.click(saveButton());

    expect(await screen.findByText('MVP de soirée enregistré.')).toBeTruthy();
    expect(saveButton().getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(saveButton());
    expect(admin.changeEventMvp).toHaveBeenCalledOnce();
  });

  it('garde le focus sur le bouton une fois le MVP enregistré', async () => {
    openEdition(servingMatches());
    await choose('p-7');

    press(saveButton());

    await screen.findByText('MVP de soirée enregistré.');
    expect(document.activeElement).toBe(saveButton());
  });
});
