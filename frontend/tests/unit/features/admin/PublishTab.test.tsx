import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandFailed, type AdminSource } from '#src/data/admin-source.ts';
import type { AdminEdition } from '#src/features/admin/admin.ts';
import type {
  NamedPreview,
  NamedPreviewRow,
  PublicationResult,
} from '#src/features/admin/preview.ts';
import {
  chooseEdition,
  DRAFT_CLOSED,
  DRAFT_INHOUSE,
  DRAFT_LEAGUE,
  draftOf,
  editionList,
  later,
  openTab,
  previewOf,
  PUBLISH_TAB,
  publishShown,
  servingDrafts,
} from '#support/draft-editions.tsx';
import { NOBODY, openSite, REFUSED } from '#support/render.tsx';
import { press } from '#support/press.ts';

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

const row = (nickname: string, change: Partial<NamedPreviewRow>): NamedPreviewRow => ({
  playerId: `p-${nickname}`,
  nickname,
  dominantRole: 'MID',
  team: 'NOX',
  ratingBefore: 74,
  ratingAfter: 74,
  tierBefore: 'silver',
  tierAfter: 'silver',
  ...change,
});

const PREVIEW: NamedPreview = {
  version: 4,
  winnerTeam: 'Freljord',
  eventMvpNickname: 'Sable',
  editionPlayers: [
    { playerId: 'p-Aurel', nickname: 'Aurel' },
    { playerId: 'p-Cora', nickname: 'Cora' },
    { playerId: 'p-Sable', nickname: 'Sable' },
  ],
  players: [
    row('Orin', { ratingBefore: 70, ratingAfter: 69, tierAfter: 'bronze', dominantRole: 'SUP' }),
    row('Aurel', {}),
    row('Cora', { ratingBefore: 77, ratingAfter: 80, tierAfter: 'gold' }),
    row('Novice', { ratingBefore: null, tierBefore: null }),
  ],
};

/** Trois brouillons : un de plus que `IH.draftCount`, lu avant qu'un autre admin en saisisse un. */
const DRAFTS = [1, 2, 3].map((matchNumber) => ({ ...draftOf('e-ih'), matchNumber }));

/** Une source où « IH #6 » attend d'être publiée ; une fois publiée, plus rien n'attend. */
function serving(changes: Partial<AdminSource> = {}) {
  let published = false;
  return {
    ...REFUSED,
    editions: vi.fn(() => Promise.resolve([published ? { ...IH, draftCount: 0 } : IH])),
    lastEditionChange: () => Promise.resolve(null),
    latestRules: () => Promise.resolve({ rules: 'v1' as const, formulaNumber: 0 }),
    activeSeason: () => Promise.resolve(null),
    editionForm: () =>
      Promise.resolve({
        edition: null,
        seasons: [],
        players: [],
        knowsStartTime: true,
        knowsSeries: true,
      }),
    publicationPreview: vi.fn(() => Promise.resolve(PREVIEW)),
    draftMatches: vi.fn(() => Promise.resolve(DRAFTS)),
    publishEdition: vi.fn((_editionId: string, _version: number, _mvp: string | null) => {
      published = true;
      return Promise.resolve({ publicationId: 'pub-1', announcement: 'sent' as const });
    }),
    ...changes,
  };
}

async function openPreview(admin: AdminSource) {
  openSite('/admin', { auth: ADMIN, admin });
  fireEvent.click(await screen.findByRole('tab', { name: '2. Ce qui va changer' }));
}

const askToPublish = async () => {
  press(await screen.findByRole('button', { name: 'Publier les résultats' }));
};
const chooseCora = async () => {
  fireEvent.change(await screen.findByLabelText('MVP de soirée'), { target: { value: 'p-Cora' } });
};
const confirm = () => {
  press(screen.getByRole('button', { name: 'Oui, publier' }));
};
const publish = async () => {
  await askToPublish();
  confirm();
};

