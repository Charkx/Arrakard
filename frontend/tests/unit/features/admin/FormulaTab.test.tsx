import { publishPatchNoteRequest } from '@arrakis/backend/contracts';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandFailed, type AdminSource } from '#src/data/admin-source.ts';
import type { LatestRules } from '#src/features/admin/admin.ts';
import type { NamedSimulation } from '#src/features/admin/simulation.ts';
import { later, openTab, servingDrafts } from '#support/draft-editions.tsx';
import { press } from '#support/press.ts';
import { aShift } from '#support/site-data.ts';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const SIMULATION: NamedSimulation = {
  previousRules: 'v1',
  betweenSeasons: false,
  unlisted: 0,
  shifts: [
    aShift({ nickname: 'Vigie', ratingBefore: 75, ratingAfter: 75 }),
    aShift({ nickname: 'Misaine', ratingBefore: 70, ratingAfter: 74 }),
    aShift({
      nickname: 'Hauban',
      dominantRole: 'TOP',
      ratingBefore: 95,
      ratingAfter: 88,
      tierBefore: 'elite',
      tierAfter: 'gold',
    }),
  ],
};
const TEXT = {
  title: 'Le type fait le poids',
  reason: 'Une règle plus claire.',
  changeBefore: 'Poids selon le prestige',
  changeAfter: 'Poids selon le type',
};

/** Un espace admin à la formule d'origine ; publier en met une autre en vigueur. */
function serving(changes: Partial<AdminSource> = {}) {
  let latest: LatestRules = { rules: 'v1', formulaNumber: 0 };
  return servingDraftsWith({
    latestRules: vi.fn(() => Promise.resolve(latest)),
    simulateRules: vi.fn(() => Promise.resolve(SIMULATION)),
    publishPatchNote: vi.fn((rules: LatestRules['rules']) => {
      latest = { rules, formulaNumber: 1 };
      return Promise.resolve();
    }),
    ...changes,
  });
}
const servingDraftsWith = <T extends Partial<AdminSource>>(changes: T) => ({
  ...servingDrafts([]),
  ...changes,
});

const openFormula = (admin: AdminSource) => openTab(admin, 'Simuler la formule');
const current = () => screen.getByRole<HTMLInputElement>('radio', { name: /en vigueur/ });
const other = () => screen.getByRole<HTMLInputElement>('radio', { name: /^Poids selon le type/ });
const changeTab = (name: string) => {
  press(screen.getByRole('tab', { name }));
};
const PREPARE = { name: 'Préparer la note de patch' };
const simulate = async (admin: AdminSource) => {
  await openFormula(admin);
  fireEvent.click(other());
};
const fill = (text: Partial<typeof TEXT> = {}) => {
  const values = { ...TEXT, ...text };
  for (const [label, value] of [
    ['Titre', values.title],
    ['Pourquoi ce changement', values.reason],
    ['La règle avant', values.changeBefore],
    ['La règle après', values.changeAfter],
  ] as const) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
};
const prepare = async (admin: AdminSource) => {
  await simulate(admin);
  press(await screen.findByRole('button', PREPARE));
  fill();
};
const confirm = async (admin: AdminSource) => {
  await prepare(admin);
  press(screen.getByRole('button', { name: 'Continuer' }));
  press(screen.getByRole('button', { name: 'Oui, publier' }));
};

