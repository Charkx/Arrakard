import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandFailed, type AdminSource } from '#src/data/admin-source.ts';
import type { AdminEdition, DraftMatch } from '#src/features/admin/admin.ts';
import type { NamedPreview, PublicationResult } from '#src/features/admin/preview.ts';
import { NOBODY, openSite, REFUSED } from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const ADMIN = {
  ...NOBODY,
  currentUser: () =>
    Promise.resolve({
      accountId: 'u-1',
      name: 'Kinox',
      role: 'admin',
      adminExpired: false,
    } as const),
};

const IH: AdminEdition = {
  editionId: 'e-ih',
  name: 'IH #6',
  type: 'inhouse',
  date: '2026-12-18',
  season: { id: 's-3', name: 'Saison 3', status: 'open' },
  closedAt: null,
  hasPublishedResults: false,
  hasPublishedFinal: false,
  draftCount: 2,
  capacity: null,
  registrationCount: 0,
};
const LIGUE: AdminEdition = {
  ...IH,
  editionId: 'e-ligue',
  name: 'Ligue D1 #4',
  type: 'league_div1',
  date: '2026-12-04',
};
/** La plus récente, mais sa saison est clôturée : le serveur refuse de la publier (ADR 0032). */
const CLOSED: AdminEdition = {
  ...IH,
  editionId: 'e-close',
  name: 'Coupe des Dunes',
  date: '2026-12-20',
  season: { id: 's-2', name: 'Saison 2', status: 'closed' },
};

/** L'aperçu d'une édition : un seul joueur, qui porte son nom. */
const previewOf = (editionId: string): NamedPreview => ({
  version: 4,
  winnerTeam: null,
  eventMvpNickname: null,
  editionPlayers: [
    { playerId: 'p-Cora', nickname: 'Cora' },
    { playerId: `p-${editionId}`, nickname: `Joueur de ${editionId}` },
  ],
  players: [
    {
      playerId: `p-${editionId}`,
      nickname: `Joueur de ${editionId}`,
      dominantRole: 'MID',
      team: 'NOX',
      ratingBefore: 74,
      ratingAfter: 75,
      tierBefore: 'silver',
      tierAfter: 'silver',
    },
  ],
});

const draftOf = (editionId: string): DraftMatch => ({
  matchNumber: 1,
  matchday: null,
  isFinal: false,
  teamA: 'NOX',
  teamB: 'FRE',
  winnerTeam: `Équipe de ${editionId}`,
});

/** Une source où ces éditions attendent ; une édition publiée n'a plus de brouillon. */
function serving(editions: AdminEdition[], changes: Partial<AdminSource> = {}) {
  let current = editions;
  return {
    ...REFUSED,
    editions: vi.fn(() => Promise.resolve(current)),
    lastEditionChange: (editionId: string) =>
      Promise.resolve({
        byMe: false,
        adminName: `Admin de ${editionId}`,
        changedAt: '2026-12-18T21:00:00Z',
      }),
    ratingRules: () => Promise.resolve('v1' as const),
    activeSeason: () => Promise.resolve(null),
    editionForm: () => Promise.resolve({ edition: null, seasons: [], players: [] }),
    draftMatches: vi.fn((editionId: string) => Promise.resolve([draftOf(editionId)])),
    publicationPreview: vi.fn((editionId: string) => Promise.resolve(previewOf(editionId))),
    publishEdition: vi.fn((editionId: string, _version: number, _mvp: string | null) => {
      current = current.map((e) => (e.editionId === editionId ? { ...e, draftCount: 0 } : e));
      return Promise.resolve<PublicationResult>({
        publicationId: `pub-${editionId}`,
        announcement: 'sent',
      });
    }),
    ...changes,
  };
}

const PUBLISH_TAB = '2. Ce qui va changer';
const ENTRY_TAB = '1. Saisie des résultats';

async function openTab(admin: AdminSource, tab: string) {
  openSite('/admin', { auth: ADMIN, admin });
  fireEvent.click(await screen.findByRole('tab', { name: tab }));
}

const list = () => screen.getByRole<HTMLSelectElement>('combobox', { name: 'Édition à publier' });
const choose = (editionId: string) => {
  fireEvent.change(list(), { target: { value: editionId } });
};
const publish = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Publier les résultats' }));
};

/** Une réponse que le test envoie quand il veut. */
function later<T>() {
  let answer: (value: T) => void = () => undefined;
  let refuse: (error: Error) => void = () => undefined;
  const promise = new Promise<T>((resolve, reject) => {
    answer = resolve;
    refuse = reject;
  });
  return { promise, answer, refuse };
}