describe('l’onglet « 2. Ce qui va changer »', () => {
  it('liste les notes par variation, et résume ce qui change', async () => {
    await openPreview(serving());

    const ratings = await screen.findByRole('list', { name: 'Notes après publication' });
    expect(
      within(ratings)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([
      expect.stringMatching(/Cora.*77.*80.*\+3.*Or/),
      expect.stringMatching(/Aurel.*74.*74/),
      expect.stringMatching(/Orin.*SUP · NOX.*70.*69.*−1.*Bronze/),
      expect.stringMatching(/Novice.*74.*Nouveau/),
    ]);
    expect(
      screen.getByText(
        '2 joueurs bougent. 2 joueurs changent de palier. 1 joueur reçoit sa première note de la saison. Vainqueur : Freljord.',
      ),
    ).toBeTruthy();
  });

  it('met les changements de palier à part', async () => {
    await openPreview(serving());

    const tiers = await screen.findByRole('list', { name: 'Changements de palier' });
    expect(within(tiers).getAllByRole('listitem')).toHaveLength(2);
  });

  it('dit qu’une édition ne change aucune note, et laisse publier', async () => {
    const offSeason = row('Cora', {
      ratingBefore: null,
      ratingAfter: null,
      tierBefore: null,
      tierAfter: null,
    });
    await openPreview(
      serving({
        publicationPreview: () =>
          Promise.resolve({
            version: 4,
            winnerTeam: null,
            eventMvpNickname: null,
            editionPlayers: [{ playerId: 'p-Cora', nickname: 'Cora' }],
            players: [offSeason],
          }),
      }),
    );

    expect(
      await screen.findByText('Cette édition ne change aucune note de la saison.'),
    ).toBeTruthy();
    expect(screen.getByText('Aucun joueur ne change de palier.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Publier les résultats' })).toBeTruthy();
  });

  it('publie à la version de l’aperçu, dit que l’annonce est partie et mène au récap', async () => {
    const admin = serving();
    await openPreview(admin);

    await publish();

    const link = await screen.findByRole('link', { name: 'Voir le récap →' });
    expect(link.getAttribute('href')).toBe('/event/e-ih?recap=pub-1');
    expect(admin.publishEdition).toHaveBeenCalledWith('e-ih', 4, null);
    expect(screen.getByText('Les résultats de « IH #6 » sont publiés.')).toBeTruthy();
    expect(screen.getByText('L’annonce est partie sur Discord.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Publier les résultats' })).toBeNull();
    // La relecture part après la publication : on l'attend.
    await vi.waitFor(() => {
      expect(admin.editions).toHaveBeenCalledTimes(2);
    });
  });

  it('publie avec le MVP choisi parmi les joueurs de l’édition, et l’annonce dans le résumé', async () => {
    const admin = serving();
    await openPreview(admin);

    const mvp = await screen.findByLabelText<HTMLSelectElement>('MVP de soirée');
    expect([...mvp.options].map((o) => o.text)).toEqual([
      'Pas de nouveau MVP (Sable le reste)',
      'Aurel',
      'Cora',
      'Sable',
    ]);
    // Le récap ne montre que le MVP que cette publication désigne (ADR 0048).
    expect(screen.queryByText(/MVP : /)).toBeNull();
    fireEvent.change(mvp, { target: { value: 'p-Cora' } });
    expect(screen.getByText(/Vainqueur : Freljord\. MVP : Cora\.$/)).toBeTruthy();
    await publish();

    expect(await screen.findByRole('link', { name: 'Voir le récap →' })).toBeTruthy();
    expect(admin.publishEdition).toHaveBeenCalledWith('e-ih', 4, 'p-Cora');
  });

  it('sans MVP encore désigné, propose de publier sans', async () => {
    await openPreview(
      serving({
        publicationPreview: () => Promise.resolve({ ...PREVIEW, eventMvpNickname: null }),
      }),
    );

    const mvp = await screen.findByLabelText<HTMLSelectElement>('MVP de soirée');
    expect(mvp.options[0]?.text).toBe('Pas de MVP');
    expect(screen.queryByText(/MVP : /)).toBeNull();
  });

  it('oublie le MVP choisi s’il n’est plus dans l’édition relue', async () => {
    const admin = serving({
      publicationPreview: vi
        .fn()
        .mockResolvedValueOnce(PREVIEW)
        .mockResolvedValue({
          ...PREVIEW,
          version: 5,
          editionPlayers: [{ playerId: 'p-Aurel', nickname: 'Aurel' }],
        }),
      publishEdition: vi
        .fn()
        .mockRejectedValueOnce(new CommandFailed('L’édition a changé.', 'stale_version'))
        .mockResolvedValue({ publicationId: 'pub-1', announcement: 'sent' }),
    });
    await openPreview(admin);

    fireEvent.change(await screen.findByLabelText('MVP de soirée'), {
      target: { value: 'p-Cora' },
    });
    await publish();
    await screen.findByText(/^Un autre admin a modifié cette édition entre-temps/);
    await publish();

    expect(await screen.findByRole('link', { name: 'Voir le récap →' })).toBeTruthy();
    expect(admin.publishEdition).toHaveBeenLastCalledWith('e-ih', 5, null);
  });

  it('si l’annonce échoue, donne le lien du récap à poster', async () => {
    await openPreview(
      serving({
        publishEdition: () => Promise.resolve({ publicationId: 'pub-1', announcement: 'failed' }),
      }),
    );

    await publish();

    expect(await screen.findByText(/^L’annonce Discord n’est pas confirmée/)).toBeTruthy();
    expect(screen.getByText(`${window.location.origin}/event/e-ih?recap=pub-1`)).toBeTruthy();
  });

  it('dit quand aucune annonce n’est prévue', async () => {
    await openPreview(
      serving({
        publishEdition: () =>
          Promise.resolve({ publicationId: 'pub-1', announcement: 'not_configured' }),
      }),
    );

    await publish();

    expect(await screen.findByText('Non annoncée : aucun salon Discord n’est réglé.')).toBeTruthy();
  });

  it('garde la confirmation et le lien du récap si la page n’arrive pas à se relire', async () => {
    await openPreview(
      serving({
        editions: vi.fn().mockResolvedValueOnce([IH]).mockRejectedValue(new Error('panne')),
      }),
    );

    await publish();

    expect(await screen.findByText('Impossible de charger les éditions.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Voir le récap →' })).toBeTruthy();
    expect(screen.getByText('L’annonce est partie sur Discord.')).toBeTruthy();
  });

  it('un échec laisse l’aperçu en place, avec le message', async () => {
    await openPreview(
      serving({
        publishEdition: () => Promise.reject(new CommandFailed('La base ne répond pas.')),
      }),
    );

    await publish();

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Le serveur a refusé : La base ne répond pas.',
    );
    expect(screen.getByRole('list', { name: 'Notes après publication' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Oui, publier' })).toBeTruthy();
  });

  it('si un autre admin a publié entre-temps, le dit, relit la page et ne publie plus rien', async () => {
    const admin = serving({
      editions: vi
        .fn()
        .mockResolvedValueOnce([IH])
        .mockResolvedValue([{ ...IH, draftCount: 0 }]),
      publicationPreview: vi
        .fn()
        .mockResolvedValueOnce(PREVIEW)
        .mockResolvedValue({ ...PREVIEW, version: 5, players: [] }),
      publishEdition: vi.fn(() =>
        Promise.reject(new CommandFailed('L’édition a changé.', 'stale_version')),
      ),
    });
    await openPreview(admin);

    await publish();

    expect(await screen.findByText('Aucun match n’attend d’être publié.')).toBeTruthy();
    expect(screen.getByText(/^Un autre admin a modifié cette édition entre-temps/)).toBeTruthy();
    expect(screen.queryByText('Brouillon')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Publier les résultats' })).toBeNull();
    expect(admin.publishEdition).toHaveBeenCalledOnce();
  });

  it('si un autre admin a seulement modifié le brouillon, relit l’aperçu et publie la nouvelle version', async () => {
    const admin = serving({
      publicationPreview: vi
        .fn()
        .mockResolvedValueOnce(PREVIEW)
        .mockResolvedValue({ ...PREVIEW, version: 5 }),
      publishEdition: vi
        .fn()
        .mockRejectedValueOnce(new CommandFailed('L’édition a changé.', 'stale_version'))
        .mockResolvedValue({ publicationId: 'pub-1', announcement: 'sent' }),
    });
    await openPreview(admin);

    await publish();
    await screen.findByText(/^Un autre admin a modifié cette édition entre-temps/);
    await publish();

    expect(await screen.findByRole('link', { name: 'Voir le récap →' })).toBeTruthy();
    expect(admin.publishEdition).toHaveBeenLastCalledWith('e-ih', 5, null);
    expect(screen.queryByText(/^Un autre admin a modifié/)).toBeNull();
  });

  it('dit que l’aperçu n’a pas pu être chargé', async () => {
    await openPreview(serving({ publicationPreview: () => Promise.reject(new Error('panne')) }));

    expect((await screen.findByRole('alert')).textContent).toBe('Impossible de charger l’aperçu.');
  });

  it('dit qu’aucun match n’attend d’être publié', async () => {
    await openPreview(serving({ editions: () => Promise.resolve([{ ...IH, draftCount: 0 }]) }));

    expect(await screen.findByText('Aucun match n’attend d’être publié.')).toBeTruthy();
  });
});

describe('la confirmation avant de publier', () => {
  const question = async () => {
    const text = await screen.findByText('Publier les résultats de « IH #6 » ?');
    return text.parentElement?.textContent ?? '';
  };

  it('résume ce qui part, et ne publie rien avant le oui', async () => {
    const admin = serving();
    await openPreview(admin);

    await askToPublish();

    const text = await question();
    expect(text).toContain('3 matchs. 2 joueurs bougent. Pas de nouveau MVP (Sable le reste).');
    expect(text).toContain('L’annonce part aussi sur Discord, si un salon y est réglé.');
    expect(admin.publishEdition).not.toHaveBeenCalled();
  });

  it('nomme le MVP choisi', async () => {
    await openPreview(serving());
    await chooseCora();

    await askToPublish();

    expect(await question()).toContain('3 matchs. 2 joueurs bougent. MVP : Cora.');
  });

  it('dit l’absence de MVP, et accorde un seul match', async () => {
    await openPreview(
      serving({
        publicationPreview: () => Promise.resolve({ ...PREVIEW, eventMvpNickname: null }),
        draftMatches: () => Promise.resolve([draftOf('e-ih')]),
      }),
    );

    await askToPublish();

    expect(await question()).toContain('1 match. 2 joueurs bougent. Pas de MVP.');
  });

  it('annulée, ne publie rien, garde le MVP choisi et rend le focus au bouton', async () => {
    const admin = serving();
    await openPreview(admin);
    await chooseCora();
    await askToPublish();

    press(screen.getByRole('button', { name: 'Annuler' }));

    expect(screen.queryByRole('button', { name: 'Oui, publier' })).toBeNull();
    expect(admin.publishEdition).not.toHaveBeenCalled();
    expect(screen.getByLabelText<HTMLSelectElement>('MVP de soirée').value).toBe('p-Cora');
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Publier les résultats' }),
    );
  });

  it('prend le focus à l’ouverture', async () => {
    await openPreview(serving());

    await askToPublish();

    expect(document.activeElement?.textContent).toContain('Publier les résultats de « IH #6 » ?');
  });

  it('se ferme avec Échap, sans rien publier', async () => {
    const admin = serving();
    await openPreview(admin);
    await askToPublish();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(admin.publishEdition).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Publier les résultats' }),
    );
  });

  it('ne prend pas pour un oui le second clic d’un double clic sur « Publier les résultats »', async () => {
    const admin = serving();
    await openPreview(admin);
    await askToPublish();

    fireEvent.click(screen.getByRole('button', { name: 'Oui, publier' }), { detail: 2 });

    expect(admin.publishEdition).not.toHaveBeenCalled();
    expect(await question()).toContain('3 matchs.');
  });

  it('ne publie qu’une fois sur un double clic', async () => {
    const sent = later<PublicationResult>();
    const admin = serving({ publishEdition: vi.fn(() => sent.promise) });
    await openPreview(admin);
    await askToPublish();

    confirm();
    confirm();

    expect(admin.publishEdition).toHaveBeenCalledOnce();
    await act(async () => {
      sent.answer({ publicationId: 'pub-1', announcement: 'sent' });
      await sent.promise;
    });
  });

  it('se ferme si l’édition a changé, pour que l’admin relise le nouvel aperçu', async () => {
    const admin = serving({
      draftMatches: vi
        .fn()
        .mockResolvedValueOnce(DRAFTS)
        .mockResolvedValue([draftOf('e-ih')]),
      publishEdition: vi.fn(() =>
        Promise.reject(new CommandFailed('L’édition a changé.', 'stale_version')),
      ),
    });
    await openPreview(admin);
    await publish();
    await screen.findByText(/^Un autre admin a modifié cette édition entre-temps/);

    await askToPublish();

    expect(await question()).toContain('1 match. ');
    expect(admin.publishEdition).toHaveBeenCalledOnce();
  });

  it('compte les matchs après avoir lu l’aperçu, jamais avant', async () => {
    const preview = later<NamedPreview>();
    const admin = serving({ publicationPreview: () => preview.promise });
    await openPreview(admin);
    expect(admin.draftMatches).not.toHaveBeenCalled();

    await act(async () => {
      preview.answer(PREVIEW);
      await preview.promise;
    });

    expect(admin.draftMatches).toHaveBeenCalledExactlyOnceWith('e-ih');
  });

  const refusing = () =>
    serving({
      publishEdition: () =>
        Promise.reject(new CommandFailed('Seul un admin de l’organisation peut le faire.')),
    });

  it('refusée par le serveur, reste ouverte avec le motif', async () => {
    await openPreview(refusing());

    await publish();

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Le serveur a refusé : Seul un admin de l’organisation peut le faire.',
    );
    expect(await question()).toContain('3 matchs.');
  });

  it('annulée après un refus, efface le motif', async () => {
    await openPreview(refusing());
    await publish();
    await screen.findByRole('alert');

    press(screen.getByRole('button', { name: 'Annuler' }));

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('ne se propose pas si les matchs n’ont pas pu être comptés', async () => {
    await openPreview(serving({ draftMatches: () => Promise.reject(new Error('hors ligne')) }));

    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Publier les résultats' })).toBeNull();
  });
});

