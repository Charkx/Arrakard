import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandFailed, type ActiveSeason, type AdminSource } from '#src/data/admin-source.ts';
import type { AuthSource, SignedInUser } from '#src/data/auth-source.ts';
import type { AdminEdition, DraftMatch, EditionChange } from '#src/features/admin/admin.ts';
import {
  ADMIN_ACCOUNT,
  chooseEdition,
  DRAFT_INHOUSE,
  DRAFT_LEAGUE,
  draftOf,
  editionList,
  ENTRY_TAB,
  later,
  openTab,
  servingDrafts,
} from '#support/draft-editions.tsx';
import { NOBODY, openSite } from '#support/render.tsx';
import { press } from '#support/press.ts';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

const LIGUE: AdminEdition = {
  editionId: 'e-ligue',
  name: 'Ligue D1 #4',
  type: 'league_div1',
  date: '2026-11-09',
  season: { id: 's-3', name: 'Saison 3', status: 'open' },
  closedAt: null,
  hasPublishedResults: true,
  hasPublishedFinal: false,
  draftCount: 2,
  capacity: null,
  registrationCount: 0,
};

const NOEL: AdminEdition = {
  ...LIGUE,
  editionId: 'e-noel',
  name: 'Tournoi de Noël',
  type: 'tournament',
  date: '2099-12-20',
  hasPublishedResults: false,
  draftCount: 0,
  capacity: 20,
  registrationCount: 11,
};

const DRAFTS: DraftMatch[] = [
  { matchNumber: 3, matchday: 4, isFinal: false, teamA: 'ZAU', teamB: 'NOX', winnerTeam: 'NOX' },
  { matchNumber: 4, matchday: null, isFinal: true, teamA: 'NOX', teamB: 'FRE', winnerTeam: 'FRE' },
];

function authAs(user: SignedInUser | null): AuthSource {
  return {
    ...NOBODY,
    currentUser: () => Promise.resolve(user),
  };
}

/** Une source admin en mémoire : ses éditions, sa saison active, et les commandes reçues. */
function serving(
  editions: AdminEdition[] = [LIGUE],
  active: ActiveSeason | null = { id: 's-3', name: 'Saison 3' },
  lastChange: EditionChange | null = null,
) {
  let season = active;
  return {
    editions: vi.fn(() => Promise.resolve(editions)),
    draftMatches: vi.fn((_editionId: string) => Promise.resolve(DRAFTS)),
    editionMatches: () => Promise.resolve([]),
    registrations: () => Promise.resolve([]),
    removeRegistration: () => Promise.reject(new Error('Hors sujet.')),
    correctMatch: () => Promise.reject(new Error('Hors sujet.')),
    correctSeries: () => Promise.reject(new Error('Hors sujet.')),
    deleteMatch: () => Promise.reject(new Error('Hors sujet.')),
    changeEventMvp: () => Promise.reject(new Error('Hors sujet.')),
    lastEditionChange: vi.fn((_editionId: string) => Promise.resolve(lastChange)),
    latestRules: () => Promise.resolve({ rules: 'v1' as const, formulaNumber: 0 }),
    activeSeason: vi.fn(() => Promise.resolve(season)),
    openSeason: vi.fn((name: string) => {
      season = { id: 's-new', name: name.trim() };
      return Promise.resolve();
    }),
    closeSeason: vi.fn(() => {
      season = null;
      return Promise.resolve();
    }),
    rosters: () => Promise.resolve({ teams: [], archivedTeams: [], players: [] }),
    createTeam: () => Promise.resolve(),
    transferPlayer: () => Promise.resolve(),
    changeTeamColor: () => Promise.resolve(),
    changeTeamLogo: () => Promise.resolve(),
    changeTeamDivisions: () => Promise.resolve(),
    archiveTeam: () => Promise.resolve(),
    renameTeam: () => Promise.resolve(),
    restoreTeam: () => Promise.resolve(),
    profiles: () => Promise.resolve([]),
    mergePlayers: () => Promise.resolve(),
    linkDiscordAccount: () => Promise.resolve(),
    renamePlayer: () => Promise.resolve(),
    editionForm: () =>
      Promise.resolve({
        edition: null,
        knowsStartTime: true,
        knowsSeries: true,
        seasons: [{ id: 's-3', name: 'Saison 3', status: 'open' as const }],
        players: [],
      }),
    createEdition: () => Promise.reject(new Error('Hors sujet.')),
    updateEdition: () => Promise.reject(new Error('Hors sujet.')),
    archiveEdition: () => Promise.reject(new Error('Hors sujet.')),
    closeEdition: () => Promise.reject(new Error('Hors sujet.')),
    recordMatch: () => Promise.reject(new Error('Hors sujet.')),
    scheduledMatches: () => Promise.reject(new Error('Hors sujet.')),
    scheduleMatch: () => Promise.reject(new Error('Hors sujet.')),
    correctScheduledMatch: () => Promise.reject(new Error('Hors sujet.')),
    ruleScheduledMatch: () => Promise.reject(new Error('Hors sujet.')),
    deleteScheduledMatch: () => Promise.reject(new Error('Hors sujet.')),
    importDirectory: () => Promise.reject(new Error('Hors sujet.')),
    importedIn: () => Promise.reject(new Error('Hors sujet.')),
    importEdition: () => Promise.reject(new Error('Hors sujet.')),
    publicationPreview: () => Promise.reject(new Error('Hors sujet.')),
    publishEdition: () => Promise.reject(new Error('Hors sujet.')),
    simulateRules: () => Promise.reject(new Error('Hors sujet.')),
    publishPatchNote: () => Promise.reject(new Error('Hors sujet.')),
    followedChannels: () => Promise.reject(new Error('Hors sujet.')),
    followChannel: () => Promise.reject(new Error('Hors sujet.')),
    unfollowChannel: () => Promise.reject(new Error('Hors sujet.')),
    reorderFollowedChannels: () => Promise.reject(new Error('Hors sujet.')),
  } satisfies AdminSource;
}

