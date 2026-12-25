import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandFailed, type AdminSource } from '#src/data/admin-source.ts';
import type { EditionForm } from '#src/features/admin/edition-form.ts';
import type { EditionMatch } from '#src/features/admin/edition-matches.ts';
import type { AdminRegistration } from '#src/features/admin/registrations.ts';
import { adminAuth, anEditionMatch, league, servingMatches } from '#support/edition-matches.ts';
import { openSite } from '#support/render.tsx';

const TODAY = '2026-12-24';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${TODAY}T12:00:00Z`));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

const ZEPHYR: AdminRegistration = {
  registrationId: 'r-1',
  playerId: 'p-1',
  nickname: 'Zéphyr',
  role: 'TOP',
  rating: 83,
  tier: 'gold',
};
const EMBRUN: AdminRegistration = {
  registrationId: 'r-2',
  playerId: null,
  nickname: 'embrun.discord',
  role: 'FILL',
  rating: null,
  tier: null,
};

/** Une In House de la saison ouverte, à venir par défaut. */
function inhouse(changes: Partial<NonNullable<EditionForm['edition']>> = {}): EditionForm {
  const form = league();
  if (form.edition === null) throw new Error('Le jeu d’essai a une édition.');
  return {
    ...form,
    edition: { ...form.edition, type: 'inhouse', date: '2026-12-30', capacity: 20, ...changes },
  };
}

/** L'édition et ses inscrits en mémoire : une inscription retirée disparaît de la lecture suivante. */
function serving(
  registered: readonly AdminRegistration[] = [ZEPHYR, EMBRUN],
  form: EditionForm = inhouse(),
  matches: readonly EditionMatch[] = [],
) {
  let left = [...registered];
  return {
    ...servingMatches(matches, form),
    registrations: vi.fn<AdminSource['registrations']>(() => Promise.resolve(left)),
    removeRegistration: vi.fn<AdminSource['removeRegistration']>((_edition, registrationId) => {
      left = left.filter((r) => r.registrationId !== registrationId);
      return Promise.resolve();
    }),
  } satisfies AdminSource;
}

const open = (admin: AdminSource) => openSite('/admin/editions/e-1', { auth: adminAuth, admin });
const heading = (name: string) => screen.findByRole('heading', { name });
const removeButton = (name: string) => screen.findByRole('button', { name: `Retirer ${name}` });
const confirm = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Oui, retirer' }));
};

describe('les inscrits d’une édition, dans l’espace admin', () => {
  it('se rangent par rôle souhaité, avec leur note, ou leur nom Discord sans carte', async () => {
    open(serving());

    expect(await heading('Inscrits · 2 / 20')).toBeTruthy();
    const top = within(screen.getByRole('list', { name: 'Top · 1' }));
    expect(top.getByText('Zéphyr')).toBeTruthy();
    expect(top.getByText('83')).toBeTruthy();
    const any = within(screen.getByRole('list', { name: 'Peu importe · 1' }));
    expect(any.getByText('embrun.discord')).toBeTruthy();
    expect(any.getByText('Sans carte')).toBeTruthy();
  });

  it('sans capacité, seul leur nombre s’affiche ; sans inscrit, la page le dit', async () => {
    open(serving([], inhouse({ capacity: null })));

    expect(await heading('Inscrits · 0')).toBeTruthy();
    expect(screen.getByText('Personne n’est encore inscrit.')).toBeTruthy();
  });

  it('un admin en retire un après confirmation, et la liste se relit', async () => {
    const admin = serving();
    open(admin);

    fireEvent.click(await removeButton('Zéphyr'));
    expect(admin.removeRegistration).not.toHaveBeenCalled();
    const question = screen.getByText(/Retirer Zéphyr de cette édition/);
    expect(question.textContent).toContain('peut se réinscrire');
    expect(document.activeElement?.contains(question)).toBe(true);
    confirm();

    expect(await screen.findByText('Zéphyr n’est plus inscrit à cette édition.')).toBeTruthy();
    expect(admin.removeRegistration).toHaveBeenCalledWith('e-1', 'r-1');
    const title = await heading('Inscrits · 1 / 20');
    await waitFor(() => {
      expect(document.activeElement).toBe(title);
    });
    expect(screen.queryByRole('button', { name: 'Retirer Zéphyr' })).toBeNull();
  });

  it('retirer un inscrit ne perd pas ce que l’admin écrivait dans le formulaire', async () => {
    const admin = serving();
    open(admin);
    fireEvent.change(await screen.findByLabelText('Nom'), { target: { value: 'IH de Noël' } });

    fireEvent.click(await removeButton('Zéphyr'));
    confirm();

    await heading('Inscrits · 1 / 20');
    expect(screen.getByLabelText<HTMLInputElement>('Nom').value).toBe('IH de Noël');
    expect(admin.editionForm).toHaveBeenCalledOnce();
  });

  it('« Annuler » ne retire personne et rend le focus au bouton', async () => {
    const admin = serving();
    open(admin);

    fireEvent.click(await removeButton('Zéphyr'));
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(admin.removeRegistration).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Oui, retirer' })).toBeNull();
    expect(document.activeElement).toBe(await removeButton('Zéphyr'));
  });

  /** Le serveur répond « déjà fait », et la relecture rend cette liste. */
  function alreadyDone(before: readonly AdminRegistration[], after: readonly AdminRegistration[]) {
    const admin = serving(before);
    admin.registrations.mockResolvedValueOnce(before).mockResolvedValue(after);
    admin.removeRegistration.mockRejectedValue(new CommandFailed('Déjà fait.', 'already_done'));
    return admin;
  }

  it('un inscrit déjà retiré par un autre n’est pas un échec', async () => {
    const admin = alreadyDone([ZEPHYR], []);
    open(admin);

    fireEvent.click(await removeButton('Zéphyr'));
    confirm();

    expect(await screen.findByText('Zéphyr n’est plus inscrit à cette édition.')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    await waitFor(() => {
      expect(admin.registrations).toHaveBeenCalledTimes(2);
    });
  });

  it.each([
    ['avec une carte', ZEPHYR, { ...ZEPHYR, registrationId: 'r-9', role: 'SUP' as const }],
    ['sans carte', EMBRUN, { ...EMBRUN, registrationId: 'r-9' }],
    [
      'sans carte désormais, sous le même nom',
      ZEPHYR,
      { ...EMBRUN, registrationId: 'r-9', nickname: 'Zéphyr' },
    ],
  ])('un inscrit %s, revenu entre-temps, n’est pas dit absent', async (_case, before, after) => {
    open(alreadyDone([before], [after]));

    fireEvent.click(await removeButton(before.nickname));
    confirm();

    expect(await screen.findByText(/La liste a changé/)).toBeTruthy();
    expect(screen.queryByText(/n’est plus inscrit/)).toBeNull();
    expect(await removeButton(before.nickname)).toBeTruthy();
  });

  it.each([
    ['une autre carte', { ...ZEPHYR, registrationId: 'r-9', playerId: 'p-9' }],
    ['déjà là avant', { ...EMBRUN, registrationId: 'r-3', nickname: 'Zéphyr' }],
  ])('un homonyme, %s, ne passe pas pour l’inscrit retiré', async (_case, homonym) => {
    const before = homonym.registrationId === 'r-3' ? [ZEPHYR, homonym] : [ZEPHYR];
    open(alreadyDone(before, [homonym]));

    const [first] = await screen.findAllByRole('button', { name: 'Retirer Zéphyr' });
    if (first === undefined) throw new Error('Aucun bouton « Retirer ».');
    fireEvent.click(first);
    confirm();

    expect(await screen.findByText('Zéphyr n’est plus inscrit à cette édition.')).toBeTruthy();
  });

  it('un retrait réussi reste annoncé quand la liste ne peut pas se relire', async () => {
    const admin = serving();
    open(admin);
    const button = await removeButton('Zéphyr');
    admin.registrations.mockRejectedValue(new Error('Réseau coupé.'));

    fireEvent.click(button);
    confirm();

    expect((await screen.findByRole('alert')).textContent).toContain('inscrits');
    expect(screen.getByText('Zéphyr n’est plus inscrit à cette édition.')).toBeTruthy();
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Inscrits' }));
    });
  });

  it('une In House devenue un tournoi garde ses inscrits, à retirer', async () => {
    open(serving([ZEPHYR], inhouse({ type: 'tournament' })));

    expect(await removeButton('Zéphyr')).toBeTruthy();
    expect(screen.queryByText(/ne se modifie plus/)).toBeNull();
  });

  it('sans savoir si des résultats sont publiés, rien ne se retire', async () => {
    open({ ...serving(), editionMatches: () => Promise.reject(new Error('absente')) });

    expect(await heading('Inscrits · 2 / 20')).toBeTruthy();
    expect(screen.getByText(/On ne sait pas si des résultats sont publiés/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Retirer Zéphyr' })).toBeNull();
    expect(screen.queryByText(/ne se modifie plus/)).toBeNull();
  });

  it('dans une saison clôturée, le texte dit pourquoi la liste est figée', async () => {
    open(serving([ZEPHYR], inhouse({ seasonId: 's-2' })));

    expect((await screen.findByText(/ne se modifie plus/)).textContent).toContain('saison');
    expect(screen.queryByRole('button', { name: 'Retirer Zéphyr' })).toBeNull();
  });

  it('un refus du serveur s’affiche dans la confirmation, qui reste ouverte', async () => {
    const admin = serving();
    admin.removeRegistration.mockRejectedValue(new CommandFailed('Résultats publiés.', 'conflict'));
    open(admin);

    fireEvent.click(await removeButton('Zéphyr'));
    confirm();

    expect((await screen.findByRole('alert')).textContent).toContain('Résultats publiés.');
    expect(screen.getByRole('button', { name: 'Oui, retirer' })).toBeTruthy();
    expect(document.activeElement?.textContent).toContain('Retirer Zéphyr');
  });

  it('le jour de la soirée, un admin retire encore, prévenu que ce sera sans retour', async () => {
    open(serving([ZEPHYR], inhouse({ date: TODAY })));

    fireEvent.click(await removeButton('Zéphyr'));

    expect(screen.getByText(/les inscriptions sont fermées/).textContent).not.toContain(
      'peut se réinscrire',
    );
  });

  it('après les premiers résultats publiés, la liste se lit encore, sans rien pouvoir retirer', async () => {
    open(serving([ZEPHYR], inhouse({ date: TODAY }), [anEditionMatch()]));

    expect(await heading('Inscrits · 1 / 20')).toBeTruthy();
    expect(screen.getByText(/ne se modifie plus/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Retirer Zéphyr' })).toBeNull();
  });

  it('une édition sans inscription possible ni inscrit n’a pas de bloc', async () => {
    const admin = serving([], league());
    open(admin);

    await screen.findByLabelText('Nom');
    await waitFor(() => {
      expect(admin.registrations).toHaveBeenCalled();
    });
    expect(screen.queryByRole('heading', { name: /Inscrits/ })).toBeNull();
  });

  it('sans la fonction en base, la page marche comme avant, sans le bloc', async () => {
    const admin = serving();
    admin.registrations.mockResolvedValue(null);
    open(admin);

    expect(await screen.findByLabelText('Nom')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /Inscrits/ })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('une liste illisible se dit, sans empêcher de modifier l’édition', async () => {
    const admin = serving();
    admin.registrations.mockRejectedValue(new Error('Réseau coupé.'));
    open(admin);

    expect((await screen.findByRole('alert')).textContent).toContain('inscrits');
    expect(screen.getByLabelText('Nom')).toBeTruthy();
  });
});
