import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandFailed, type AdminSource } from '#src/data/admin-source.ts';
import type { AuthSource, SignedInUser } from '#src/data/auth-source.ts';
import type { AdminTeam, Rosters } from '#src/features/admin/teams.ts';
import { NOBODY, openSite } from '#support/render.tsx';
import { press } from '#support/press.ts';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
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

const ROSTERS: Rosters = {
  teams: [
    { id: 't-ark', tag: 'ARK', name: 'Arrakis', divisions: ['div1'], color: '#3fb8c9' },
    { id: 't-vnt', tag: 'VNT', name: 'Vent du Sud', divisions: [], color: null },
  ],
  archivedTeams: [{ id: 't-nox', tag: 'NOX', name: 'Noxiens', divisions: ['div2'], color: null }],
  players: [
    { id: 'p-sirocco', nickname: 'Sirocco', place: { teamId: 't-ark', status: 'sub' } },
    { id: 'p-zephyr', nickname: 'Zéphyr', place: { teamId: 't-ark', status: 'starter' } },
    { id: 'p-libre', nickname: 'Libre', place: null },
  ],
};

/** Une source admin en mémoire : ces rosters, et les commandes reçues. */
function serving(rosters: Rosters = ROSTERS) {
  const refused = () => Promise.reject(new Error('Hors sujet.'));
  return {
    editions: refused,
    draftMatches: refused,
    editionMatches: () => Promise.resolve([]),
    registrations: () => Promise.resolve([]),
    removeRegistration: () => Promise.reject(new Error('Hors sujet.')),
    correctMatch: () => Promise.reject(new Error('Hors sujet.')),
    correctSeries: () => Promise.reject(new Error('Hors sujet.')),
    deleteMatch: () => Promise.reject(new Error('Hors sujet.')),
    changeEventMvp: () => Promise.reject(new Error('Hors sujet.')),
    lastEditionChange: refused,
    latestRules: refused,
    activeSeason: refused,
    openSeason: refused,
    closeSeason: refused,
    rosters: vi.fn(() => Promise.resolve(rosters)),
    createTeam: vi.fn(() => Promise.resolve()),
    transferPlayer: vi.fn(() => Promise.resolve()),
    changeTeamColor: vi.fn(() => Promise.resolve()),
    changeTeamLogo: vi.fn(() => Promise.resolve()),
    changeTeamDivisions: vi.fn(() => Promise.resolve()),
    archiveTeam: vi.fn(() => Promise.resolve()),
    renameTeam: vi.fn(() => Promise.resolve()),
    restoreTeam: vi.fn(() => Promise.resolve()),
    profiles: refused,
    mergePlayers: refused,
    linkDiscordAccount: refused,
    renamePlayer: refused,
    editionForm: () => Promise.reject(new Error('Hors sujet.')),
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

describe('la page des équipes', () => {
  it('montre chaque équipe et son roster, titulaires d’abord', async () => {
    openSite('/admin/teams', { auth: authAs(ADMIN), admin: serving() });

    const ark = await screen.findByRole('region', { name: 'ARK · Arrakis' });
    expect(
      within(ark)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['ZéphyrTitulaire', 'SiroccoRemplaçant']);
    const vnt = screen.getByRole('region', { name: 'VNT · Vent du Sud' });
    expect(within(vnt).getByText('Aucun joueur.')).toBeTruthy();
  });

  it('s’ouvre depuis l’espace admin', async () => {
    const admin = {
      ...serving(),
      editions: () => Promise.resolve([]),
      activeSeason: () => Promise.resolve(null),
      latestRules: () => Promise.resolve({ rules: 'v1' as const, formulaNumber: 0 }),
    };
    openSite('/admin', { auth: authAs(ADMIN), admin });

    fireEvent.click(await screen.findByRole('link', { name: 'Équipes et rosters →' }));

    expect(screen.getByTestId('address').textContent).toBe('/admin/teams');
  });

  it('renvoie un simple membre vers la connexion', async () => {
    openSite('/admin/teams', {
      auth: authAs({ accountId: 'u-1', name: 'Lanterne', role: 'member', adminExpired: false }),
      admin: serving(),
    });

    expect(await screen.findByRole('heading', { level: 1, name: 'Connexion' })).toBeTruthy();
  });

  it('dit que les équipes n’ont pas pu être chargées', async () => {
    openSite('/admin/teams', {
      auth: authAs(ADMIN),
      admin: { ...serving(), rosters: () => Promise.reject(new Error('refusé')) },
    });

    expect(await screen.findByText('Impossible de charger les équipes.')).toBeTruthy();
  });

  it('dit qu’il n’y a encore aucune équipe', async () => {
    openSite('/admin/teams', {
      auth: authAs(ADMIN),
      admin: serving({ teams: [], archivedTeams: [], players: [] }),
    });

    expect(await screen.findByText('Aucune équipe pour l’instant.')).toBeTruthy();
  });

  it('crée une équipe avec son tag, son nom et ses divisions, puis recharge', async () => {
    const admin = serving();
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });

    fireEvent.change(await screen.findByLabelText('Tag (2 à 4 lettres)'), {
      target: { value: 'blb' },
    });
    fireEvent.change(screen.getByLabelText('Nom de l’équipe'), { target: { value: 'Les Blés' } });
    const creation = within(screen.getByRole('region', { name: 'Créer une équipe' }));
    fireEvent.click(creation.getByRole('checkbox', { name: 'Div 2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Créer l’équipe' }));

    expect(admin.createTeam).toHaveBeenCalledWith('BLB', 'Les Blés', ['div2']);
    await vi.waitFor(() => {
      expect(admin.rosters).toHaveBeenCalledTimes(2);
    });
  });

  it('donne une couleur à l’écu d’une équipe, puis recharge', async () => {
    const admin = serving();
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });
    const vnt = within(await screen.findByRole('region', { name: 'VNT · Vent du Sud' }));
    expect(vnt.queryByRole('button', { name: 'Retirer la couleur' })).toBeNull();

    fireEvent.change(vnt.getByLabelText('Couleur de l’écu'), { target: { value: '#e58fb0' } });
    fireEvent.click(vnt.getByRole('button', { name: 'Enregistrer la couleur' }));

    expect(admin.changeTeamColor).toHaveBeenCalledWith('t-vnt', '#e58fb0');
    await vi.waitFor(() => {
      expect(admin.rosters).toHaveBeenCalledTimes(2);
    });
  });

  it('n’envoie pas une couleur trop sombre, et le dit', async () => {
    const admin = serving();
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });
    const ark = within(await screen.findByRole('region', { name: 'ARK · Arrakis' }));

    fireEvent.change(ark.getByLabelText('Couleur de l’écu'), { target: { value: '#000000' } });
    fireEvent.click(ark.getByRole('button', { name: 'Enregistrer la couleur' }));

    expect(ark.getByRole('alert').textContent).toContain('Trop sombre');
    expect(admin.changeTeamColor).not.toHaveBeenCalled();
  });

  it('retire la couleur d’une équipe, et le clavier ne se perd pas', async () => {
    const admin = serving();
    admin.changeTeamColor.mockImplementation(() => {
      const teams = ROSTERS.teams.map((team) => ({ ...team, color: null }));
      admin.rosters.mockResolvedValue({ ...ROSTERS, teams });
      return Promise.resolve();
    });
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });
    const ark = within(await screen.findByRole('region', { name: 'ARK · Arrakis' }));

    const remove = ark.getByRole('button', { name: 'Retirer la couleur' });
    remove.focus();

    fireEvent.click(remove);

    expect(admin.changeTeamColor).toHaveBeenCalledWith('t-ark', null);
    await vi.waitFor(() => {
      expect(ark.queryByRole('button', { name: 'Retirer la couleur' })).toBeNull();
    });
    // Le focus revient juste après l'affichage.
    await vi.waitFor(() => {
      expect(document.activeElement?.textContent).toBe('Couleur de l’écu');
    });
  });

  it('change les divisions d’une équipe, puis recharge', async () => {
    const admin = serving();
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });
    const ark = within(await screen.findByRole('region', { name: 'ARK · Arrakis' }));
    expect(ark.getByRole<HTMLInputElement>('checkbox', { name: 'Div 1' }).checked).toBe(true);

    fireEvent.click(ark.getByRole('checkbox', { name: 'Div 1' }));
    fireEvent.click(ark.getByRole('checkbox', { name: 'Div 2' }));
    fireEvent.click(ark.getByRole('button', { name: 'Enregistrer les divisions' }));

    expect(admin.changeTeamDivisions).toHaveBeenCalledWith('t-ark', ['div2']);
    await vi.waitFor(() => {
      expect(admin.rosters).toHaveBeenCalledTimes(2);
    });
  });

  it('n’envoie pas des divisions inchangées', async () => {
    const admin = serving();
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });
    const ark = within(await screen.findByRole('region', { name: 'ARK · Arrakis' }));
    const div1 = ark.getByRole('checkbox', { name: 'Div 1' });

    fireEvent.click(div1);
    fireEvent.click(div1);
    fireEvent.click(ark.getByRole('button', { name: 'Enregistrer les divisions' }));

    expect(admin.changeTeamDivisions).not.toHaveBeenCalled();
  });

  it('range les divisions toujours dans le même ordre', async () => {
    const admin = serving();
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });
    const ark = within(await screen.findByRole('region', { name: 'ARK · Arrakis' }));
    const div1 = ark.getByRole('checkbox', { name: 'Div 1' });

    fireEvent.click(div1);
    fireEvent.click(ark.getByRole('checkbox', { name: 'Div 2' }));
    fireEvent.click(div1);
    fireEvent.click(ark.getByRole('button', { name: 'Enregistrer les divisions' }));

    expect(admin.changeTeamDivisions).toHaveBeenCalledWith('t-ark', ['div1', 'div2']);
  });

  it('prévient, avant d’enregistrer des divisions, de l’effet sur une ligue non terminée', async () => {
    openSite('/admin/teams', { auth: authAs(ADMIN), admin: serving() });
    const ark = within(await screen.findByRole('region', { name: 'ARK · Arrakis' }));
    expect(ark.queryByText(/ligue non terminée/)).toBeNull();

    fireEvent.click(ark.getByRole('checkbox', { name: 'Div 2' }));

    expect(ark.getByText(/ligue non terminée/)).toBeDefined();
  });

  it('transfère un joueur vers une équipe, avec son statut', async () => {
    const admin = serving();
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });

    fireEvent.change(await screen.findByLabelText('Joueur'), { target: { value: 'p-libre' } });
    fireEvent.change(screen.getByLabelText('Vers'), { target: { value: 't-vnt' } });
    fireEvent.change(screen.getByLabelText('Statut'), { target: { value: 'coach' } });
    fireEvent.click(screen.getByRole('button', { name: 'Transférer' }));

    expect(admin.transferPlayer).toHaveBeenCalledWith('p-libre', {
      teamId: 't-vnt',
      status: 'coach',
    });
  });

  it('montre l’équipe actuelle de chaque joueur dans la liste', async () => {
    openSite('/admin/teams', { auth: authAs(ADMIN), admin: serving() });

    const players = within(await screen.findByLabelText('Joueur'));
    expect(players.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Sirocco (ARK · Remplaçant)',
      'Zéphyr (ARK · Titulaire)',
      'Libre (Sans équipe)',
    ]);
  });

  it('fait quitter son équipe à un joueur, sans statut', async () => {
    const admin = serving();
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });

    fireEvent.change(await screen.findByLabelText('Joueur'), { target: { value: 'p-zephyr' } });
    fireEvent.change(screen.getByLabelText('Vers'), { target: { value: 'none' } });
    expect(screen.getByLabelText<HTMLSelectElement>('Statut').disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Transférer' }));

    expect(admin.transferPlayer).toHaveBeenCalledWith('p-zephyr', null);
  });

  it('dit ce que le serveur a refusé', async () => {
    const admin = {
      ...serving(),
      transferPlayer: () => Promise.reject(new CommandFailed('Le joueur est déjà à cette place.')),
    };
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });

    fireEvent.click(await screen.findByRole('button', { name: 'Transférer' }));

    expect(
      await screen.findByText('Le serveur a refusé : Le joueur est déjà à cette place.'),
    ).toBeTruthy();
  });

  it('archive une équipe après confirmation', async () => {
    const admin = serving();
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });

    const ark = await screen.findByRole('region', { name: 'ARK · Arrakis' });
    fireEvent.click(within(ark).getByRole('button', { name: 'Archiver' }));
    expect(
      within(ark).getByText(/Archiver ARK \? Ses joueurs la quittent aujourd’hui/),
    ).toBeTruthy();
    expect(admin.archiveTeam).not.toHaveBeenCalled();
    fireEvent.click(within(ark).getByRole('button', { name: 'Oui, archiver' }));

    expect(admin.archiveTeam).toHaveBeenCalledWith('t-ark');
  });

  it('après un archivage, ne propose plus de transférer vers l’équipe archivée', async () => {
    const admin = serving();
    admin.rosters
      .mockResolvedValueOnce(ROSTERS)
      .mockResolvedValue({ ...ROSTERS, teams: ROSTERS.teams.slice(1) });
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });

    fireEvent.change(await screen.findByLabelText('Vers'), { target: { value: 't-ark' } });
    const ark = screen.getByRole('region', { name: 'ARK · Arrakis' });
    fireEvent.click(within(ark).getByRole('button', { name: 'Archiver' }));
    fireEvent.click(within(ark).getByRole('button', { name: 'Oui, archiver' }));
    await vi.waitFor(() => {
      expect(screen.queryByRole('region', { name: 'ARK · Arrakis' })).toBeNull();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Transférer' }));

    expect(admin.transferPlayer).toHaveBeenCalledWith('p-sirocco', {
      teamId: 't-vnt',
      status: 'starter',
    });
  });

  it('annule l’archivage sans rien envoyer', async () => {
    const admin = serving();
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });

    const ark = await screen.findByRole('region', { name: 'ARK · Arrakis' });
    fireEvent.click(within(ark).getByRole('button', { name: 'Archiver' }));
    fireEvent.click(within(ark).getByRole('button', { name: 'Annuler' }));

    expect(within(ark).getByRole('button', { name: 'Archiver' })).toBeTruthy();
    expect(admin.archiveTeam).not.toHaveBeenCalled();
  });

  it('montre les équipes archivées, sans rien d’autre à y faire que les restaurer', async () => {
    openSite('/admin/teams', { auth: authAs(ADMIN), admin: serving() });

    const archived = within(await screen.findByRole('region', { name: 'Équipes archivées' }));
    expect(archived.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'NOX · NoxiensRestaurer',
    ]);
    expect(archived.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('region', { name: 'NOX · Noxiens' })).toBeNull();
  });

  it('ne parle pas d’équipes archivées quand il n’y en a pas', async () => {
    const admin = serving({ ...ROSTERS, archivedTeams: [] });
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });

    await screen.findByRole('region', { name: 'ARK · Arrakis' });
    expect(screen.queryByRole('region', { name: 'Équipes archivées' })).toBeNull();
  });

  it('restaure une équipe après avoir dit que ses anciens joueurs ne reviennent pas', async () => {
    const admin = serving();
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });

    fireEvent.click(await screen.findByRole('button', { name: 'Restaurer NOX' }));
    expect(
      screen.getByText(/Restaurer NOX \? .*son historique, mais sans ses anciens joueurs/),
    ).toBeTruthy();
    expect(admin.restoreTeam).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Oui, restaurer' }));

    expect(admin.restoreTeam).toHaveBeenCalledWith('t-nox');
    await vi.waitFor(() => {
      expect(admin.rosters).toHaveBeenCalledTimes(2);
    });
  });
});

