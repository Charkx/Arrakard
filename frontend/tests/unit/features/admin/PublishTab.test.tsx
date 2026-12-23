import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandFailed, type AdminSource } from '#src/data/admin-source.ts';
import type { AdminEdition } from '#src/features/admin/admin.ts';
import type { NamedPreview, NamedPreviewRow } from '#src/features/admin/preview.ts';
import { openSite, REFUSED } from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const ADMIN = {
  currentUser: () =>
    Promise.resolve({ name: 'Kinox', role: 'admin', adminExpired: false } as const),
  signIn: () => Promise.resolve(),
  signOut: () => Promise.resolve(),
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

/** Une source où « IH #6 » attend d'être publiée ; une fois publiée, plus rien n'attend. */
function serving(changes: Partial<AdminSource> = {}) {
  let published = false;
  return {
    ...REFUSED,
    editions: vi.fn(() => Promise.resolve([published ? { ...IH, draftCount: 0 } : IH])),
    lastEditionChange: () => Promise.resolve(null),
    ratingRules: () => Promise.resolve('v1' as const),
    activeSeason: () => Promise.resolve(null),
    editionForm: () => Promise.resolve({ edition: null, seasons: [], players: [] }),
    publicationPreview: vi.fn(() => Promise.resolve(PREVIEW)),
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

const publish = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Publier les résultats' }));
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
    expect(link.getAttribute('href')).toBe('/recap/pub-1');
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
    expect(screen.getByText(`${window.location.origin}/recap/pub-1`)).toBeTruthy();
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
    expect(screen.getByRole('button', { name: 'Publier les résultats' })).toBeTruthy();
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
