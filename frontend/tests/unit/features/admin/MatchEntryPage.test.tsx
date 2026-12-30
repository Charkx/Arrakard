import { CHAMPIONS, type SeriesFact } from '@arrakis/backend/domain';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandFailed, type AdminSource } from '#src/data/admin-source.ts';
import type { AuthSource, SignedInUser } from '#src/data/auth-source.ts';
import type { EditionForm } from '#src/features/admin/edition-form.ts';
import type { EditionMatch } from '#src/features/admin/edition-matches.ts';
import { anEditionMatch } from '#support/edition-matches.ts';
import { goTo, NOBODY, openSite } from '#support/render.tsx';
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
const ROLES = ['TOP', 'JGL', 'MID', 'ADC', 'SUP'] as const;

function authAs(user: SignedInUser | null): AuthSource {
  return {
    ...NOBODY,
    currentUser: () => Promise.resolve(user),
  };
}

const PLAYERS = Array.from({ length: 10 }, (_, i) => ({
  id: `p-${String(i)}`,
  nickname: `Joueur ${String(i)}`,
}));

const EDITION: NonNullable<EditionForm['edition']> = {
  name: 'IH #10',
  type: 'inhouse',
  date: '2026-11-27',
  seasonId: null,
  prestige: 'normal',
  location: null,
  url: null,
  subtitle: null,
  description: null,
  bannerPattern: null,
  streamed: false,
  capacity: null,
  arrakisWon: null,
  participantIds: [],
  version: 3,
  closedAt: null,
  eventMvpPlayerId: null,
};

const IH: EditionForm = {
  seasons: [],
  players: PLAYERS,
  edition: EDITION,
  knowsStartTime: true,
  knowsSeries: true,
};