describe('renommer une équipe', () => {
  const panel = () => screen.findByRole('region', { name: 'Renommer une équipe' });
  const type = (form: HTMLElement, label: string, value: string) =>
    fireEvent.change(within(form).getByLabelText(label), { target: { value } });
  const valueOf = (form: HTMLElement, label: string) =>
    within(form).getByLabelText<HTMLInputElement | HTMLSelectElement>(label).value;

  it('part du nom et du tag actuels de l’équipe choisie', async () => {
    openSite('/admin/teams', { auth: authAs(ADMIN), admin: serving() });

    const form = await panel();
    type(form, 'Nouveau nom', 'Brouillon');
    type(form, 'Équipe à renommer', 't-vnt');

    expect(valueOf(form, 'Nouveau nom')).toBe('Vent du Sud');
    expect(valueOf(form, 'Nouveau tag (2 à 4 lettres)')).toBe('VNT');
  });

  it('demande confirmation avant d’envoyer, et dit ce que deviennent l’ancien tag et l’ancien nom', async () => {
    const admin = serving();
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });

    const form = await panel();
    type(form, 'Nouveau nom', ' Arrakis Nova ');
    type(form, 'Nouveau tag (2 à 4 lettres)', 'nova');
    press(within(form).getByRole('button', { name: 'Renommer' }));

    expect(
      within(form).getByText(/^Renommer ARK · Arrakis en NOVA · Arrakis Nova \?.*réservés/),
    ).toBeTruthy();
    expect(admin.renameTeam).not.toHaveBeenCalled();

    press(within(form).getByRole('button', { name: 'Oui, renommer' }));

    await vi.waitFor(() => {
      expect(admin.rosters).toHaveBeenCalledTimes(2);
    });
    expect(admin.renameTeam).toHaveBeenCalledExactlyOnceWith('t-ark', 'NOVA', 'Arrakis Nova');
  });

  it('garde l’équipe renommée dans le menu, même si la liste se retrie', async () => {
    const [ark, vnt] = ROSTERS.teams as [AdminTeam, AdminTeam];
    const admin = {
      ...serving(),
      rosters: vi
        .fn<AdminSource['rosters']>()
        .mockResolvedValueOnce(ROSTERS)
        .mockResolvedValue({ ...ROSTERS, teams: [vnt, { ...ark, tag: 'ZED', name: 'Zed' }] }),
    };
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });

    const form = await panel();
    type(form, 'Nouveau nom', 'Zed');
    type(form, 'Nouveau tag (2 à 4 lettres)', 'ZED');
    press(within(form).getByRole('button', { name: 'Renommer' }));
    press(within(form).getByRole('button', { name: 'Oui, renommer' }));

    await screen.findByRole('region', { name: 'ZED · Zed' });
    expect(valueOf(form, 'Équipe à renommer')).toBe('t-ark');
    expect(valueOf(form, 'Nouveau nom')).toBe('Zed');
    expect(document.activeElement).toBe(within(form).getByRole('button', { name: 'Renommer' }));
  });

  it('dit pourquoi le serveur refuse, et rend la saisie quand on annule', async () => {
    const admin = {
      ...serving(),
      renameTeam: () => Promise.reject(new CommandFailed('« VNT » est déjà le tag de l’équipe.')),
    };
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });

    const form = await panel();
    type(form, 'Nouveau tag (2 à 4 lettres)', 'VNT');
    press(within(form).getByRole('button', { name: 'Renommer' }));
    press(within(form).getByRole('button', { name: 'Oui, renommer' }));

    expect((await within(form).findByRole('alert')).textContent).toContain(
      '« VNT » est déjà le tag de l’équipe.',
    );
    press(within(form).getByRole('button', { name: 'Annuler' }));

    expect(within(form).queryByRole('alert')).toBeNull();
    expect(valueOf(form, 'Nouveau tag (2 à 4 lettres)')).toBe('VNT');
  });

  it('ne demande rien quand ni le nom ni le tag ne changent', async () => {
    openSite('/admin/teams', { auth: authAs(ADMIN), admin: serving() });

    const form = await panel();
    press(within(form).getByRole('button', { name: 'Renommer' }));

    expect(within(form).queryByRole('button', { name: 'Oui, renommer' })).toBeNull();
  });

  it('ne se propose pas quand aucune équipe n’est active', async () => {
    openSite('/admin/teams', {
      auth: authAs(ADMIN),
      admin: serving({ ...ROSTERS, teams: [], players: [] }),
    });

    await screen.findByText('Aucune équipe pour l’instant.');
    expect(screen.queryByRole('region', { name: 'Renommer une équipe' })).toBeNull();
  });
});