const ADMIN: SignedInUser = { accountId: 'u-1', name: 'Kinox', role: 'admin', adminExpired: false };

describe('l’espace admin', () => {
  it('montre à un admin les éditions de la saison, avec leurs brouillons', async () => {
    openSite('/admin', { auth: authAs(ADMIN), admin: serving() });

    const season = await screen.findByRole('region', { name: 'Saison 3 · en cours' });
    const row = within(season).getByRole('row', { name: /Ligue D1 #4/ });
    expect(within(row).getByRole('cell', { name: 'Ligue · Division 1' })).toBeTruthy();
    expect(within(row).getByText('09/11/2026')).toBeTruthy();
    expect(within(row).getByText('2 brouillons')).toBeTruthy();
    expect(within(row).getByRole('link', { name: 'Ligue D1 #4' }).getAttribute('href')).toBe(
      '/event/e-ligue',
    );
    expect(screen.getByText('Connecté : Kinox · admin d’Arrakis')).toBeTruthy();
  });

  it('dit qu’il n’y a encore aucune édition', async () => {
    openSite('/admin', { auth: authAs(ADMIN), admin: serving([]) });

    expect(await screen.findByText('Aucune édition pour l’instant.')).toBeTruthy();
  });

  it('renvoie un visiteur vers la connexion', async () => {
    openSite('/admin', { auth: authAs(null), admin: serving() });

    expect(await screen.findByRole('heading', { level: 1, name: 'Connexion' })).toBeTruthy();
    expect(screen.getByTestId('address').textContent).toBe('/login');
  });

  it('dit à un simple membre que l’espace est réservé aux admins', async () => {
    const admin = serving();
    openSite('/admin', {
      auth: authAs({ accountId: 'u-1', name: 'Lanterne', role: 'member', adminExpired: false }),
      admin,
    });

    expect(await screen.findByText('Cet espace est réservé aux admins d’Arrakis.')).toBeTruthy();
    expect(screen.getByTestId('address').textContent).toBe('/admin');
    expect(admin.editions).not.toHaveBeenCalled();
  });

  it('demande à un admin non revérifié depuis 7 jours de se reconnecter', async () => {
    openSite('/admin', {
      auth: authAs({ accountId: 'u-1', name: 'Kinox', role: 'admin', adminExpired: true }),
      admin: serving(),
    });

    expect(
      await screen.findByText('Ton rôle d’admin doit être revérifié : reconnecte-toi.'),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Se reconnecter' }).getAttribute('href')).toBe(
      '/login',
    );
  });

  it('dit que les éditions n’ont pas pu être chargées', async () => {
    openSite('/admin', {
      auth: authAs(ADMIN),
      admin: { ...serving(), editions: () => Promise.reject(new Error('refusé')) },
    });

    expect(await screen.findByText('Impossible de charger les éditions.')).toBeTruthy();
  });

  it('clôture la saison active après confirmation, puis propose d’ouvrir la suivante', async () => {
    const admin = serving();
    openSite('/admin', { auth: authAs(ADMIN), admin });

    fireEvent.click(await screen.findByRole('button', { name: 'Clôturer la saison' }));
    expect(screen.getByText(/Clôturer Saison 3 \? Ses notes seront figées/)).toBeTruthy();
    expect(admin.closeSeason).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Oui, clôturer' }));

    expect(await screen.findByText(/Aucune saison n’est ouverte/)).toBeTruthy();
    expect(admin.closeSeason).toHaveBeenCalledWith('s-3');
  });

  it('annule la clôture sans rien envoyer', async () => {
    const admin = serving();
    openSite('/admin', { auth: authAs(ADMIN), admin });

    fireEvent.click(await screen.findByRole('button', { name: 'Clôturer la saison' }));
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(screen.getByText('Saison 3 est la saison active.')).toBeTruthy();
    expect(admin.closeSeason).not.toHaveBeenCalled();
  });

  it('ouvre une saison quand aucune ne l’est', async () => {
    const admin = serving([LIGUE], null);
    openSite('/admin', { auth: authAs(ADMIN), admin });

    fireEvent.change(await screen.findByLabelText('Nom de la saison'), {
      target: { value: ' Saison 4 ' },
    });
    fireEvent.change(screen.getByLabelText('Année'), { target: { value: '2027' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir la saison' }));

    expect(await screen.findByText('Saison 4 est la saison active.')).toBeTruthy();
    // Le serveur retire les espaces autour du nom (contrat `openSeasonRequest`).
    expect(admin.openSeason).toHaveBeenCalledWith(' Saison 4 ', 2027);
  });

  it('dit ce que le serveur a refusé', async () => {
    const admin = {
      ...serving([LIGUE], null),
      openSeason: () =>
        Promise.reject(new CommandFailed('Une saison s’appelle déjà « Saison 3 ».')),
    };
    openSite('/admin', { auth: authAs(ADMIN), admin });

    fireEvent.change(await screen.findByLabelText('Nom de la saison'), {
      target: { value: 'Saison 3' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir la saison' }));

    expect(
      await screen.findByText('Le serveur a refusé : Une saison s’appelle déjà « Saison 3 ».'),
    ).toBeTruthy();
  });

  it('résume l’édition à publier, la prochaine et la formule en vigueur', async () => {
    openSite('/admin', { auth: authAs(ADMIN), admin: serving([LIGUE, NOEL]) });

    const toPublish = await screen.findByRole('region', { name: 'À publier' });
    expect(within(toPublish).getByText('Ligue D1 #4')).toBeTruthy();
    expect(within(toPublish).getByText('Brouillon')).toBeTruthy();
    const next = screen.getByRole('region', { name: 'Prochain événement' });
    expect(within(next).getByText('Tournoi de Noël')).toBeTruthy();
    expect(within(next).getByText('11 / 20 inscrits')).toBeTruthy();
    const rules = screen.getByRole('region', { name: 'Formule de note' });
    expect(within(rules).getByText('v1.0')).toBeTruthy();
    const notes = within(rules).getByRole('link', { name: /Notes de patch/ });
    expect(notes.getAttribute('href')).toBe('/patch-notes');
  });

  it('sans capacité, la prochaine édition ne compte que ses inscrits', async () => {
    openSite('/admin', {
      auth: authAs(ADMIN),
      admin: serving([{ ...NOEL, type: 'inhouse', capacity: null }]),
    });

    const next = await screen.findByRole('region', { name: 'Prochain événement' });
    expect(within(next).getByText('11 inscrits')).toBeTruthy();
  });

  it('prévient quand un autre admin a modifié le brouillon à publier', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-22T21:00:00Z'));
    const admin = serving([LIGUE], undefined, {
      byMe: false,
      adminName: 'Sirocco',
      changedAt: '2026-12-22T20:58:00Z',
    });
    openSite('/admin', { auth: authAs(ADMIN), admin });

    expect(
      await screen.findByText(
        'Sirocco a modifié ce brouillon il y a 2 min. Si un autre admin l’ouvre en même temps, il sera prévenu avant d’écraser tes changements.',
      ),
    ).toBeTruthy();
    expect(admin.lastEditionChange).toHaveBeenCalledWith('e-ligue');
  });

  it('dit « un autre admin » quand son nom n’est pas connu, et « à l’instant » sous une minute', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-22T21:00:00Z'));
    openSite('/admin', {
      auth: authAs(ADMIN),
      admin: serving([LIGUE], undefined, {
        byMe: false,
        adminName: null,
        changedAt: '2026-12-22T20:59:40Z',
      }),
    });

    expect(
      await screen.findByText(
        'Un autre admin a modifié ce brouillon à l’instant. Si un autre admin l’ouvre en même temps, il sera prévenu avant d’écraser tes changements.',
      ),
    ).toBeTruthy();
  });

  it('ne prévient de rien quand la dernière modification est la sienne', async () => {
    openSite('/admin', {
      auth: authAs(ADMIN),
      admin: serving([LIGUE], undefined, {
        byMe: true,
        adminName: 'Kinox',
        changedAt: '2026-12-22T20:58:00Z',
      }),
    });

    expect(await screen.findByRole('region', { name: 'À publier' })).toBeTruthy();
    expect(screen.queryByText(/a modifié ce brouillon/)).toBeNull();
  });

  it('ne lit pas le journal quand rien n’attend d’être publié', async () => {
    const admin = serving([{ ...LIGUE, draftCount: 0 }]);
    openSite('/admin', { auth: authAs(ADMIN), admin });

    expect(await screen.findByText('Rien à publier')).toBeTruthy();
    expect(admin.lastEditionChange).not.toHaveBeenCalled();
  });

  it('dit quand il n’y a rien à publier ni d’édition prévue', async () => {
    openSite('/admin', {
      auth: authAs(ADMIN),
      admin: serving([{ ...LIGUE, draftCount: 0 }]),
    });

    const toPublish = await screen.findByRole('region', { name: 'À publier' });
    expect(within(toPublish).getByText('Rien à publier')).toBeTruthy();
    const next = screen.getByRole('region', { name: 'Prochain événement' });
    expect(within(next).getByText('Aucune édition prévue')).toBeTruthy();
  });

  it('montre la liste des éditions et le formulaire de création dans l’onglet Événements', async () => {
    openSite('/admin', { auth: authAs(ADMIN), admin: serving() });

    expect(
      (await screen.findByRole('tab', { name: 'Événements' })).getAttribute('aria-selected'),
    ).toBe('true');
    const panel = screen.getByRole('tabpanel');
    expect(await within(panel).findByRole('heading', { name: 'Nouvelle édition' })).toBeTruthy();
    expect(await within(panel).findByRole('button', { name: 'Créer l’édition' })).toBeTruthy();
    expect(await within(panel).findByRole('region', { name: 'Saison 3 · en cours' })).toBeTruthy();
  });

  it('liste les matchs en brouillon de l’édition à publier, et mène à la saisie et à l’import', async () => {
    const admin = serving();
    openSite('/admin', { auth: authAs(ADMIN), admin });

    fireEvent.click(await screen.findByRole('tab', { name: '1. Saisie des résultats' }));

    const panel = screen.getByRole('tabpanel');
    expect(
      await within(panel).findByRole('heading', { name: /Ligue D1 #4 · 9 novembre 2026/ }),
    ).toBeTruthy();
    expect(admin.draftMatches).toHaveBeenCalledWith('e-ligue');
    const rows = await within(panel).findAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      'J4ZAUvsNOXVainqueurNOX',
      'FinaleNOXvsFREVainqueurFRE',
    ]);
    expect(
      within(panel).getByRole('link', { name: 'Saisir un match à la main' }).getAttribute('href'),
    ).toBe('/admin/editions/e-ligue/match');
    expect(
      within(panel).getByRole('link', { name: 'Importer le fichier Excel' }).getAttribute('href'),
    ).toBe('/admin/editions/e-ligue');
  });

  it.each([
    ['In House', 'inhouse', 2],
    ['ligue', 'league_div1', 0],
  ] as const)('en %s, compte les emblèmes de région des brouillons', async (_case, type, count) => {
    const draft = DRAFTS[0];
    if (!draft) throw new Error('Pas de brouillon.');
    const admin = {
      ...serving([{ ...LIGUE, type }]),
      draftMatches: () => Promise.resolve([{ ...draft, teamA: 'Zaun', teamB: 'Noxus' }]),
    };
    openSite('/admin', { auth: authAs(ADMIN), admin });

    fireEvent.click(await screen.findByRole('tab', { name: '1. Saisie des résultats' }));
    const row = await within(screen.getByRole('tabpanel')).findByRole('listitem');

    expect(row.querySelectorAll('.ak-crest svg')).toHaveLength(count);
  });

  it('dit qu’aucun match n’attend d’être publié', async () => {
    const admin = serving([{ ...LIGUE, draftCount: 0 }]);
    openSite('/admin', { auth: authAs(ADMIN), admin });

    fireEvent.click(await screen.findByRole('tab', { name: '1. Saisie des résultats' }));

    expect(screen.getByText(/Aucun match en brouillon/)).toBeTruthy();
    expect(admin.draftMatches).not.toHaveBeenCalled();
  });

  it('dit que les brouillons n’ont pas pu être chargés', async () => {
    openSite('/admin', {
      auth: authAs(ADMIN),
      admin: { ...serving(), draftMatches: () => Promise.reject(new Error('refusé')) },
    });

    fireEvent.click(await screen.findByRole('tab', { name: '1. Saisie des résultats' }));

    expect(await screen.findByText('Impossible de charger les matchs en brouillon.')).toBeTruthy();
  });
});

describe('l’espace admin quand plusieurs éditions attendent', () => {
  it('ne montre jamais les brouillons d’une autre édition dans la saisie', async () => {
    const slow = later<DraftMatch[]>();
    const admin = servingDrafts([DRAFT_INHOUSE, DRAFT_LEAGUE], {
      draftMatches: (editionId) =>
        editionId === 'e-ligue' ? slow.promise : Promise.resolve([draftOf(editionId)]),
    });
    await openTab(admin, ENTRY_TAB);
    await screen.findByText('Équipe de e-ih');

    chooseEdition('e-ligue');

    expect(screen.getByRole('heading', { name: 'Ligue D1 #4 · 4 décembre 2026' })).toBeTruthy();
    expect(screen.queryByText('Équipe de e-ih')).toBeNull();
    slow.answer([draftOf('e-ligue')]);
    expect(await screen.findByText('Équipe de e-ligue')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: 'Saisir un match à la main' }).getAttribute('href'),
    ).toBe('/admin/editions/e-ligue/match');
  });

  it('garde l’édition choisie quand la page se relit', async () => {
    const admin = servingDrafts([DRAFT_INHOUSE, DRAFT_LEAGUE], {
      openSeason: () => Promise.resolve(),
    });
    openSite('/admin', { auth: ADMIN_ACCOUNT, admin });
    await screen.findByRole('region', { name: 'À publier' });
    chooseEdition('e-ligue');

    fireEvent.change(screen.getByLabelText('Nom de la saison'), { target: { value: 'Saison 4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir la saison' }));

    await vi.waitFor(() => {
      expect(admin.editions).toHaveBeenCalledTimes(2);
    });
    expect(editionList().value).toBe('e-ligue');
  });

  it('ne saute pas vers une édition plus récente quand la page se relit', async () => {
    const admin = servingDrafts([DRAFT_LEAGUE], {
      editions: vi
        .fn()
        .mockResolvedValueOnce([DRAFT_LEAGUE])
        .mockResolvedValue([DRAFT_LEAGUE, DRAFT_INHOUSE]),
      openSeason: () => Promise.resolve(),
    });
    openSite('/admin', { auth: ADMIN_ACCOUNT, admin });
    fireEvent.change(await screen.findByLabelText('Nom de la saison'), {
      target: { value: 'Saison 4' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir la saison' }));

    await vi.waitFor(() => {
      expect(editionList().value).toBe('e-ligue');
    });
  });

  it('retrouve l’édition choisie au retour de la saisie d’un match', async () => {
    await openTab(servingDrafts([DRAFT_INHOUSE, DRAFT_LEAGUE]), ENTRY_TAB);
    chooseEdition('e-ligue');
    expect(screen.getByTestId('address').textContent).toBe('/admin?edition=e-ligue');

    fireEvent.click(screen.getByRole('link', { name: 'Saisir un match à la main' }));
    fireEvent.click(await screen.findByRole('link', { name: '← L’édition' }));
    fireEvent.click(await screen.findByRole('link', { name: '← Espace admin' }));

    expect(screen.getByTestId('address').textContent).toBe('/admin?edition=e-ligue');
    await screen.findByRole('region', { name: 'À publier' });
    expect(editionList().value).toBe('e-ligue');
  });

  it.each(['inconnue', 'e-publiee', ''])(
    'ouvre l’édition par défaut quand l’adresse demande « %s »',
    async (asked) => {
      const published = { ...DRAFT_LEAGUE, editionId: 'e-publiee', draftCount: 0 };
      openSite(`/admin?edition=${asked}`, {
        auth: ADMIN_ACCOUNT,
        admin: servingDrafts([DRAFT_LEAGUE, published, DRAFT_INHOUSE]),
      });

      await screen.findByRole('region', { name: 'À publier' });
      expect(editionList().value).toBe('e-ih');
    },
  );
});

describe('le focus, dans le panneau de la saison', () => {
  const closeButton = () => screen.findByRole('button', { name: 'Clôturer la saison' });

  it('revient à « Clôturer la saison » quand on annule', async () => {
    openSite('/admin', { auth: authAs(ADMIN), admin: serving() });

    press(await closeButton());
    press(screen.getByRole('button', { name: 'Annuler' }));

    expect(document.activeElement).toBe(await closeButton());
  });

  it('Échap annule aussi après un clic ailleurs dans la page', async () => {
    const admin = serving();
    openSite('/admin', { auth: authAs(ADMIN), admin });

    press(await closeButton());
    (document.activeElement as HTMLElement).blur();
    fireEvent.keyDown(document.body, { key: 'Escape' });

    expect(document.activeElement).toBe(await closeButton());
    expect(admin.closeSeason).not.toHaveBeenCalled();
  });

  it('va au titre du panneau une fois la saison clôturée', async () => {
    openSite('/admin', { auth: authAs(ADMIN), admin: serving() });

    press(await closeButton());
    press(screen.getByRole('button', { name: 'Oui, clôturer' }));

    await screen.findByText(/Aucune saison n’est ouverte/);
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Saison active' }));
    });
  });

  it('va au titre du panneau une fois la saison ouverte', async () => {
    openSite('/admin', { auth: authAs(ADMIN), admin: serving([LIGUE], null) });
    fireEvent.change(await screen.findByLabelText('Nom de la saison'), {
      target: { value: 'Saison 4' },
    });

    press(screen.getByRole('button', { name: 'Ouvrir la saison' }));

    await screen.findByText('Saison 4 est la saison active.');
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Saison active' }));
    });
  });
});
