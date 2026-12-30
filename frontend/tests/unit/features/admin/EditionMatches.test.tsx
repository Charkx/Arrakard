import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandFailed, type AdminSource } from '#src/data/admin-source.ts';
import { adminAuth, league, servingMatches } from '#support/edition-matches.ts';
import { openSite } from '#support/render.tsx';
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
const deleteButton = (n: number) =>
  screen.findByRole('button', { name: `Supprimer le match ${String(n)}` });

describe('les matchs d’une édition, dans l’espace admin', () => {
  it('liste les matchs publiés et en brouillon, avec leur vainqueur', async () => {
    openEdition(servingMatches());

    const rows = within(await screen.findByRole('list', { name: 'Matchs' })).getAllByRole(
      'listitem',
    );

    expect(rows).toHaveLength(3);
    // Le nom entier se lit : l'écu ne montre que trois lettres.
    expect(rows[0]?.textContent).toContain('Noxus');
    expect(rows[1]?.textContent).toContain('Finale');
    expect(rows[1]?.textContent).not.toContain('Brouillon');
    expect(rows[2]?.textContent).toContain('Brouillon');
  });

  it('montre le logo d’une équipe permanente, même nommée comme une région', async () => {
    const noxus = { id: 't-nox', tag: 'NOX', name: 'Noxus', archived: false };
    openSite('/admin/editions/e-1', {
      auth: adminAuth,
      admin: {
        ...servingMatches(),
        importDirectory: () =>
          Promise.resolve({
            players: [],
            teams: [{ ...noxus, formerTags: [], formerNames: [] }],
          }),
      },
      logos: { 't-nox': '/logo.webp' },
    });

    const [row] = within(await screen.findByRole('list', { name: 'Matchs' })).getAllByRole(
      'listitem',
    );

    await waitFor(() => {
      expect(row?.querySelector('.ak-crest img')?.getAttribute('src')).toBe('/logo.webp');
    });
  });

  it('ne donne pas l’emblème d’une région à une équipe de ligue du même nom', async () => {
    openEdition(servingMatches());

    const list = await screen.findByRole('list', { name: 'Matchs' });

    expect(list.querySelector('.ak-crest svg')).toBeNull();
  });

  it('« Corriger » ouvre la feuille du match', async () => {
    openEdition(servingMatches());

    fireEvent.click(await screen.findByRole('link', { name: 'Corriger le match 1' }));

    expect(screen.getByTestId('address').textContent).toBe('/admin/editions/e-1/match/m-1');
  });

  it('supprime un match après confirmation, à la version lue', async () => {
    const admin = servingMatches();
    openEdition(admin);

    fireEvent.click(await deleteButton(1));
    expect(admin.deleteMatch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Oui, supprimer' }));

    expect(await screen.findByText('Match 1 supprimé.')).toBeTruthy();
    expect(admin.deleteMatch).toHaveBeenCalledWith('e-1', 3, 'm-1');
    // La page relit l'édition juste après avoir affiché le résultat.
    await waitFor(() => {
      expect(admin.editionForm).toHaveBeenCalledTimes(2);
    });
  });

  it('se confirme au clavier : la question prend le focus, Échap le rend au bouton', async () => {
    const admin = servingMatches();
    openEdition(admin);

    fireEvent.click(await deleteButton(1));
    const question = screen.getByText(/^Supprimer le match 1/);
    expect(document.activeElement?.contains(question)).toBe(true);
    fireEvent.keyDown(question, { key: 'Escape' });

    expect(screen.queryByRole('button', { name: 'Oui, supprimer' })).toBeNull();
    expect(document.activeElement).toBe(await deleteButton(1));
    expect(admin.deleteMatch).not.toHaveBeenCalled();
  });

  it('« Annuler » ne supprime rien', async () => {
    const admin = servingMatches();
    openEdition(admin);

    fireEvent.click(await deleteButton(1));
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(screen.queryByRole('button', { name: 'Oui, supprimer' })).toBeNull();
    expect(admin.deleteMatch).not.toHaveBeenCalled();
  });

  it('avertit que supprimer la finale retire le vainqueur, et seulement elle', async () => {
    openEdition(servingMatches());

    fireEvent.click(await deleteButton(1));
    expect(screen.queryByText(/n’aura plus de vainqueur/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer le match 2' }));

    expect(screen.getByText(/n’aura plus de vainqueur/)).toBeTruthy();
  });

  it('avertit que les notes d’une saison clôturée vont bouger, sauf pour un brouillon', async () => {
    openEdition(servingMatches(undefined, league('s-2')));

    fireEvent.click(await deleteButton(1));
    expect(screen.getByText(/notes finales vont bouger/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer le match 3' }));

    expect(screen.queryByText(/notes finales vont bouger/)).toBeNull();
  });

  it('dit que le MVP de soirée a perdu son titre', async () => {
    const admin = servingMatches();
    admin.deleteMatch.mockResolvedValue({ eventMvpRemoved: true });
    openEdition(admin);

    fireEvent.click(await deleteButton(1));
    fireEvent.click(screen.getByRole('button', { name: 'Oui, supprimer' }));

    expect(await screen.findByText(/MVP de soirée.*perd son titre/)).toBeTruthy();
  });

  it('montre le refus du serveur', async () => {
    const admin = servingMatches();
    admin.deleteMatch.mockRejectedValue(new CommandFailed('Match introuvable.', 'not_found'));
    openEdition(admin);

    fireEvent.click(await deleteButton(1));
    fireEvent.click(screen.getByRole('button', { name: 'Oui, supprimer' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Match introuvable.');
  });

  it('une liste illisible n’empêche pas de modifier l’édition', async () => {
    openEdition({
      ...servingMatches(),
      editionMatches: () => Promise.reject(new Error('absente')),
    });

    expect(await screen.findByLabelText('Nom')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('matchs');
  });

  it('une édition sans match n’a pas de liste', async () => {
    openEdition(servingMatches([]));

    await screen.findByLabelText('Nom');
    expect(screen.queryByRole('heading', { name: 'Matchs' })).toBeNull();
  });
});

describe('le focus, une fois un match supprimé', () => {
  const pressDelete = async () => {
    press(await deleteButton(1));
    press(screen.getByRole('button', { name: 'Oui, supprimer' }));
  };

  it('va au message qui le dit', async () => {
    openEdition(servingMatches());

    await pressDelete();

    const done = await screen.findByText('Match 1 supprimé.');
    await waitFor(() => {
      expect(document.activeElement).toBe(done);
    });
  });

  it('reste dans le champ où l’admin écrit déjà autre chose', async () => {
    openEdition(servingMatches());
    await pressDelete();
    const field = screen.getByLabelText('Lieu');
    field.focus();

    await screen.findByText('Match 1 supprimé.');

    expect(document.activeElement).toBe(field);
  });
});