describe('le focus, sur la page des équipes', () => {
  const card = async () => within(await screen.findByRole('region', { name: 'ARK · Arrakis' }));

  it('revient à « Archiver » quand on annule', async () => {
    openSite('/admin/teams', { auth: authAs(ADMIN), admin: serving() });
    const ark = await card();

    press(ark.getByRole('button', { name: 'Archiver' }));
    press(ark.getByRole('button', { name: 'Annuler' }));

    expect(document.activeElement).toBe(ark.getByRole('button', { name: 'Archiver' }));
  });

  it('revient à « Restaurer » quand on annule', async () => {
    const admin = serving();
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });
    await card();

    press(screen.getByRole('button', { name: 'Restaurer NOX' }));
    press(screen.getByRole('button', { name: 'Annuler' }));

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Restaurer NOX' }));
    expect(admin.restoreTeam).not.toHaveBeenCalled();
  });

  it('va à la liste des équipes quand une équipe est restaurée', async () => {
    const admin = serving();
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });
    await card();
    admin.rosters.mockResolvedValue({
      ...ROSTERS,
      teams: [...ROSTERS.teams, ...ROSTERS.archivedTeams],
      archivedTeams: [],
    });

    press(screen.getByRole('button', { name: 'Restaurer NOX' }));
    press(screen.getByRole('button', { name: 'Oui, restaurer' }));

    await vi.waitFor(() => {
      expect(screen.getByRole('region', { name: 'NOX · Noxiens' })).toBeTruthy();
      expect(document.activeElement).toBe(document.querySelector('.admin-teams'));
    });
  });

  it('va à la liste quand la dernière équipe est archivée', async () => {
    const admin = serving({ ...ROSTERS, teams: ROSTERS.teams.slice(0, 1) });
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });
    const ark = await card();
    admin.rosters.mockResolvedValue({ ...ROSTERS, teams: [] });

    press(ark.getByRole('button', { name: 'Archiver' }));
    press(ark.getByRole('button', { name: 'Oui, archiver' }));

    await vi.waitFor(() => {
      expect(screen.queryByRole('region', { name: 'ARK · Arrakis' })).toBeNull();
      expect(document.activeElement).toBe(document.querySelector('.admin-teams'));
    });
  });

  it('reste sur « Transférer » pendant et après l’envoi', async () => {
    const admin = serving();
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });
    await card();
    const transfer = screen.getByRole('button', { name: 'Transférer' });

    press(transfer);
    expect(document.activeElement).toBe(transfer);

    await vi.waitFor(() => {
      expect(admin.rosters).toHaveBeenCalledTimes(2);
    });
    expect(document.activeElement).toBe(transfer);
  });

  it('un double clic ne transfère qu’une fois', async () => {
    const admin = serving();
    openSite('/admin/teams', { auth: authAs(ADMIN), admin });
    await card();
    const transfer = screen.getByRole('button', { name: 'Transférer' });

    fireEvent.click(transfer);
    fireEvent.click(transfer);

    expect(admin.transferPlayer).toHaveBeenCalledOnce();
  });
});
