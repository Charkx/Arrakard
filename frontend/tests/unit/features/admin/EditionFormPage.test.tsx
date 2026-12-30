import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandFailed, type AdminSource } from '#src/data/admin-source.ts';
import type { AuthSource, SignedInUser } from '#src/data/auth-source.ts';
import type { EditionForm } from '#src/features/admin/edition-form.ts';
import { NOBODY, openSite } from '#support/render.tsx';
import { press } from '#support/press.ts';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-23T12:00:00Z'));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

const ADMIN: SignedInUser = { accountId: 'u-1', name: 'Kinox', role: 'admin', adminExpired: false };

function authAs(user: SignedInUser | null): AuthSource {
  return {
    ...NOBODY,
    currentUser: () => Promise.resolve(user),
  };
}

const FORM: EditionForm = {
  edition: null,
  knowsStartTime: true,
  knowsSeries: true,
  seasons: [
    { id: 's-3', name: 'Saison 3', status: 'open' },
    { id: 's-2', name: 'Saison 2', status: 'closed' },
  ],
  players: [
    { id: 'p-zephyr', nickname: 'Zéphyr' },
    { id: 'p-sirocco', nickname: 'Sirocco' },
  ],
};

const LAN: NonNullable<EditionForm['edition']> = {
  name: 'Gamers Assembly',
  subtitle: null,
  type: 'external_lan',
  date: '2026-11-28',
  startTime: null,
  seasonId: null,
  prestige: 'normal',
  location: 'Poitiers',
  url: null,
  description: null,
  bannerPattern: null,
  streamed: false,
  capacity: null,
  arrakisWon: null,
  participantIds: ['p-zephyr'],
  version: 4,
  closedAt: null,
  eventMvpPlayerId: null,
};

