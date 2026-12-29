import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandFailed, type AdminSource } from '#src/data/admin-source.ts';
import { anEditionMatch, adminAuth, league, servingMatches } from '#support/edition-matches.ts';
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

const openMatch = (admin: AdminSource, matchId = 'm-1') =>
  openSite(`/admin/editions/e-1/match/${matchId}`, { auth: adminAuth, admin });

describe('la correction d’un match', () => {
  it('ouvre la feuille déjà remplie, et envoie la feuille entière', async () => {
    const admin = servingMatches();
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

  it('ne propose pas de tout vider', async () => {
    openMatch(servingMatches());

    await screen.findByRole('button', { name: 'Enregistrer la correction' });

    expect(screen.queryByRole('button', { name: 'Tout vider' })).toBeNull();
  });

  it('prévient qu’un match publié change les notes aussitôt, mais pas un brouillon', async () => {
    openMatch(servingMatches());
    expect(await screen.findByText(/Ce match est publié/)).toBeTruthy();
    cleanup();

    openMatch(servingMatches(), 'm-3');
    await screen.findByRole('button', { name: 'Enregistrer la correction' });
    expect(screen.queryByText(/Ce match est publié/)).toBeNull();
  });

  it('avertit que les notes d’une saison clôturée vont bouger', async () => {
    openMatch(servingMatches(undefined, league('s-2')));

    expect(await screen.findByText(/saison est clôturée/)).toBeTruthy();
  });

  it('avertit dès que la finale est décochée, sur une base sans séries', async () => {
    openMatch(servingMatches(undefined, { ...league(), knowsSeries: false }), 'm-2');

    const final = await screen.findByRole('checkbox', { name: 'C’est la finale' });
    expect(screen.queryByText(/n’aura plus de vainqueur/)).toBeNull();
    fireEvent.click(final);

    expect(screen.getByText(/n’aura plus de vainqueur/)).toBeTruthy();
  });

  it('avertit dès que le match quitte la grande finale', async () => {
    openMatch(servingMatches(), 'm-2');

    const round = await screen.findByLabelText('Tour');
    expect(screen.queryByText(/n’aura plus de vainqueur/)).toBeNull();
    fireEvent.change(round, { target: { value: '' } });

    expect(screen.getByText(/n’aura plus de vainqueur/)).toBeTruthy();
  });

  it('un match de la v1 sans vainqueur cohérent demande de le choisir', async () => {
    const match = anEditionMatch({ winnerTeam: 'Demacia' });
    const admin = servingMatches([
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

  it('un ancien match au champion inconnu se corrige dans la feuille', async () => {
    const match = anEditionMatch();
    const admin = servingMatches([
      {
        ...match,
        performances: match.performances.map((p, i) =>
          i === 0 ? { ...p, champion: 'Garenn' } : p,
        ),
      },
    ]);
    openMatch(admin);

    fireEvent.click(await screen.findByRole('button', { name: 'Enregistrer la correction' }));
    expect(screen.getByText(/« Garenn », au TOP du côté A/)).toBeTruthy();
    expect(admin.correctMatch).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Champion TOP A'), { target: { value: 'Garen' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer la correction' }));
    await waitFor(() => {
      expect(admin.correctMatch).toHaveBeenCalledOnce();
    });
  });

  it('dit que le MVP de soirée a perdu son titre', async () => {
    const admin = servingMatches();
    admin.correctMatch.mockResolvedValue({ eventMvpRemoved: true });
    openMatch(admin);

    fireEvent.click(await screen.findByRole('button', { name: 'Enregistrer la correction' }));

    expect(await screen.findByText(/MVP de soirée.*perd son titre/)).toBeTruthy();
  });

  it('relit la feuille qu’un autre admin a changée, au lieu de l’écraser', async () => {
    const admin = servingMatches();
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

  it('lit la version avant la feuille : au pire un refus, jamais un écrasement', async () => {
    const admin = servingMatches();
    let giveForm: () => void = () => undefined;
    admin.editionForm.mockImplementation(
      () =>
        new Promise((resolve) => {
          giveForm = () => {
            resolve(league());
          };
        }),
    );
    openMatch(admin);

    await waitFor(() => {
      expect(admin.editionForm).toHaveBeenCalledOnce();
    });
    expect(admin.editionMatches).not.toHaveBeenCalled();
    giveForm();

    expect(await screen.findByLabelText('Kills TOP A')).toBeTruthy();
  });

  it('ne se renvoie pas avant d’avoir relu l’édition ; un refus efface « corrigé »', async () => {
    const admin = servingMatches();
    openMatch(admin);
    await screen.findByLabelText('Kills TOP A');
    const form = league();
    let giveForm: () => void = () => undefined;
    admin.editionForm.mockImplementation(
      () =>
        new Promise((resolve) => {
          giveForm = () => {
            resolve({ ...form, edition: form.edition && { ...form.edition, version: 4 } });
          };
        }),
    );
    const button = () =>
      screen.getByRole<HTMLButtonElement>('button', { name: 'Enregistrer la correction' });

    fireEvent.click(button());
    expect(await screen.findByText('Match 1 corrigé.')).toBeTruthy();
    expect(button().getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(button());
    expect(admin.correctMatch).toHaveBeenCalledOnce();

    // La page relit l'édition juste après avoir affiché le résultat.
    await waitFor(() => {
      expect(admin.editionForm).toHaveBeenCalledTimes(2);
    });
    giveForm();
    await waitFor(() => {
      expect(button().getAttribute('aria-disabled')).toBe('false');
    });
    admin.correctMatch.mockRejectedValue(new CommandFailed('Finale refusée.', 'conflict'));
    fireEvent.click(button());

    expect((await screen.findByRole('alert')).textContent).toContain('Finale refusée.');
    expect(screen.queryByText('Match 1 corrigé.')).toBeNull();
  });

  it('un match supprimé entre-temps le dit', async () => {
    openMatch(servingMatches(), 'm-9');

    expect((await screen.findByRole('alert')).textContent).toContain('Ce match n’existe pas');
  });
});

describe('la série d’un match qu’on corrige', () => {
  const SERIES = { id: 's-1', round: null, matchday: 4, bestOf: 3 } as const;
  const inSeries = (matchNumber: number, winnerTeam = 'Ionia') =>
    anEditionMatch({
      matchId: `m-${String(matchNumber)}`,
      matchNumber,
      winnerTeam,
      series: SERIES,
    });
  const save = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer la correction' }));
  };
  const sent = async (admin: ReturnType<typeof servingMatches>) => {
    await waitFor(() => {
      expect(admin.correctMatch).toHaveBeenCalledOnce();
    });
    return admin.correctMatch.mock.calls[0]?.[3];
  };

  it('un ancien match reste sans série, et garde sa marque de finale', async () => {
    const admin = servingMatches();
    openMatch(admin, 'm-2');

    expect((await screen.findByLabelText<HTMLSelectElement>('Tour')).value).toBe('none');
    save();

    const entry = await sent(admin);
    expect(entry).toMatchObject({ isFinal: true });
    expect(entry).not.toHaveProperty('series');
  });

  it('un ancien match entre dans une série', async () => {
    const admin = servingMatches();
    openMatch(admin);

    fireEvent.change(await screen.findByLabelText('Tour'), { target: { value: 'grandFinal' } });
    save();

    expect(await sent(admin)).toMatchObject({
      isFinal: true,
      series: { kind: 'new', round: 'grandFinal', matchday: null },
    });
  });

  it('reste la sienne quand on ne corrige que la feuille', async () => {
    const admin = servingMatches([inSeries(1), inSeries(2, 'Noxus')]);
    openMatch(admin, 'm-2');

    expect(await screen.findByText('Ce match reste dans sa série (BO3).')).toBeTruthy();
    save();

    expect(await sent(admin)).toMatchObject({
      isFinal: false,
      series: { kind: 'existing', seriesId: 's-1' },
    });
  });

  it('se quitte avec « Aucune série »', async () => {
    const admin = servingMatches([inSeries(1)]);
    openMatch(admin);

    fireEvent.change(await screen.findByLabelText('Tour'), { target: { value: 'none' } });
    save();

    expect(await sent(admin)).toMatchObject({ isFinal: false, series: { kind: 'none' } });
  });
});

describe('le focus, à la correction d’un match', () => {
  const saveButton = () => screen.findByRole('button', { name: 'Enregistrer la correction' });

  it('va au titre quand la feuille relue remplace l’ancienne', async () => {
    const admin = servingMatches();
    openMatch(admin);
    const button = await saveButton();
    const form = league();
    admin.editionForm.mockResolvedValue({
      ...form,
      edition: form.edition && { ...form.edition, version: 4 },
    });

    press(button);

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
    });
  });

  it('reste sur le bouton après un refus', async () => {
    const admin = servingMatches();
    admin.correctMatch.mockRejectedValue(new CommandFailed('Joueur inconnu.'));
    openMatch(admin);

    press(await saveButton());

    await screen.findByText(/Joueur inconnu/);
    expect(document.activeElement).toBe(await saveButton());
  });
});