describe('choisir l’édition à publier', () => {
  it('liste les éditions en brouillon avec leur date, et choisit la plus récente qui se publie', async () => {
    openSite('/admin', {
      auth: ADMIN,
      admin: serving([LIGUE, CLOSED, { ...LIGUE, editionId: 'e-ligue-2', date: '2026-11-27' }, IH]),
    });

    await screen.findByRole('region', { name: 'À publier' });
    expect([...list().options].map((o) => o.text)).toEqual([
      'Coupe des Dunes · 20/12/2026 · saison clôturée',
      'IH #6 · 18/12/2026',
      'Ligue D1 #4 · 04/12/2026',
      'Ligue D1 #4 · 27/11/2026',
    ]);
    expect(list().value).toBe('e-ih');
  });

  it('avec une seule édition en brouillon, montre son nom sans liste', async () => {
    await openTab(serving([IH, { ...LIGUE, draftCount: 0 }]), PUBLISH_TAB);

    const card = screen.getByRole('region', { name: 'À publier' });
    expect(within(card).getByText('IH #6')).toBeTruthy();
    expect(within(card).queryByRole('combobox')).toBeNull();
    expect(await screen.findByRole('heading', { name: 'Publier' })).toBeTruthy();
  });

  it('montre l’aperçu et le bandeau de l’édition choisie, et la publie', async () => {
    const admin = serving([IH, LIGUE]);
    await openTab(admin, PUBLISH_TAB);
    expect(await screen.findAllByText('Joueur de e-ih')).not.toHaveLength(0);
    expect(screen.getByText(/^Admin de e-ih a modifié/)).toBeTruthy();

    choose('e-ligue');

    expect(screen.queryAllByText('Joueur de e-ih')).toHaveLength(0);
    expect(await screen.findAllByText('Joueur de e-ligue')).not.toHaveLength(0);
    expect(screen.getByText(/^Admin de e-ligue a modifié/)).toBeTruthy();
    expect(screen.queryByText(/^Admin de e-ih a modifié/)).toBeNull();
    expect(
      screen.getByRole('heading', { name: 'Publier « Ligue D1 #4 · 04/12/2026 »' }),
    ).toBeTruthy();
    await publish();
    expect(admin.publishEdition).toHaveBeenCalledExactlyOnceWith('e-ligue', 4, null);
    expect(await screen.findByText('Les résultats de « Ligue D1 #4 » sont publiés.')).toBeTruthy();
  });

  it('après la publication, revient à une édition en brouillon et garde le message', async () => {
    const admin = serving([IH, LIGUE, CLOSED]);
    await openTab(admin, PUBLISH_TAB);
    choose('e-ligue');

    await publish();

    expect(await screen.findByText('Les résultats de « Ligue D1 #4 » sont publiés.')).toBeTruthy();
    expect(await screen.findAllByText('Joueur de e-ih')).not.toHaveLength(0);
    await vi.waitFor(() => {
      expect(admin.editions).toHaveBeenCalledTimes(2);
    });
    expect(list().value).toBe('e-ih');
    expect([...list().options].map((o) => o.value)).toEqual(['e-close', 'e-ih']);
    expect(screen.getByRole('link', { name: 'Voir le récap →' }).getAttribute('href')).toBe(
      '/recap/pub-e-ligue',
    );
  });

  it('nomme la dernière édition qui reste, sous le message de celle qui vient d’être publiée', async () => {
    await openTab(serving([IH, LIGUE]), PUBLISH_TAB);

    await publish();

    expect(await screen.findByText('Les résultats de « IH #6 » sont publiés.')).toBeTruthy();
    expect(
      await screen.findByRole('heading', { name: 'Publier « Ligue D1 #4 · 04/12/2026 »' }),
    ).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: 'Édition à publier' })).toBeNull();
  });

  it('montre de nouveau l’aperçu d’une édition publiée qui a reçu d’autres brouillons', async () => {
    const admin = serving([IH, LIGUE], { editions: () => Promise.resolve([IH, LIGUE]) });
    await openTab(admin, PUBLISH_TAB);
    await publish();
    await screen.findByText('Les résultats de « IH #6 » sont publiés.');
    await vi.waitFor(() => {
      expect(list().options).toHaveLength(2);
    });

    choose('e-ih');

    expect(await screen.findAllByText('Joueur de e-ih')).not.toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Publier les résultats' })).toBeTruthy();
  });

  it('ignore l’aperçu d’une édition quittée, arrivé après celui de la nouvelle', async () => {
    const slow = later<NamedPreview>();
    const admin = serving([IH, LIGUE], {
      publicationPreview: (editionId) =>
        editionId === 'e-ih' ? slow.promise : Promise.resolve(previewOf(editionId)),
    });
    await openTab(admin, PUBLISH_TAB);
    choose('e-ligue');
    await screen.findAllByText('Joueur de e-ligue');

    await act(async () => {
      slow.answer(previewOf('e-ih'));
      await slow.promise;
    });

    expect(screen.queryAllByText('Joueur de e-ih')).toHaveLength(0);
    expect(screen.getAllByText('Joueur de e-ligue')).not.toHaveLength(0);
  });

  it('ne garde ni le MVP ni le refus d’une édition à l’autre', async () => {
    const admin = serving([IH, LIGUE], {
      publishEdition: () => Promise.reject(new CommandFailed('La base ne répond pas.')),
    });
    await openTab(admin, PUBLISH_TAB);
    fireEvent.change(await screen.findByLabelText('MVP de soirée'), {
      target: { value: 'p-Cora' },
    });
    await publish();
    await screen.findByRole('alert');

    choose('e-ligue');

    expect((await screen.findByLabelText<HTMLSelectElement>('MVP de soirée')).value).toBe('');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('bloque la liste pendant l’envoi, puis la rend si le serveur refuse', async () => {
    const sent = later<PublicationResult>();
    await openTab(serving([IH, LIGUE], { publishEdition: () => sent.promise }), PUBLISH_TAB);

    await publish();

    expect(list().disabled).toBe(true);
    await act(async () => {
      sent.refuse(new CommandFailed('La base ne répond pas.'));
      await sent.promise.catch(() => undefined);
    });
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(list().disabled).toBe(false);
  });

  it('ne montre jamais les brouillons d’une autre édition dans la saisie', async () => {
    const slow = later<DraftMatch[]>();
    const admin = serving([IH, LIGUE], {
      draftMatches: (editionId) =>
        editionId === 'e-ligue' ? slow.promise : Promise.resolve([draftOf(editionId)]),
    });
    await openTab(admin, ENTRY_TAB);
    await screen.findByText('Équipe de e-ih');

    choose('e-ligue');

    expect(screen.getByRole('heading', { name: 'Ligue D1 #4 · 4 décembre 2026' })).toBeTruthy();
    expect(screen.queryByText('Équipe de e-ih')).toBeNull();
    slow.answer([draftOf('e-ligue')]);
    expect(await screen.findByText('Équipe de e-ligue')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Saisir un match à la main' }).getAttribute('href'),
    ).toBe('/admin/editions/e-ligue/match');
  });

  it('dit pourquoi une édition d’une saison clôturée ne se publie pas, avec son aperçu', async () => {
    await openTab(serving([IH, CLOSED]), PUBLISH_TAB);

    choose('e-close');

    expect(await screen.findAllByText('Joueur de e-close')).not.toHaveLength(0);
    const card = screen.getByRole('region', { name: 'À publier' });
    const reason = 'Saison 2 est clôturée, ses notes sont figées : cette édition ne se publie pas.';
    expect(within(card).getByText(reason)).toBeTruthy();
    expect(within(screen.getByRole('tabpanel')).getByText(reason)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Publier les résultats' })).toBeNull();
    expect(screen.queryByLabelText('MVP de soirée')).toBeNull();
  });

  it('dit pourquoi, sans liste, quand la seule édition en brouillon est d’une saison clôturée', async () => {
    openSite('/admin', { auth: ADMIN, admin: serving([CLOSED]) });

    const card = await screen.findByRole('region', { name: 'À publier' });
    expect(within(card).getByText('Coupe des Dunes')).toBeTruthy();
    expect(within(card).getByText(/^Saison 2 est clôturée/)).toBeTruthy();
    expect(within(card).queryByRole('combobox')).toBeNull();
  });

  it('nomme l’édition qu’un autre admin a publiée entre-temps, quand la page passe à une autre', async () => {
    const admin = serving([IH, LIGUE], {
      editions: vi
        .fn()
        .mockResolvedValueOnce([IH, LIGUE])
        .mockResolvedValue([{ ...IH, draftCount: 0 }, LIGUE]),
      publishEdition: () =>
        Promise.reject(new CommandFailed('L’édition a changé.', 'stale_version')),
    });
    await openTab(admin, PUBLISH_TAB);

    await publish();

    expect(
      await screen.findByText(
        'Un autre admin a modifié « IH #6 » entre-temps : elle n’a plus rien à publier. La page montre maintenant une autre édition.',
      ),
    ).toBeTruthy();
    expect(await screen.findAllByText('Joueur de e-ligue')).not.toHaveLength(0);
    expect(screen.queryByText(/a modifié cette édition entre-temps/)).toBeNull();
  });

  it('oublie « modifiée entre-temps » quand l’admin choisit une autre édition', async () => {
    const admin = serving([IH, LIGUE], {
      publishEdition: () =>
        Promise.reject(new CommandFailed('L’édition a changé.', 'stale_version')),
    });
    await openTab(admin, PUBLISH_TAB);
    await publish();
    await screen.findByText(/^Un autre admin a modifié cette édition entre-temps/);

    choose('e-ligue');

    expect(screen.queryByText(/^Un autre admin a modifié/)).toBeNull();
  });

  it('garde l’édition choisie quand la page se relit', async () => {
    const admin = serving([IH, LIGUE], {
      openSeason: () => Promise.resolve(),
    });
    openSite('/admin', { auth: ADMIN, admin });
    await screen.findByRole('region', { name: 'À publier' });
    choose('e-ligue');

    fireEvent.change(screen.getByLabelText('Nom de la saison'), { target: { value: 'Saison 4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir la saison' }));

    await vi.waitFor(() => {
      expect(admin.editions).toHaveBeenCalledTimes(2);
    });
    expect(list().value).toBe('e-ligue');
  });
});