function serving(form: EditionForm = IH) {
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
    createEdition: refused,
    updateEdition: refused,
    closeEdition: refused,
    recordMatch: vi.fn(() => Promise.resolve(2)),
    scheduledMatches: refused,
    scheduleMatch: refused,
    correctScheduledMatch: refused,
    ruleScheduledMatch: refused,
    deleteScheduledMatch: refused,
    importDirectory: refused,
    importedIn: refused,
    importEdition: refused,
    archiveEdition: refused,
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

/** Remplit toute la feuille : Joueur 0…4 côté A, 5…9 côté B. */
function fillSheet(): void {
  fireEvent.change(screen.getByLabelText('Durée (min:s)'), { target: { value: '32:10' } });
  const [teamA, teamB] = screen.getAllByLabelText('Équipe');
  if (!teamA || !teamB) throw new Error('Il faut deux champs Équipe.');
  fireEvent.change(teamA, { target: { value: 'Noxus' } });
  fireEvent.change(teamB, { target: { value: 'Ionia' } });
  ROLES.forEach((role, i) => {
    (['A', 'B'] as const).forEach((side, s) => {
      fireEvent.change(screen.getByLabelText(`Joueur ${role} ${side}`), {
        target: { value: `p-${String(i + s * 5)}` },
      });
      fireEvent.change(screen.getByLabelText(`Champion ${role} ${side}`), {
        target: { value: 'Ornn' },
      });
    });
  });
}

describe('la saisie d’un match', () => {
  it('s’ouvre depuis le formulaire de l’édition', async () => {
    openSite('/admin/editions/e-ih', { auth: authAs(ADMIN), admin: serving() });

    fireEvent.click(await screen.findByRole('link', { name: 'Saisir un match →' }));

    expect(screen.getByTestId('address').textContent).toBe('/admin/editions/e-ih/match');
  });

  it('enregistre une feuille complète en brouillon, à la version lue', async () => {
    const admin = serving();
    openSite('/admin/editions/e-ih/match', { auth: authAs(ADMIN), admin });

    await screen.findByRole('heading', { level: 1, name: 'Saisir un match · IH #10' });
    fillSheet();
    fireEvent.change(screen.getByLabelText('Kills TOP A'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Côté B' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer en brouillon' }));

    expect(
      await screen.findByText(
        'Match 2 enregistré en brouillon : il sera visible après la publication.',
      ),
    ).toBeTruthy();
    const [editionId, version, match] = admin.recordMatch.mock.calls[0] as unknown as Parameters<
      AdminSource['recordMatch']
    >;
    expect([editionId, version]).toEqual(['e-ih', 3]);
    expect(match).toMatchObject({
      durationSeconds: 1930,
      winner: 'B',
      teams: ['Noxus', 'Ionia'],
    });
    // Une case jamais cochée n'envoie rien : la fonction en ligne peut être plus ancienne que le site.
    expect(match).not.toHaveProperty('isFinal');
    expect(match.lines[0]?.sides[0]).toEqual({
      playerId: 'p-0',
      champion: 'Ornn',
      kills: 4,
      deaths: 0,
      assists: 0,
      gold: 0,
    });
  });

  it('envoie la marque de la finale quand l’admin la coche', async () => {
    const admin = serving();
    openSite('/admin/editions/e-ih/match', { auth: authAs(ADMIN), admin });

    await screen.findByRole('heading', { level: 1, name: 'Saisir un match · IH #10' });
    fillSheet();
    fireEvent.click(screen.getByRole('radio', { name: 'Côté A' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'C’est la finale' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer en brouillon' }));

    await waitFor(() => {
      expect(admin.recordMatch).toHaveBeenCalledWith(
        'e-ih',
        3,
        expect.objectContaining({ isFinal: true }),
      );
    });
  });

  it('relit l’édition qu’un autre admin a modifiée, garde la feuille et la renvoie à la nouvelle version', async () => {
    const admin = {
      ...serving(),
      editionForm: vi
        .fn()
        .mockResolvedValueOnce(IH)
        .mockResolvedValue({ ...IH, edition: IH.edition && { ...IH.edition, version: 4 } }),
      recordMatch: vi
        .fn()
        .mockRejectedValueOnce(new CommandFailed('L’édition a changé.', 'stale_version'))
        .mockResolvedValue(3),
    };
    openSite('/admin/editions/e-ih/match', { auth: authAs(ADMIN), admin });

    await screen.findByRole('heading', { level: 1, name: 'Saisir un match · IH #10' });
    fillSheet();
    fireEvent.change(screen.getByLabelText('Kills TOP A'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Côté B' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer en brouillon' }));

    expect(
      await screen.findByText(
        'Un autre admin a modifié cette édition entre-temps : la page montre maintenant sa version. Vérifie-la avant de renvoyer.',
      ),
    ).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>('Kills TOP A').value).toBe('4');
    await waitFor(() => {
      expect(admin.editionForm).toHaveBeenCalledTimes(2);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer en brouillon' }));
    await waitFor(() => {
      expect(admin.recordMatch).toHaveBeenLastCalledWith('e-ih', 4, expect.anything());
    });
  });

  describe('quand un autre admin a modifié l’édition et que la relecture échoue', () => {
    const NEXT: EditionForm = { ...IH, edition: { ...EDITION, version: 4 } };
    const down = () => Promise.reject(new Error('Base injoignable'));
    const kills = () => screen.getByLabelText<HTMLInputElement>('Kills TOP A').value;
    const save = () => {
      fireEvent.click(screen.getByRole('button', { name: 'Enregistrer en brouillon' }));
    };

    /** Une feuille remplie, envoyée à la version 3 que le serveur refuse. */
    async function sendStaleSheet() {
      const admin = {
        ...serving(),
        editionForm: vi.fn(() => Promise.resolve(IH)),
        recordMatch: vi.fn((_edition: string, version: number) =>
          version === 4
            ? Promise.resolve(3)
            : Promise.reject(new CommandFailed('L’édition a changé.', 'stale_version')),
        ),
      };
      openSite('/admin/editions/e-ih/match', { auth: authAs(ADMIN), admin });
      await screen.findByLabelText('Kills TOP A');
      fillSheet();
      fireEvent.change(screen.getByLabelText('Kills TOP A'), { target: { value: '4' } });
      fireEvent.click(screen.getByRole('radio', { name: 'Côté B' }));
      admin.editionForm.mockImplementation(down);
      save();
      return admin;
    }

    it('garde la feuille et le dit, sans prétendre montrer la nouvelle version', async () => {
      await sendStaleSheet();

      expect((await screen.findByRole('alert')).textContent).toContain('n’a pas pu être relue');
      expect(kills()).toBe('4');
      expect(screen.queryByText(/la page montre maintenant sa version/)).toBeNull();
    });

    it('« Réessayer » garde la feuille, qui part ensuite à la nouvelle version', async () => {
      const admin = await sendStaleSheet();
      const retry = await screen.findByRole('button', { name: 'Réessayer' });
      admin.editionForm.mockResolvedValue(NEXT);

      fireEvent.click(retry);

      expect(await screen.findByText(/la page montre maintenant sa version/)).toBeTruthy();
      expect(kills()).toBe('4');
      save();
      await waitFor(() => {
        expect(admin.recordMatch).toHaveBeenLastCalledWith('e-ih', 4, expect.anything());
      });
    });

    it('renvoyée sans relire, la feuille est encore refusée, et la page le redit', async () => {
      const admin = await sendStaleSheet();
      const first = await screen.findByRole('alert');

      save();

      await waitFor(() => {
        expect(screen.getByRole('alert')).not.toBe(first);
      });
      expect(admin.recordMatch).toHaveBeenCalledTimes(2);
      expect(kills()).toBe('4');
    });
  });

  it('n’affiche aucune erreur sur une feuille vierge, avant le premier essai', async () => {
    openSite('/admin/editions/e-ih/match', { auth: authAs(ADMIN), admin: serving() });

    await screen.findByRole('heading', { level: 1, name: 'Saisir un match · IH #10' });

    expect(screen.queryByRole('list', { name: 'À corriger' })).toBeNull();
  });

  it('explique ce qui manque, et n’envoie rien tant que la feuille est incomplète', async () => {
    const admin = serving();
    openSite('/admin/editions/e-ih/match', { auth: authAs(ADMIN), admin });

    await screen.findByRole('heading', { level: 1, name: 'Saisir un match · IH #10' });
    fillSheet();
    fireEvent.change(screen.getByLabelText('Joueur MID B'), { target: { value: 'p-0' } });
    fireEvent.change(screen.getByLabelText('Champion ADC A'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Durée (min:s)'), { target: { value: '32' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer en brouillon' }));

    const problems = screen.getByRole('list', { name: 'À corriger' });
    expect(problems.textContent).toContain('La durée s’écrit en minutes et secondes');
    expect(problems.textContent).toContain('Aucun champion au ADC du côté A.');
    expect(problems.textContent).toContain('Joueur 0 est saisi deux fois.');
    expect(problems.textContent).toContain('Choisis le côté vainqueur.');
    expect(admin.recordMatch).not.toHaveBeenCalled();
  });

  it('propose les champions du jeu à chaque place', async () => {
    openSite('/admin/editions/e-ih/match', { auth: authAs(ADMIN), admin: serving() });

    const field = await screen.findByLabelText<HTMLInputElement>('Champion SUP B');

    const proposed = [...(field.list?.options ?? [])].map((option) => option.value);
    expect(proposed).toHaveLength(CHAMPIONS.length);
    expect(proposed).toEqual(expect.arrayContaining(['Ahri', "K'Sante", 'Wukong']));
  });

  it('nomme un champion inconnu et sa place, et n’envoie rien', async () => {
    const admin = serving();
    openSite('/admin/editions/e-ih/match', { auth: authAs(ADMIN), admin });

    await screen.findByRole('heading', { level: 1, name: 'Saisir un match · IH #10' });
    fillSheet();
    fireEvent.click(screen.getByRole('radio', { name: 'Côté A' }));
    fireEvent.change(screen.getByLabelText('Champion TOP A'), { target: { value: 'Garenn' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer en brouillon' }));

    expect(screen.getByRole('list', { name: 'À corriger' }).textContent).toBe(
      '« Garenn », au TOP du côté A, n’est pas un champion du jeu. Choisis-en un dans la liste.',
    );
    expect(admin.recordMatch).not.toHaveBeenCalled();
  });

  it('dit qu’un événement externe n’a pas de match', async () => {
    openSite('/admin/editions/e-lan/match', {
      auth: authAs(ADMIN),
      admin: serving({ ...IH, edition: { ...EDITION, type: 'external_lan' } }),
    });

    expect(await screen.findByText('Un événement externe n’a pas de match.')).toBeTruthy();
  });

  it('renvoie un simple membre vers la connexion', async () => {
    openSite('/admin/editions/e-ih/match', {
      auth: authAs({ accountId: 'u-1', name: 'Lanterne', role: 'member', adminExpired: false }),
      admin: serving(),
    });

    expect(await screen.findByRole('heading', { level: 1, name: 'Connexion' })).toBeTruthy();
  });
});

describe('les équipes et les joueurs, d’un match au suivant', () => {
  const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label).value;
  const teams = () => screen.getAllByLabelText<HTMLInputElement>('Équipe').map((i) => i.value);
  const players = () =>
    (['A', 'B'] as const).flatMap((side) => ROLES.map((role) => field(`Joueur ${role} ${side}`)));
  const button = (name: string) => screen.getByRole('button', { name });
  const TEN = PLAYERS.map((p) => p.id);
  const NONE = PLAYERS.map(() => '');

  /** Le match 1 oppose Noxus à Ionia ; le dernier, Demacia à Zaun, côtés échangés. */
  const LAST = anEditionMatch({
    matchId: 'm-2',
    matchNumber: 2,
    draft: true,
    isFinal: true,
    performances: anEditionMatch().performances.map((p) => ({
      ...p,
      side: p.side === 'A' ? 'B' : 'A',
      team: p.side === 'A' ? 'Zaun' : 'Demacia',
    })),
  });
  const LAST_PLAYERS = [...TEN.slice(5), ...TEN.slice(0, 5)];

  const servingLast = () => ({
    ...serving(),
    editionMatches: vi.fn(() => Promise.resolve([anEditionMatch(), LAST])),
  });

  async function open(admin: AdminSource) {
    openSite('/admin/editions/e-ih/match', { auth: authAs(ADMIN), admin });
    await screen.findByRole('button', { name: 'Enregistrer en brouillon' });
  }

  function expectResultEmpty() {
    expect(field('Durée (min:s)')).toBe('');
    for (const radio of screen.getAllByRole<HTMLInputElement>('radio')) {
      expect(radio.checked).toBe(false);
    }
    expect(screen.getByRole<HTMLInputElement>('checkbox').checked).toBe(false);
    for (const side of ['A', 'B']) {
      for (const role of ROLES) {
        expect(field(`Champion ${role} ${side}`)).toBe('');
        for (const stat of ['Kills', 'Morts', 'Assists', 'Or']) {
          expect(field(`${stat} ${role} ${side}`)).toBe('0');
        }
      }
    }
  }

  it('restent après un enregistrement, et le reste se vide', async () => {
    const admin = serving();
    await open(admin);
    fillSheet();
    for (const stat of ['Kills', 'Morts', 'Assists', 'Or']) {
      fireEvent.change(screen.getByLabelText(`${stat} TOP A`), { target: { value: '4' } });
    }
    fireEvent.click(screen.getByRole('radio', { name: 'Côté B' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'C’est la finale' }));

    fireEvent.click(button('Enregistrer en brouillon'));

    await screen.findByText(/Match 2 enregistré en brouillon/);
    expect(teams()).toEqual(['Noxus', 'Ionia']);
    expect(players()).toEqual(TEN);
    expectResultEmpty();
    expect(admin.recordMatch).toHaveBeenCalledTimes(1);
  });

  it('sont ceux du dernier match quand la saisie se rouvre, sans rien enregistrer', async () => {
    const admin = { ...servingLast(), recordMatch: vi.fn(() => Promise.resolve(3)) };

    await open(admin);

    expect(teams()).toEqual(['Demacia', 'Zaun']);
    expect(players()).toEqual(LAST_PLAYERS);
    expectResultEmpty();
    expect(admin.recordMatch).not.toHaveBeenCalled();
  });

  const unreadable = () => ({
    ...serving(),
    editionMatches: () => Promise.reject(new Error('Base injoignable')),
  });

  it('manquent si le dernier match ne se lit pas : la feuille est vide, et le dit', async () => {
    await open(unreadable());

    expect(screen.getByText(/n’ont pas pu être repris/)).toBeTruthy();
    expect(teams()).toEqual(['', '']);
    expect(players()).toEqual(NONE);
  });

  it('se saisissent à la main si le dernier match ne se lit pas, et restent ensuite', async () => {
    await open(unreadable());
    fillSheet();
    fireEvent.click(screen.getByRole('radio', { name: 'Côté B' }));

    fireEvent.click(button('Enregistrer en brouillon'));

    await screen.findByText(/Match 2 enregistré en brouillon/);
    expect(teams()).toEqual(['Noxus', 'Ionia']);
    expect(screen.queryByText(/n’ont pas pu être repris/)).toBeNull();
  });

  it('ne remplacent pas ce que l’admin a tapé quand la page relit l’édition', async () => {
    const admin = {
      ...serving(),
      editionMatches: vi.fn().mockResolvedValueOnce([]).mockResolvedValue([LAST]),
      recordMatch: () => Promise.reject(new CommandFailed('L’édition a changé.', 'stale_version')),
    };
    await open(admin);
    fillSheet();
    fireEvent.click(screen.getByRole('radio', { name: 'Côté B' }));

    fireEvent.click(button('Enregistrer en brouillon'));

    await screen.findByText(/la page montre maintenant sa version/);
    expect(teams()).toEqual(['Noxus', 'Ionia']);
    expect(players()).toEqual(TEN);
    expect(field('Champion TOP A')).toBe('Ornn');
  });

  it('ne passent pas d’une édition à l’autre', async () => {
    const admin = {
      ...serving(),
      editionMatches: vi.fn((editionId: string) =>
        Promise.resolve(editionId === 'e-ih' ? [LAST] : []),
      ),
    };
    await open(admin);
    expect(teams()).toEqual(['Demacia', 'Zaun']);

    goTo('/admin/editions/e-autre/match');

    await waitFor(() => {
      expect(teams()).toEqual(['', '']);
    });
    expect(players()).toEqual(NONE);
  });

  describe('« Tout vider »', () => {
    it('vide aussitôt une feuille que l’admin n’a pas touchée, et rend le focus au titre', async () => {
      await open(servingLast());

      press(button('Tout vider'));

      expect(teams()).toEqual(['', '']);
      expect(players()).toEqual(NONE);
      expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
    });

    it('demande avant de perdre une saisie en cours, et la garde si l’admin annule', async () => {
      await open(servingLast());
      fireEvent.change(screen.getByLabelText('Durée (min:s)'), { target: { value: '32:10' } });

      press(button('Tout vider'));
      expect(screen.getByText(/sera perdu/)).toBeTruthy();
      press(button('Annuler'));

      expect(field('Durée (min:s)')).toBe('32:10');
      expect(teams()).toEqual(['Demacia', 'Zaun']);
      expect(document.activeElement).toBe(button('Tout vider'));
    });

    it('vide la saisie en cours une fois confirmé, sans rien enregistrer', async () => {
      const admin = servingLast();
      await open(admin);
      fillSheet();

      press(button('Tout vider'));
      press(button('Oui, tout vider'));

      expect(teams()).toEqual(['', '']);
      expect(players()).toEqual(NONE);
      expectResultEmpty();
      expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
      expect(admin.recordMatch).not.toHaveBeenCalled();
    });

    it('attend la fin d’un envoi', async () => {
      const admin = { ...serving(), recordMatch: () => new Promise<number>(() => undefined) };
      await open(admin);
      fillSheet();
      fireEvent.click(screen.getByRole('radio', { name: 'Côté B' }));
      fireEvent.click(button('Enregistrer en brouillon'));

      fireEvent.click(button('Tout vider'));

      expect(button('Tout vider').getAttribute('aria-disabled')).toBe('true');
      expect(screen.queryByText(/sera perdu/)).toBeNull();
      expect(teams()).toEqual(['Noxus', 'Ionia']);
    });
  });
});

describe('le focus, à la saisie d’un match', () => {
  const pressSave = async () => {
    await screen.findByRole('heading', { level: 1, name: 'Saisir un match · IH #10' });
    fillSheet();
    fireEvent.click(screen.getByRole('radio', { name: 'Côté B' }));
    press(screen.getByRole('button', { name: 'Enregistrer en brouillon' }));
  };

  it('va au titre quand une feuille neuve remplace l’ancienne', async () => {
    openSite('/admin/editions/e-ih/match', { auth: authAs(ADMIN), admin: serving() });

    await pressSave();

    await screen.findByText(/Match 2 enregistré en brouillon/);
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
    });
  });

  it('reste sur le bouton après un refus', async () => {
    const admin = {
      ...serving(),
      recordMatch: () => Promise.reject(new CommandFailed('Joueur inconnu.')),
    };
    openSite('/admin/editions/e-ih/match', { auth: authAs(ADMIN), admin });

    await pressSave();

    await screen.findByText(/Joueur inconnu/);
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Enregistrer en brouillon' }),
    );
  });
});

describe('la série d’un match qu’on saisit', () => {
  const LEAGUE: EditionForm = { ...IH, edition: { ...EDITION, type: 'league_div2' } };
  const SERIES = { id: 's-1', round: null, matchday: 4, bestOf: 3 } as const;
  const game = (matchNumber: number, winnerTeam = 'Ionia', series: SeriesFact = SERIES) =>
    anEditionMatch({ matchId: `m-${String(matchNumber)}`, matchNumber, winnerTeam, series });
  const givenGames = (matches: readonly EditionMatch[], form = LEAGUE) => ({
    ...serving(form),
    editionMatches: vi.fn(() => Promise.resolve([...matches])),
    importDirectory: () => Promise.resolve({ players: [], teams: [] }),
  });
  const teams = () => screen.getAllByLabelText<HTMLInputElement>('Équipe').map((i) => i.value);
  const select = (name: string) => screen.getByLabelText<HTMLSelectElement>(name);
  const choose = (name: string, value: string) => {
    fireEvent.change(screen.getByLabelText(name), { target: { value } });
  };
  async function open(admin: AdminSource) {
    openSite('/admin/editions/e-1/match', { auth: authAs(ADMIN), admin });
    await screen.findByRole('button', { name: 'Enregistrer en brouillon' });
  }
  const record = (side: 'A' | 'B' = 'B') => {
    fireEvent.click(screen.getByRole('radio', { name: `Côté ${side}` }));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer en brouillon' }));
  };
  const sent = async (admin: ReturnType<typeof givenGames>) => {
    await screen.findByText(/enregistré en brouillon/);
    return (
      admin.recordMatch.mock.calls[0] as unknown as Parameters<AdminSource['recordMatch']>
    )[2];
  };

  it('s’ouvre à la journée choisie, au format de la ligue', async () => {
    const admin = givenGames([]);
    await open(admin);
    fillSheet();
    choose('Journée', '4');
    expect(select('Format').value).toBe('3');
    record();

    const match = await sent(admin);
    expect(match).toMatchObject({
      isFinal: false,
      series: { kind: 'new', round: null, matchday: 4 },
    });
    // Le format habituel ne part pas : le serveur le connaît.
    expect(match.series).not.toHaveProperty('bestOf');
  });

  it('le tour propose son format, et dit la finale à la place de la case', async () => {
    const admin = givenGames([]);
    await open(admin);
    fillSheet();
    expect(screen.queryByRole('checkbox', { name: 'C’est la finale' })).toBeNull();

    choose('Tour', 'grandFinal');
    expect(select('Format').value).toBe('5');
    expect(screen.queryByLabelText('Journée')).toBeNull();
    choose('Format', '3');
    record();

    expect(await sent(admin)).toMatchObject({
      isFinal: true,
      series: { kind: 'new', round: 'grandFinal', matchday: null, bestOf: 3 },
    });
  });

  it('une LAN n’a pas de journée : ses poules sont en BO1, son bracket en BO3', async () => {
    await open(givenGames([], { ...IH, edition: { ...EDITION, type: 'lan' } }));

    expect(select('Tour').selectedOptions[0]?.textContent).toBe('Phase de poules');
    expect(screen.queryByLabelText('Journée')).toBeNull();
    expect(select('Format').value).toBe('1');
    choose('Tour', 'winnerFinal');
    expect(select('Format').value).toBe('3');
  });

  it('continue tant qu’elle n’est pas gagnée, avec les mêmes équipes', async () => {
    const admin = givenGames([game(1)]);
    await open(admin);

    expect(teams()).toEqual(['Noxus', 'Ionia']);
    expect(
      screen.getByText('Manche 2 de la série déjà commencée : Noxus 0–1 Ionia, en BO3.'),
    ).toBeTruthy();
    fillSheet();
    record('A');

    expect(await sent(admin)).toMatchObject({ series: { kind: 'existing', seriesId: 's-1' } });
    // 1 – 1 : la manche décisive se joue entre les mêmes.
    expect(teams()).toEqual(['Noxus', 'Ionia']);
  });

  it('ne passe pas son format, choisi à la main, à l’affiche suivante', async () => {
    const admin = givenGames([]);
    await open(admin);
    fillSheet();
    choose('Format', '5');
    record();
    await sent(admin);

    const [teamA] = screen.getAllByLabelText('Équipe');
    if (teamA) fireEvent.change(teamA, { target: { value: 'Zaun' } });

    expect(select('Format').value).toBe('3');
  });

  it('laisse la place à d’autres équipes, à la même journée, une fois gagnée', async () => {
    const admin = givenGames([game(1)]);
    await open(admin);
    fillSheet();
    record('B');

    await sent(admin);
    expect(teams()).toEqual(['', '']);
    expect(screen.getByLabelText<HTMLInputElement>('Journée').value).toBe('4');
  });

  it('gagnée avant l’ouverture, elle n’est pas proposée', async () => {
    await open(givenGames([game(1), game(2)]));

    expect(teams()).toEqual(['', '']);
    expect(screen.getByLabelText<HTMLInputElement>('Journée').value).toBe('4');
  });

  it('ne s’ouvre une seconde fois que si l’admin le demande', async () => {
    const admin = givenGames([game(1), game(2)]);
    await open(admin);
    fillSheet();
    expect(screen.getByText(/Cette série est déjà gagnée : Noxus 0–2 Ionia/)).toBeTruthy();

    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Ouvrir une autre série entre ces équipes' }),
    );
    expect(screen.getByText('Ce match ouvre une nouvelle série.')).toBeTruthy();
    record();

    expect(await sent(admin)).toMatchObject({ series: { kind: 'new', matchday: 4 } });
  });

  it('ne se devine pas si les matchs ne se lisent pas : la page le dit, sans feuille', async () => {
    openSite('/admin/editions/e-1/match', {
      auth: authAs(ADMIN),
      admin: {
        ...givenGames([]),
        editionMatches: () => Promise.reject(new Error('Base injoignable')),
      },
    });

    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Enregistrer en brouillon' })).toBeNull();
  });

  it('refusée par un serveur sans la mise à jour, elle garde la saisie et l’explique', async () => {
    const admin = {
      ...givenGames([]),
      recordMatch: () => Promise.reject(new CommandFailed('400', 'invalid_input')),
    };
    await open(admin);
    fillSheet();
    record();

    expect((await screen.findByRole('alert')).textContent).toContain(
      'pas encore la mise à jour des séries',
    );
    expect(teams()).toEqual(['Noxus', 'Ionia']);
  });

  it('n’existe pas sur une base sans séries : la case « Finale » reste, comme avant', async () => {
    const admin = givenGames([], { ...LEAGUE, knowsSeries: false });
    await open(admin);
    expect(screen.queryByLabelText('Tour')).toBeNull();
    expect(screen.getByRole('checkbox', { name: 'C’est la finale' })).toBeTruthy();
    fillSheet();
    record();

    expect(await sent(admin)).not.toHaveProperty('series');
  });
});
