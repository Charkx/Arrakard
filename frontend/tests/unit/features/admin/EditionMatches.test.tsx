import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandFailed, type AdminSource } from '#src/data/admin-source.ts';
import type { AuthSource } from '#src/data/auth-source.ts';
import type { EditionForm } from '#src/features/admin/edition-form.ts';
import { blankEdition } from '#src/features/admin/edition-form.ts';
import type { EditionMatch } from '#src/features/admin/edition-matches.ts';
import { anEditionMatch } from '#support/edition-matches.ts';
import { openSite, REFUSED } from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const auth: AuthSource = {
  currentUser: () => Promise.resolve({ name: 'Kinox', role: 'admin', adminExpired: false }),
  signIn: () => Promise.resolve(),
  signOut: () => Promise.resolve(),
};

const BLANK: EditionForm = {
  edition: null,
  seasons: [
    { id: 's-3', name: 'Saison 3', status: 'open' },
    { id: 's-2', name: 'Saison 2', status: 'closed' },
  ],
  players: Array.from({ length: 10 }, (_, i) => ({
    id: `p-${String(i)}`,
    nickname: `Joueur ${String(i)}`,
  })),
};

/** La ligue « Ligue D2 #1 », à la version 3, dans cette saison. */
const league = (seasonId = 's-3'): EditionForm => ({
  ...BLANK,
  edition: {
    ...blankEdition('2026-11-27', BLANK),
    name: 'Ligue D2 #1',
    type: 'league_div2',
    seasonId,
    version: 3,
    closedAt: null,
  },
});

const FINAL = anEditionMatch({ matchId: 'm-2', matchNumber: 2, isFinal: true });
const DRAFT = anEditionMatch({ matchId: 'm-3', matchNumber: 3, draft: true });

function serving(
  matches: readonly EditionMatch[] = [anEditionMatch(), FINAL, DRAFT],
  form: EditionForm = league(),
) {
  return {
    ...REFUSED,
    editionForm: vi.fn(() => Promise.resolve(form)),
    editionMatches: vi.fn(() => Promise.resolve([...matches])),
    correctMatch: vi.fn<AdminSource['correctMatch']>(() =>
      Promise.resolve({ eventMvpRemoved: false }),
    ),
    deleteMatch: vi.fn<AdminSource['deleteMatch']>(() =>
      Promise.resolve({ eventMvpRemoved: false }),
    ),
  } satisfies AdminSource;
}

const openEdition = (admin: AdminSource) => openSite('/admin/editions/e-1', { auth, admin });
const openMatch = (admin: AdminSource, matchId = 'm-1') =>
  openSite(`/admin/editions/e-1/match/${matchId}`, { auth, admin });
const deleteButton = (n: number) =>
  screen.findByRole('button', { name: `Supprimer le match ${String(n)}` });