describe('l’onglet « Simuler la formule »', () => {
  it('part de la formule en vigueur, sans rien simuler ni proposer de la publier', async () => {
    const admin = serving();
    await openFormula(admin);

    expect(current().checked).toBe(true);
    expect(screen.getByText(/Rien ne change pour les joueurs/)).toBeTruthy();
    expect(screen.getByText(/Choisis l’autre formule/)).toBeTruthy();
    expect(screen.queryByRole('button', PREPARE)).toBeNull();
    expect(screen.getByRole('link', { name: 'Voir les notes publiées' }).getAttribute('href')).toBe(
      '/patch-notes',
    );
    expect(admin.simulateRules).not.toHaveBeenCalled();
  });

  it('dit ce que chaque formule fait, avec les poids du domaine', async () => {
    await openFormula(serving());

    expect(screen.getByText('Championnat ×1,6')).toBeTruthy();
    expect(screen.getByText('Ligue · Division 2 ×1,3')).toBeTruthy();
    expect(screen.queryByText(/^In House ×/)).toBeNull();
    expect(screen.getByText(/Les In House ne comptent plus/)).toBeTruthy();
  });

  it('montre qui monte, qui baisse et qui change de palier avec l’autre formule', async () => {
    const admin = serving();
    await simulate(admin);

    const list = await screen.findByRole('list', { name: 'Avant / après' });
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((row) => row.textContent),
    ).toEqual([
      'HAHaubanTop · PHAAvant 95→Après 88-7Nouveau palier : Or',
      'MIMisaineMid · PHAAvant 70→Après 74+4',
      'VIVigieMid · PHAAvant 75→Après 75–',
    ]);
    expect(
      screen.getByText('1 joueur monte. 1 joueur baisse. 1 joueur change de palier.'),
    ).toBeTruthy();
    expect(admin.simulateRules).toHaveBeenCalledExactlyOnceWith('e1_e2');
  });

  it('compte à part les joueurs qui perdent ou reçoivent une note', async () => {
    await simulate(
      serving({
        simulateRules: () =>
          Promise.resolve({
            ...SIMULATION,
            shifts: [
              aShift({ nickname: 'Récif', ratingAfter: null, tierAfter: null }),
              aShift({ nickname: 'Écume', ratingBefore: null, tierBefore: null }),
            ],
          }),
      }),
    );

    expect(
      await screen.findByText(/1 joueur n’a plus de note\. 1 joueur reçoit une note\.$/),
    ).toBeTruthy();
  });

  it.each([
    ['à la suite du résumé', SIMULATION.shifts, /palier\. 2 joueurs sans page publique/],
    ['seuls, sans dire que personne n’est noté', [], /^2 joueurs sans page publique/],
  ])('dit combien de joueurs la liste ne nomme pas, %s', async (_, shifts, message) => {
    await simulate(
      serving({ simulateRules: () => Promise.resolve({ ...SIMULATION, shifts, unlisted: 2 }) }),
    );

    expect(await screen.findByText(message)).toBeTruthy();
  });

  it('dit que personne ne bouge', async () => {
    await simulate(
      serving({
        simulateRules: () =>
          Promise.resolve({ ...SIMULATION, shifts: SIMULATION.shifts.slice(0, 1) }),
      }),
    );

    expect(await screen.findByText('Aucune note ne change.')).toBeTruthy();
  });

  it.each([
    ['entre deux saisons', true, /Aucune saison n’est ouverte/],
    ['sans joueur noté', false, /Aucun joueur n’a encore de note/],
  ])('dit pourquoi la simulation est vide %s, et laisse publier', async (_, between, message) => {
    await simulate(
      serving({
        simulateRules: () =>
          Promise.resolve({
            previousRules: 'v1',
            betweenSeasons: between,
            shifts: [],
            unlisted: 0,
          }),
      }),
    );

    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Avant / après' })).toBeNull();
    expect(screen.getByRole('button', PREPARE)).toBeTruthy();
  });

  it.each([
    ['la fonction n’est pas en ligne', new CommandFailed('Function not found')],
    ['le réseau est coupé', new TypeError('Failed to fetch')],
  ])('quand %s, le dit, garde l’espace admin et peut réessayer', async (_, error) => {
    const simulateRules = vi.fn(() => Promise.resolve(SIMULATION)).mockRejectedValueOnce(error);
    await simulate(serving({ simulateRules }));

    expect((await screen.findByRole('alert')).textContent).toMatch(/pas encore en ligne/);
    expect(screen.queryByRole('button', PREPARE)).toBeNull();
    expect(screen.getByRole('tab', { name: 'Événements' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByRole('list', { name: 'Avant / après' })).toBeTruthy();
  });

  it('redit le refus du serveur', async () => {
    await simulate(
      serving({
        simulateRules: () => Promise.reject(new CommandFailed('Réservé.', 'forbidden')),
      }),
    );

    expect((await screen.findByRole('alert')).textContent).toBe('Le serveur a refusé : Réservé.');
  });

  it('ignore une réponse arrivée après le retour à la formule en vigueur', async () => {
    const answer = later<NamedSimulation>();
    await simulate(serving({ simulateRules: () => answer.promise }));

    fireEvent.click(current());
    answer.answer(SIMULATION);
    await answer.promise;

    expect(screen.getByText(/Choisis l’autre formule/)).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Avant / après' })).toBeNull();
  });

  it('fait relire la page quand un autre admin a changé la formule entre-temps', async () => {
    const latestRules = vi
      .fn<AdminSource['latestRules']>()
      .mockResolvedValueOnce({ rules: 'v1', formulaNumber: 0 })
      .mockResolvedValue({ rules: 'e1_e2', formulaNumber: 1 });
    await simulate(
      serving({
        latestRules,
        simulateRules: () => Promise.resolve({ ...SIMULATION, previousRules: 'e1_e2' }),
      }),
    );

    expect((await screen.findByRole('alert')).textContent).toMatch(/Un autre admin/);
    expect(screen.queryByRole('button', PREPARE)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    await waitFor(() => {
      expect(other().checked && other() === current()).toBe(true);
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('publier la note de patch de la formule simulée', () => {
  it('demande le texte, puis une confirmation, et n’envoie rien avant', async () => {
    const admin = serving();
    await prepare(admin);
    const { title, reason, changeBefore, changeAfter } = publishPatchNoteRequest.shape;
    for (const [label, field] of [
      ['Titre', title],
      ['Pourquoi ce changement', reason],
      ['La règle avant', changeBefore],
      ['La règle après', changeAfter],
    ] as const) {
      expect(screen.getByLabelText<HTMLInputElement>(label).maxLength).toBe(field.maxLength);
    }

    press(screen.getByRole('button', { name: 'Continuer' }));

    expect(document.activeElement?.textContent).toMatch(/^Publier cette note de patch/);
    expect(document.activeElement?.textContent).toContain('Une règle plus claire.');
    expect(document.activeElement?.textContent).toMatch(/saison active seront recalculées/);
    expect(admin.publishPatchNote).not.toHaveBeenCalled();
  });

  it('publie le texte sans ses espaces autour, le dit et montre la nouvelle formule', async () => {
    const admin = serving();
    await prepare(admin);
    fill({ title: `  ${TEXT.title} ` });
    press(screen.getByRole('button', { name: 'Continuer' }));

    press(screen.getByRole('button', { name: 'Oui, publier' }));

    expect(
      await screen.findByText(/La note de patch « Le type fait le poids » est publiée/),
    ).toBeTruthy();
    expect(admin.publishPatchNote).toHaveBeenCalledExactlyOnceWith('e1_e2', TEXT);
    expect(current()).toBe(other());
    expect(screen.queryByRole('button', PREPARE)).toBeNull();
    const card = screen.getByRole('region', { name: 'Formule de note' });
    expect(within(card).getByText('v1.1')).toBeTruthy();
    await waitFor(() => {
      expect(admin.latestRules).toHaveBeenCalledTimes(2);
    });
  });

  it('dit que la note de patch est publiée, même si la page ne se relit pas ensuite', async () => {
    const editions = vi
      .fn<AdminSource['editions']>()
      .mockResolvedValueOnce([])
      .mockRejectedValue(new Error('Base injoignable'));
    await confirm(serving({ editions }));

    expect(await screen.findByText('Impossible de charger les éditions.')).toBeTruthy();
    expect(screen.getByText(/est publiée/)).toBeTruthy();
  });

  it('refuse un champ fait d’espaces, sans passer à la confirmation', async () => {
    await prepare(serving());
    fill({ reason: '   ' });

    press(screen.getByRole('button', { name: 'Continuer' }));

    expect(screen.getByRole('alert').textContent).toBe('Remplis les quatre champs.');
    expect(screen.queryByRole('button', { name: 'Oui, publier' })).toBeNull();
  });

  it('annule sans rien envoyer, garde le texte et rend le focus', async () => {
    const admin = serving();
    await prepare(admin);
    press(screen.getByRole('button', { name: 'Continuer' }));

    press(screen.getByRole('button', { name: 'Annuler' }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Continuer' }));
    expect(screen.getByLabelText<HTMLInputElement>('Titre').value).toBe(TEXT.title);

    press(screen.getByRole('button', { name: 'Annuler' }));
    expect(document.activeElement).toBe(screen.getByRole('button', PREPARE));
    expect(admin.publishPatchNote).not.toHaveBeenCalled();
  });

  it('va au titre du formulaire à son ouverture', async () => {
    await simulate(serving());
    press(await screen.findByRole('button', PREPARE));

    expect(document.activeElement?.textContent).toBe('La note de patch');
  });

  it('sans réponse, dit de vérifier les notes publiées avant de réessayer', async () => {
    await confirm(
      serving({ publishPatchNote: () => Promise.reject(new CommandFailed('Function not found')) }),
    );

    expect((await screen.findByRole('alert')).textContent).toMatch(
      /pas encore en ligne.*Regarde les notes publiées/,
    );
    expect(screen.getByRole('button', { name: 'Oui, publier' })).toBeTruthy();
  });

  it('relit la page quand un autre admin vient de publier la même formule', async () => {
    const latestRules = vi
      .fn<AdminSource['latestRules']>()
      .mockResolvedValueOnce({ rules: 'v1', formulaNumber: 0 })
      .mockResolvedValue({ rules: 'e1_e2', formulaNumber: 1 });
    await confirm(
      serving({
        latestRules,
        publishPatchNote: () =>
          Promise.reject(new CommandFailed('Cette formule est déjà en vigueur.', 'already_done')),
      }),
    );

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Le serveur a refusé : Cette formule est déjà en vigueur.');
    await waitFor(() => {
      expect(current()).toBe(other());
    });
    expect(screen.queryByRole('button', { name: 'Oui, publier' })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('alert'));
  });

  it('bloque le choix de la formule pendant l’envoi', async () => {
    const sent = later<undefined>();
    await confirm(serving({ publishPatchNote: () => sent.promise }));

    expect(current().matches(':disabled')).toBe(true);
    sent.answer(undefined);
    expect(await screen.findByText(/est publiée/)).toBeTruthy();
  });

  it('garde la formule choisie et le texte quand on change d’onglet', async () => {
    await prepare(serving());

    changeTab('Événements');
    changeTab('Simuler la formule');

    expect(other().checked).toBe(true);
    expect(screen.getByLabelText<HTMLInputElement>('Titre').value).toBe(TEXT.title);
  });

  it('après un détour par un autre onglet pendant l’envoi, n’envoie pas deux fois et montre l’échec', async () => {
    const sent = later<undefined>();
    const publishPatchNote = vi.fn(() => sent.promise);
    await confirm(serving({ publishPatchNote }));

    changeTab('Événements');
    const tab = screen.getByRole('tab', { name: 'Simuler la formule' });
    press(tab);
    // Revenir sur l'onglet ne prend pas le focus à l'admin.
    expect(document.activeElement).toBe(tab);
    press(screen.getByRole('button', { name: 'Oui, publier' }));
    expect(publishPatchNote).toHaveBeenCalledOnce();

    changeTab('Événements');
    sent.refuse(new CommandFailed('Réservé.', 'forbidden'));
    await sent.promise.catch(() => undefined);
    changeTab('Simuler la formule');

    expect((await screen.findByRole('alert')).textContent).toBe('Le serveur a refusé : Réservé.');
    expect(screen.getByText(TEXT.reason)).toBeTruthy();
  });

  it('se lit aussi en anglais', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    await openTab(serving(), 'Simulate the formula');

    expect(screen.getByRole('heading', { name: 'Before / after' })).toBeTruthy();
    expect(screen.getByText('Championship ×1.6')).toBeTruthy();
  });
});