describe('publier quand plusieurs éditions attendent', () => {
  it('montre l’aperçu et le bandeau de l’édition choisie, et la publie', async () => {
    const admin = servingDrafts([DRAFT_INHOUSE, DRAFT_LEAGUE]);
    await openTab(admin, PUBLISH_TAB);
    expect(await screen.findAllByText('Joueur de e-ih')).not.toHaveLength(0);
    expect(screen.getByText(/^Admin de e-ih a modifié/)).toBeTruthy();

    chooseEdition('e-ligue');

    expect(screen.queryAllByText('Joueur de e-ih')).toHaveLength(0);
    expect(await screen.findAllByText('Joueur de e-ligue')).not.toHaveLength(0);
    expect(screen.getByText(/^Admin de e-ligue a modifié/)).toBeTruthy();
    expect(screen.queryByText(/^Admin de e-ih a modifié/)).toBeNull();
    expect(
      screen.getByRole('heading', { name: 'Publier « Ligue D1 #4 · 04/12/2026 »' }),
    ).toBeTruthy();
    await publishShown();
    expect(admin.publishEdition).toHaveBeenCalledExactlyOnceWith('e-ligue', 4, null);
    expect(
      await screen.findByText('Les résultats de « Ligue D1 #4 · 04/12/2026 » sont publiés.'),
    ).toBeTruthy();
  });

  it('après la publication, revient à une édition en brouillon et garde le message', async () => {
    const admin = servingDrafts([DRAFT_INHOUSE, DRAFT_LEAGUE, DRAFT_CLOSED]);
    await openTab(admin, PUBLISH_TAB);
    chooseEdition('e-ligue');

    await publishShown();

    expect(
      await screen.findByText('Les résultats de « Ligue D1 #4 · 04/12/2026 » sont publiés.'),
    ).toBeTruthy();
    expect(await screen.findAllByText('Joueur de e-ih')).not.toHaveLength(0);
    await vi.waitFor(() => {
      expect(admin.editions).toHaveBeenCalledTimes(2);
    });
    expect(editionList().value).toBe('e-ih');
    expect([...editionList().options].map((o) => o.value)).toEqual(['e-close', 'e-ih']);
    expect(screen.getByRole('link', { name: 'Voir le récap →' }).getAttribute('href')).toBe(
      '/event/e-ligue?recap=pub-e-ligue',
    );
  });

  it('nomme la dernière édition qui reste, sous le message de celle qui vient d’être publiée', async () => {
    await openTab(servingDrafts([DRAFT_INHOUSE, DRAFT_LEAGUE]), PUBLISH_TAB);

    await publishShown();

    expect(
      await screen.findByText('Les résultats de « IH #6 · 18/12/2026 » sont publiés.'),
    ).toBeTruthy();
    expect(
      await screen.findByRole('heading', { name: 'Publier « Ligue D1 #4 · 04/12/2026 »' }),
    ).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: 'Édition à publier' })).toBeNull();
  });

  it('montre de nouveau l’aperçu d’une édition publiée qui a reçu d’autres brouillons', async () => {
    const admin = servingDrafts([DRAFT_INHOUSE, DRAFT_LEAGUE], {
      editions: () => Promise.resolve([DRAFT_INHOUSE, DRAFT_LEAGUE]),
    });
    await openTab(admin, PUBLISH_TAB);
    await publishShown();
    await screen.findByText('Les résultats de « IH #6 · 18/12/2026 » sont publiés.');
    await vi.waitFor(() => {
      expect(editionList().options).toHaveLength(2);
    });

    chooseEdition('e-ih');

    expect(await screen.findAllByText('Joueur de e-ih')).not.toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Publier les résultats' })).toBeTruthy();
  });

  it('ignore l’aperçu d’une édition quittée, arrivé après celui de la nouvelle', async () => {
    const slow = later<NamedPreview>();
    const admin = servingDrafts([DRAFT_INHOUSE, DRAFT_LEAGUE], {
      publicationPreview: (editionId) =>
        editionId === 'e-ih' ? slow.promise : Promise.resolve(previewOf(editionId)),
    });
    await openTab(admin, PUBLISH_TAB);
    chooseEdition('e-ligue');
    await screen.findAllByText('Joueur de e-ligue');

    await act(async () => {
      slow.answer(previewOf('e-ih'));
      await slow.promise;
    });

    expect(screen.queryAllByText('Joueur de e-ih')).toHaveLength(0);
    expect(screen.getAllByText('Joueur de e-ligue')).not.toHaveLength(0);
  });

  it('ne garde ni le MVP ni le refus d’une édition à l’autre', async () => {
    const admin = servingDrafts([DRAFT_INHOUSE, DRAFT_LEAGUE], {
      publishEdition: () => Promise.reject(new CommandFailed('La base ne répond pas.')),
    });
    await openTab(admin, PUBLISH_TAB);
    fireEvent.change(await screen.findByLabelText('MVP de soirée'), {
      target: { value: 'p-Cora' },
    });
    await publishShown();
    await screen.findByRole('alert');

    chooseEdition('e-ligue');

    expect((await screen.findByLabelText<HTMLSelectElement>('MVP de soirée')).value).toBe('');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('bloque la liste pendant l’envoi, puis la rend si le serveur refuse', async () => {
    const sent = later<PublicationResult>();
    await openTab(
      servingDrafts([DRAFT_INHOUSE, DRAFT_LEAGUE], { publishEdition: () => sent.promise }),
      PUBLISH_TAB,
    );

    await publishShown();

    expect(editionList().disabled).toBe(true);
    await act(async () => {
      sent.refuse(new CommandFailed('La base ne répond pas.'));
      await sent.promise.catch(() => undefined);
    });
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(editionList().disabled).toBe(false);
  });

  it('dit pourquoi une édition d’une saison clôturée ne se publie pas, avec son aperçu', async () => {
    await openTab(servingDrafts([DRAFT_INHOUSE, DRAFT_CLOSED]), PUBLISH_TAB);

    chooseEdition('e-close');

    expect(await screen.findAllByText('Joueur de e-close')).not.toHaveLength(0);
    const card = screen.getByRole('region', { name: 'À publier' });
    const reason = 'Saison 2 est clôturée, ses notes sont figées : cette édition ne se publie pas.';
    expect(within(card).getByText(reason)).toBeTruthy();
    expect(within(screen.getByRole('tabpanel')).getByText(reason)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Publier les résultats' })).toBeNull();
    expect(screen.queryByLabelText('MVP de soirée')).toBeNull();
  });

  it('nomme l’édition qu’un autre admin a publiée entre-temps, quand la page passe à une autre', async () => {
    const admin = servingDrafts([DRAFT_INHOUSE, DRAFT_LEAGUE], {
      editions: vi
        .fn()
        .mockResolvedValueOnce([DRAFT_INHOUSE, DRAFT_LEAGUE])
        .mockResolvedValue([{ ...DRAFT_INHOUSE, draftCount: 0 }, DRAFT_LEAGUE]),
      publishEdition: () =>
        Promise.reject(new CommandFailed('L’édition a changé.', 'stale_version')),
    });
    await openTab(admin, PUBLISH_TAB);

    await publishShown();

    expect(
      await screen.findByText(
        'Un autre admin a modifié « IH #6 · 18/12/2026 » entre-temps : elle n’a plus rien à publier. La page montre maintenant une autre édition.',
      ),
    ).toBeTruthy();
    expect(await screen.findAllByText('Joueur de e-ligue')).not.toHaveLength(0);
    expect(screen.queryByText(/a modifié cette édition entre-temps/)).toBeNull();
  });

  it('oublie « modifiée entre-temps » quand l’admin choisit une autre édition', async () => {
    const admin = servingDrafts([DRAFT_INHOUSE, DRAFT_LEAGUE], {
      publishEdition: () =>
        Promise.reject(new CommandFailed('L’édition a changé.', 'stale_version')),
    });
    await openTab(admin, PUBLISH_TAB);
    await publishShown();
    await screen.findByText(/^Un autre admin a modifié cette édition entre-temps/);

    chooseEdition('e-ligue');

    expect(screen.queryByText(/^Un autre admin a modifié/)).toBeNull();
  });

  it('si la saison vient d’être clôturée, relit la page, dit pourquoi et retire le bouton', async () => {
    const admin = servingDrafts([DRAFT_CLOSED], {
      editions: vi
        .fn()
        .mockResolvedValueOnce([{ ...DRAFT_CLOSED, season: DRAFT_INHOUSE.season }])
        .mockResolvedValue([DRAFT_CLOSED]),
      publishEdition: () =>
        Promise.reject(new CommandFailed('La saison est clôturée.', 'season_closed')),
    });
    await openTab(admin, PUBLISH_TAB);

    await publishShown();

    const panel = screen.getByRole('tabpanel');
    expect(await within(panel).findByText(/^Saison 2 est clôturée/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Publier les résultats' })).toBeNull();
  });
});

describe('le focus, à la publication', () => {
  it('va à l’annonce du résultat, qui remplace l’aperçu', async () => {
    await openPreview(serving());

    await publish();

    const link = await screen.findByRole('link', { name: 'Voir le récap →' });
    await vi.waitFor(() => {
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement?.contains(link)).toBe(true);
    });
  });

  it('reste sur le bouton après un refus', async () => {
    await openPreview(
      serving({ publishEdition: () => Promise.reject(new CommandFailed('Refusé.')) }),
    );

    await publish();

    await screen.findByText(/Le serveur a refusé : Refusé/);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Oui, publier' }));
  });

  it('va au message quand un autre admin a modifié l’édition', async () => {
    await openPreview(
      serving({
        publishEdition: () => Promise.reject(new CommandFailed('Périmée.', 'stale_version')),
      }),
    );

    await publish();

    const message = await screen.findByText(/Un autre admin a modifié/);
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(message);
    });
  });
});