describe('les matchs d’une édition, dans l’espace admin', () => {
  it('liste les matchs publiés et en brouillon, avec leur vainqueur', async () => {
    openEdition(serving());

    const rows = within(await screen.findByRole('list', { name: 'Matchs' })).getAllByRole(
      'listitem',
    );

    expect(rows).toHaveLength(3);
    expect(rows[0]?.textContent).toContain('Noxus');
    expect(rows[1]?.textContent).toContain('Finale');
    expect(rows[1]?.textContent).not.toContain('Brouillon');
    expect(rows[2]?.textContent).toContain('Brouillon');
  });

  it('« Corriger » ouvre la feuille du match', async () => {
    openEdition(serving());

    fireEvent.click(await screen.findByRole('link', { name: 'Corriger le match 1' }));

    expect(screen.getByTestId('address').textContent).toBe('/admin/editions/e-1/match/m-1');
  });

  it('supprime un match après confirmation, à la version lue', async () => {
    const admin = serving();
    openEdition(admin);

    fireEvent.click(await deleteButton(1));
    expect(admin.deleteMatch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Oui, supprimer' }));

    expect(await screen.findByText('Match 1 supprimé.')).toBeTruthy();
    expect(admin.deleteMatch).toHaveBeenCalledWith('e-1', 3, 'm-1');
    expect(admin.editionForm).toHaveBeenCalledTimes(2);
  });

  it('« Annuler » ne supprime rien', async () => {
    const admin = serving();
    openEdition(admin);

    fireEvent.click(await deleteButton(1));
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(screen.queryByRole('button', { name: 'Oui, supprimer' })).toBeNull();
    expect(admin.deleteMatch).not.toHaveBeenCalled();
  });

  it('avertit que supprimer la finale retire le vainqueur, et seulement elle', async () => {
    openEdition(serving());

    fireEvent.click(await deleteButton(1));
    expect(screen.queryByText(/n’aura plus de vainqueur/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer le match 2' }));

    expect(screen.getByText(/n’aura plus de vainqueur/)).toBeTruthy();
  });

  it('avertit que les notes d’une saison clôturée vont bouger, sauf pour un brouillon', async () => {
    openEdition(serving(undefined, league('s-2')));

    fireEvent.click(await deleteButton(1));
    expect(screen.getByText(/saison est clôturée/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer le match 3' }));

    expect(screen.queryByText(/saison est clôturée/)).toBeNull();
  });

  it('dit que le MVP de soirée a perdu son titre', async () => {
    const admin = serving();
    admin.deleteMatch.mockResolvedValue({ eventMvpRemoved: true });
    openEdition(admin);

    fireEvent.click(await deleteButton(1));
    fireEvent.click(screen.getByRole('button', { name: 'Oui, supprimer' }));

    expect(await screen.findByText(/MVP de soirée.*perd son titre/)).toBeTruthy();
  });

  it('montre le refus du serveur', async () => {
    const admin = serving();
    admin.deleteMatch.mockRejectedValue(new CommandFailed('Match introuvable.', 'not_found'));
    openEdition(admin);

    fireEvent.click(await deleteButton(1));
    fireEvent.click(screen.getByRole('button', { name: 'Oui, supprimer' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Match introuvable.');
  });

  it('une liste illisible n’empêche pas de modifier l’édition', async () => {
    openEdition({ ...serving(), editionMatches: () => Promise.reject(new Error('absente')) });

    expect(await screen.findByLabelText('Nom')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('matchs');
  });

  it('une édition sans match n’a pas de liste', async () => {
    openEdition(serving([]));

    await screen.findByLabelText('Nom');
    expect(screen.queryByRole('heading', { name: 'Matchs' })).toBeNull();
  });
});

describe('la correction d’un match', () => {
  it('ouvre la feuille déjà remplie, et envoie la feuille entière', async () => {
    const admin = serving();
    openMatch(admin);

    await screen.findByRole('heading', { level: 1, name: 'Corriger le match 1 · Ligue D2 #1' });
    expect(screen.getByLabelText<HTMLInputElement>('Durée (min:s)').value).toBe('32:10');
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Côté B' }).checked).toBe(true);
    fireEvent.change(screen.getByLabelText('Kills TOP A'), { target: { value: '9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer la correction' }));

    expect(await screen.findByText('Match 1 corrigé.')).toBeTruthy();
    const [editionId, version, matchId, entry] = admin.correctMatch.mock.calls[0] ?? [];
    expect([editionId, version, matchId]).toEqual(['e-1', 3, 'm-1']);
    // Toujours dit : l'oublier retirerait la finale.
    expect(entry).toMatchObject({ durationSeconds: 1930, winner: 'B', isFinal: false });
    expect(entry?.lines[0]?.sides[0]).toMatchObject({ playerId: 'p-0', kills: 9 });
  });

  it('prévient qu’un match publié change les notes aussitôt, mais pas un brouillon', async () => {
    openMatch(serving());
    expect(await screen.findByText(/Ce match est publié/)).toBeTruthy();
    cleanup();

    openMatch(serving(), 'm-3');
    await screen.findByRole('button', { name: 'Enregistrer la correction' });
    expect(screen.queryByText(/Ce match est publié/)).toBeNull();
  });

  it('avertit que les notes d’une saison clôturée vont bouger', async () => {
    openMatch(serving(undefined, league('s-2')));

    expect(await screen.findByText(/saison est clôturée/)).toBeTruthy();
  });

  it('avertit dès que la finale est décochée', async () => {
    openMatch(serving(), 'm-2');

    const final = await screen.findByRole('checkbox', { name: 'C’est la finale' });
    expect(screen.queryByText(/n’aura plus de vainqueur/)).toBeNull();
    fireEvent.click(final);

    expect(screen.getByText(/n’aura plus de vainqueur/)).toBeTruthy();
  });

  it('un match de la v1 sans vainqueur cohérent demande de le choisir', async () => {
    const match = anEditionMatch({ winnerTeam: 'Demacia' });
    const admin = serving([
      { ...match, performances: match.performances.map((p) => ({ ...p, result: 'loss' })) },
    ]);
    openMatch(admin);

    fireEvent.click(await screen.findByRole('button', { name: 'Enregistrer la correction' }));
    expect(screen.getByText('Choisis le côté vainqueur.')).toBeTruthy();
    expect(admin.correctMatch).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('radio', { name: 'Côté A' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer la correction' }));
    await waitFor(() => {
      expect(admin.correctMatch).toHaveBeenCalledOnce();
    });
  });

  it('dit que le MVP de soirée a perdu son titre', async () => {
    const admin = serving();
    admin.correctMatch.mockResolvedValue({ eventMvpRemoved: true });
    openMatch(admin);

    fireEvent.click(await screen.findByRole('button', { name: 'Enregistrer la correction' }));

    expect(await screen.findByText(/MVP de soirée.*perd son titre/)).toBeTruthy();
  });

  it('relit la feuille qu’un autre admin a changée, au lieu de l’écraser', async () => {
    const admin = serving();
    admin.correctMatch.mockRejectedValue(new CommandFailed('Périmée.', 'stale_version'));
    openMatch(admin);
    await screen.findByLabelText('Kills TOP A');
    const form = league();
    admin.editionForm.mockResolvedValue({
      ...form,
      edition: form.edition && { ...form.edition, version: 4 },
    });
    admin.editionMatches.mockResolvedValue([anEditionMatch({ durationSeconds: 2000 })]);

    fireEvent.change(screen.getByLabelText('Kills TOP A'), { target: { value: '9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer la correction' }));

    expect(await screen.findByText(/Un autre admin a modifié cette édition/)).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByLabelText<HTMLInputElement>('Durée (min:s)').value).toBe('33:20');
    });
    expect(screen.getByLabelText<HTMLInputElement>('Kills TOP A').value).toBe('0');
  });

  it('un match supprimé entre-temps le dit', async () => {
    openMatch(serving(), 'm-9');

    expect((await screen.findByRole('alert')).textContent).toContain('Ce match n’existe pas');
  });
});