/** Une source admin en mémoire : ce formulaire, et les commandes reçues. */
function serving(form: EditionForm = FORM) {
  const refused = () => Promise.reject(new Error('Hors sujet.'));
  return {
    editions: () => Promise.resolve([]),
    draftMatches: () => Promise.resolve([]),
    editionMatches: () => Promise.resolve([]),
    registrations: () => Promise.resolve([]),
    removeRegistration: () => Promise.reject(new Error('Hors sujet.')),
    correctMatch: () => Promise.reject(new Error('Hors sujet.')),
    correctSeries: () => Promise.reject(new Error('Hors sujet.')),
    deleteMatch: () => Promise.reject(new Error('Hors sujet.')),
    changeEventMvp: () => Promise.reject(new Error('Hors sujet.')),
    lastEditionChange: () => Promise.resolve(null),
    latestRules: () => Promise.resolve({ rules: 'v1' as const, formulaNumber: 0 }),
    activeSeason: () => Promise.resolve(null),
    openSeason: refused,
    closeSeason: refused,
    rosters: refused,
    createTeam: refused,
    transferPlayer: refused,
    changeTeamColor: refused,
    changeTeamLogo: refused,
    changeTeamDivisions: refused,
    archiveTeam: refused,
    renameTeam: refused,
    restoreTeam: refused,
    profiles: refused,
    mergePlayers: refused,
    linkDiscordAccount: refused,
    renamePlayer: refused,
    editionForm: vi.fn(() => Promise.resolve(form)),
    createEdition: vi.fn(() => Promise.resolve('e-new')),
    updateEdition: vi.fn(() => Promise.resolve()),
    archiveEdition: vi.fn(() => Promise.resolve()),
    closeEdition: vi.fn(() => Promise.resolve()),
    recordMatch: vi.fn(() => Promise.resolve(1)),
    scheduledMatches: () => Promise.resolve(null),
    scheduleMatch: refused,
    correctScheduledMatch: refused,
    ruleScheduledMatch: refused,
    deleteScheduledMatch: refused,
    importDirectory: refused,
    importedIn: refused,
    importEdition: refused,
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

describe('le formulaire d’édition', () => {
  it('crée une édition depuis l’espace admin, puis ouvre sa page de modification', async () => {
    const admin = serving();
    openSite('/admin', { auth: authAs(ADMIN), admin });

    fireEvent.change(await screen.findByLabelText('Nom'), { target: { value: 'IH #10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer l’édition' }));

    await vi.waitFor(() => {
      expect(screen.getByTestId('address').textContent).toBe('/admin/editions/e-new');
    });
    expect(admin.createEdition).toHaveBeenCalledWith(expect.objectContaining({ name: 'IH #10' }));
  });

  it('crée une In House du jour dans la saison ouverte, puis ouvre sa page de modification', async () => {
    const admin = serving();
    openSite('/admin/editions/new', { auth: authAs(ADMIN), admin });

    fireEvent.change(await screen.findByLabelText('Nom'), { target: { value: 'IH #10' } });
    expect(screen.getByLabelText<HTMLInputElement>('Date').value).toBe('2026-11-23');
    expect(screen.queryByText('Participants')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Créer l’édition' }));

    await vi.waitFor(() => {
      expect(screen.getByTestId('address').textContent).toBe('/admin/editions/e-new');
    });
    expect(admin.createEdition).toHaveBeenCalledWith({
      name: 'IH #10',
      subtitle: null,
      type: 'inhouse',
      date: '2026-11-23',
      startTime: null,
      seasonId: 's-3',
      prestige: 'normal',
      location: null,
      url: null,
      description: null,
      bannerPattern: null,
      streamed: false,
      capacity: null,
      arrakisWon: null,
      participantIds: [],
    });
  });

  it('saisit le sous-titre, le motif, la diffusion et la capacité', async () => {
    const admin = serving();
    openSite('/admin/editions/new', { auth: authAs(ADMIN), admin });

    fireEvent.change(await screen.findByLabelText('Nom'), { target: { value: 'Tournoi de Noël' } });
    fireEvent.change(screen.getByLabelText('Sous-titre'), {
      target: { value: 'Édition spéciale fêtes' },
    });
    fireEvent.change(screen.getByLabelText('Motif de bannière'), { target: { value: 'snow' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Diffusé sur Twitch' }));
    fireEvent.change(screen.getByLabelText('Places'), { target: { value: '20' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer l’édition' }));

    expect(admin.createEdition).toHaveBeenCalledWith(
      expect.objectContaining({
        subtitle: 'Édition spéciale fêtes',
        bannerPattern: 'snow',
        streamed: true,
        capacity: 20,
      }),
    );
  });

  it('saisit l’heure de début à la création', async () => {
    const admin = serving();
    openSite('/admin/editions/new', { auth: authAs(ADMIN), admin });

    fireEvent.change(await screen.findByLabelText('Nom'), { target: { value: 'IH #10' } });
    fireEvent.change(screen.getByLabelText('Heure de début (Paris)'), {
      target: { value: '20:30' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Créer l’édition' }));

    expect(admin.createEdition).toHaveBeenCalledWith(
      expect.objectContaining({ startTime: '20:30' }),
    );
  });

  it.each([
    ['corrige', '21:00', '21:00'],
    ['retire', '', null],
  ])('%s l’heure de début d’une édition', async (_case, typed, sent) => {
    const admin = serving({ ...FORM, edition: { ...LAN, startTime: '20:30' } });
    openSite('/admin/editions/e-lan', { auth: authAs(ADMIN), admin });

    const field = await screen.findByLabelText<HTMLInputElement>('Heure de début (Paris)');
    expect(field.value).toBe('20:30');
    fireEvent.change(field, { target: { value: typed } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(admin.updateEdition).toHaveBeenCalledWith(
      'e-lan',
      4,
      expect.objectContaining({ startTime: sent }),
    );
  });

  it('ne propose ni n’envoie l’heure tant que la base en ligne ne la connaît pas', async () => {
    const admin = serving({ ...FORM, knowsStartTime: false });
    openSite('/admin/editions/new', { auth: authAs(ADMIN), admin });

    fireEvent.change(await screen.findByLabelText('Nom'), { target: { value: 'IH #10' } });
    expect(screen.queryByLabelText('Heure de début (Paris)')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Créer l’édition' }));

    expect(admin.createEdition).toHaveBeenCalledWith(
      expect.not.objectContaining({ startTime: null }),
    );
  });

  it('sans motif choisi, annonce celui que le type donne', async () => {
    openSite('/admin/editions/new', { auth: authAs(ADMIN), admin: serving() });

    fireEvent.change(await screen.findByLabelText('Type'), { target: { value: 'league_div1' } });

    expect(screen.getByRole('option', { name: 'Selon le type : hexagones' })).toBeTruthy();
  });

  it('ne propose pas une saison clôturée', async () => {
    openSite('/admin/editions/new', { auth: authAs(ADMIN), admin: serving() });

    const closed = await screen.findByRole<HTMLOptionElement>('option', { name: 'Saison 2' });

    expect(closed.disabled).toBe(true);
  });

  it('ajoute les participants d’un événement externe, trouvés par leur pseudo', async () => {
    const admin = serving();
    openSite('/admin/editions/new', { auth: authAs(ADMIN), admin });

    fireEvent.change(await screen.findByLabelText('Nom'), { target: { value: 'Gamers Assembly' } });
    fireEvent.change(screen.getByLabelText('Type'), { target: { value: 'external_lan' } });
    fireEvent.change(screen.getByLabelText('Chercher un joueur'), { target: { value: 'siro' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sirocco' }));
    fireEvent.change(screen.getByLabelText('Arrakis a gagné ?'), { target: { value: 'false' } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer l’édition' }));

    expect(admin.createEdition).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'external_lan',
        participantIds: ['p-sirocco'],
        arrakisWon: false,
      }),
    );
  });

  it('modifie une édition à la version lue', async () => {
    const admin = serving({ ...FORM, edition: LAN });
    openSite('/admin/editions/e-lan', { auth: authAs(ADMIN), admin });

    expect(await screen.findByRole('checkbox', { name: 'Zéphyr' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Lieu'), { target: { value: 'Futuroscope' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(admin.editionForm).toHaveBeenCalledWith('e-lan');
    const { version: _version, closedAt: _closedAt, eventMvpPlayerId: _mvp, ...details } = LAN;
    expect(admin.updateEdition).toHaveBeenCalledWith('e-lan', 4, {
      ...details,
      location: 'Futuroscope',
    });
  });

  it('Échap referme la question et rend le focus au bouton qui l’a posée', async () => {
    const admin = serving({ ...FORM, edition: LAN });
    openSite('/admin/editions/e-lan', { auth: authAs(ADMIN), admin });

    fireEvent.click(await screen.findByRole('button', { name: 'Archiver l’édition' }));
    fireEvent.keyDown(screen.getByRole('button', { name: 'Oui, archiver' }), { key: 'Escape' });

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Archiver l’édition' }));
    expect(admin.archiveEdition).not.toHaveBeenCalled();
  });

  it('relit l’édition qu’un autre admin a modifiée entre-temps, et le dit', async () => {
    const admin = {
      ...serving(),
      editionForm: vi
        .fn()
        .mockResolvedValueOnce({ ...FORM, edition: LAN })
        .mockResolvedValue({ ...FORM, edition: { ...LAN, location: 'Niort', version: 5 } }),
      updateEdition: vi.fn(() =>
        Promise.reject(new CommandFailed('L’édition a changé.', 'stale_version')),
      ),
    };
    openSite('/admin/editions/e-lan', { auth: authAs(ADMIN), admin });

    expect(await screen.findByDisplayValue('Poitiers')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Lieu'), { target: { value: 'Futuroscope' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByDisplayValue('Niort')).toBeTruthy();
    expect(
      screen.getByText(
        'Un autre admin a modifié cette édition entre-temps : la page montre maintenant sa version. Vérifie-la avant de renvoyer.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/Le serveur a refusé/)).toBeNull();
  });

  it('archive l’édition après confirmation, puis revient à l’espace admin', async () => {
    const admin = serving({ ...FORM, edition: LAN });
    openSite('/admin/editions/e-lan', { auth: authAs(ADMIN), admin });

    fireEvent.click(await screen.findByRole('button', { name: 'Archiver l’édition' }));
    expect(admin.archiveEdition).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Oui, archiver' }));

    await vi.waitFor(() => {
      expect(screen.getByTestId('address').textContent).toBe('/admin');
    });
    expect(admin.archiveEdition).toHaveBeenCalledWith('e-lan', 4);
  });

  it('clôture l’édition après confirmation', async () => {
    const admin = serving({ ...FORM, edition: { ...LAN, type: 'tournament', participantIds: [] } });
    openSite('/admin/editions/e-tournoi', { auth: authAs(ADMIN), admin });

    fireEvent.click(await screen.findByRole('button', { name: 'Clôturer l’édition' }));
    expect(admin.closeEdition).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Oui, clôturer' }));

    expect(admin.closeEdition).toHaveBeenCalledWith('e-tournoi', 4);
  });

  it('dit qu’une édition est clôturée, sans proposer de la clôturer encore', async () => {
    openSite('/admin/editions/e-tournoi', {
      auth: authAs(ADMIN),
      admin: serving({ ...FORM, edition: { ...LAN, closedAt: '2026-11-20T21:00:00.000Z' } }),
    });

    expect(await screen.findByText('Clôturée le 2026-11-20.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Clôturer l’édition' })).toBeNull();
  });

  it('dit ce que le serveur a refusé', async () => {
    const admin = {
      ...serving({ ...FORM, edition: { ...LAN, type: 'inhouse', participantIds: [] } }),
      archiveEdition: () =>
        Promise.reject(new CommandFailed('Cette édition a des matchs : elle ne s’archive pas.')),
    };
    openSite('/admin/editions/e-ih', { auth: authAs(ADMIN), admin });

    fireEvent.click(await screen.findByRole('button', { name: 'Archiver l’édition' }));
    fireEvent.click(screen.getByRole('button', { name: 'Oui, archiver' }));

    expect(
      await screen.findByText(
        'Le serveur a refusé : Cette édition a des matchs : elle ne s’archive pas.',
      ),
    ).toBeTruthy();
  });

  it('dit qu’une édition introuvable ou archivée ne se modifie pas', async () => {
    openSite('/admin/editions/e-perdue', { auth: authAs(ADMIN), admin: serving() });

    expect(
      await screen.findByText('Cette édition n’existe pas, ou elle est archivée.'),
    ).toBeTruthy();
  });

  it('renvoie un simple membre vers la connexion', async () => {
    openSite('/admin/editions/new', {
      auth: authAs({ accountId: 'u-1', name: 'Lanterne', role: 'member', adminExpired: false }),
      admin: serving(),
    });

    expect(await screen.findByRole('heading', { level: 1, name: 'Connexion' })).toBeTruthy();
  });

  it('dit que le formulaire n’a pas pu être chargé', async () => {
    openSite('/admin/editions/new', {
      auth: authAs(ADMIN),
      admin: { ...serving(), editionForm: () => Promise.reject(new Error('refusé')) },
    });

    expect(await screen.findByText('Impossible de charger le formulaire.')).toBeTruthy();
  });
});

describe('le focus, dans le formulaire d’édition', () => {
  const saveButton = () => screen.findByRole('button', { name: 'Enregistrer' });

  it('va au titre quand le formulaire relu remplace l’ancien', async () => {
    const admin = serving({ ...FORM, edition: LAN });
    openSite('/admin/editions/e-lan', { auth: authAs(ADMIN), admin });
    const button = await saveButton();
    admin.editionForm.mockResolvedValue({ ...FORM, edition: { ...LAN, version: 5 } });

    press(button);

    await vi.waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
    });
  });

  it('reste sur « Enregistrer » après un refus, même avec une question ouverte', async () => {
    const admin = {
      ...serving({ ...FORM, edition: LAN }),
      updateEdition: () => Promise.reject(new CommandFailed('Nom déjà pris.')),
    };
    openSite('/admin/editions/e-lan', { auth: authAs(ADMIN), admin });
    press(await screen.findByRole('button', { name: 'Archiver l’édition' }));

    press(await saveButton());

    await screen.findByText(/Nom déjà pris/);
    expect(document.activeElement).toBe(await saveButton());
  });

  it('Échap n’interrompt pas un archivage en cours', async () => {
    const admin = {
      ...serving({ ...FORM, edition: LAN }),
      archiveEdition: () => new Promise<void>(() => undefined),
    };
    openSite('/admin/editions/e-lan', { auth: authAs(ADMIN), admin });
    press(await screen.findByRole('button', { name: 'Archiver l’édition' }));
    const confirm = screen.getByRole('button', { name: 'Oui, archiver' });
    press(confirm);

    fireEvent.keyDown(confirm, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));

    expect(document.activeElement).toBe(confirm);
  });
});
