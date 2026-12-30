import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandFailed, type AdminSource } from '#src/data/admin-source.ts';
import type { EditionForm } from '#src/features/admin/edition-form.ts';
import type { DirectoryEntry } from '#src/features/admin/import-review.ts';
import { NOBODY, openSite } from '#support/render.tsx';
import { aMatchWorkbook, aWorkbook } from '#support/workbook.ts';
import { knownTeam } from '#support/site-data.ts';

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

/** Une journée de ligue sans match, à la version 3. */
const DAY: NonNullable<EditionForm['edition']> = {
  name: 'Ligue D1, journée 3',
  type: 'league_div1',
  date: '2026-11-20',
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
const FORM: EditionForm = {
  edition: DAY,
  seasons: [],
  players: [],
  knowsStartTime: true,
  knowsSeries: true,
};

/** Des pseudos inventés : les neuf premiers sont connus, « Zephir » ne l'est pas. */
const NAMES = [
  'Zéphyr',
  'Brise',
  'Mistral',
  'Sirocco',
  'Foehn',
  'Alizé',
  'Bora',
  'Noroît',
  'Autan',
  'Zephir',
];
const known = (nickname: string, teamTag: string | null): DirectoryEntry => ({
  playerId: `p-${nickname}`,
  nickname,
  aliases: [nickname],
  teamTag,
  archived: false,
  status: teamTag === null ? null : 'starter',
});
/** Sirocco est à VNT mais joue pour NOX ; ION est une équipe inconnue. */
const DIRECTORY = {
  players: NAMES.slice(0, 9).map((n) => known(n, n === 'Sirocco' ? 'VNT' : null)),
  teams: [knownTeam('NOX'), knownTeam('VNT')],
};

const DONE = { matches: 1, createdPlayers: 0, createdTeams: 1, transfers: 1 };

function serving(
  importEdition: AdminSource['importEdition'] = () => Promise.resolve(DONE),
  importedIn: string | null = null,
) {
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
    editionForm: vi.fn(() => Promise.resolve(FORM)),
    createEdition: refused,
    updateEdition: refused,
    archiveEdition: refused,
    closeEdition: refused,
    recordMatch: refused,
    scheduledMatches: () => Promise.resolve(null),
    scheduleMatch: refused,
    correctScheduledMatch: refused,
    ruleScheduledMatch: refused,
    deleteScheduledMatch: refused,
    importDirectory: vi.fn(() => Promise.resolve(DIRECTORY)),
    importedIn: () => Promise.resolve(importedIn),
    importEdition: vi.fn(importEdition),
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

/** Choisit ce fichier dans le champ. */
async function choose(contents: BlobPart) {
  const input = await screen.findByLabelText('Fichier Excel');
  fireEvent.change(input, { target: { files: [new File([contents], 'journee-3.xlsx')] } });
}

/** Décide chaque cas du fichier de `NAMES`. */
async function decideEverything() {
  fireEvent.change(await screen.findByLabelText(/^Zephir/), { target: { value: 'p-Zéphyr' } });
  fireEvent.change(screen.getByLabelText(/^ION ·/), { target: { value: 'create' } });
  const transfer = screen.getByRole('radiogroup', { name: 'Sirocco : VNT → NOX' });
  fireEvent.click(within(transfer).getByLabelText('Appliquer'));
}

describe('l’import du fichier Excel d’une édition', () => {
  it('liste les cas à décider, par sorte, avant d’importer', async () => {
    openSite('/admin/editions/e-j3', { auth: ADMIN, admin: serving() });

    await choose(aMatchWorkbook(NAMES));

    expect(await screen.findByText('1 match(s) · 9 joueur(s) reconnu(s)')).toBeTruthy();
    expect(screen.getByText('Joueurs non reconnus (1)')).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Relier à Zéphyr (83 %)' })).toBeTruthy();
    expect(screen.getByText('Équipes inconnues (1)')).toBeTruthy();
    expect(screen.getByText('Transferts (1)')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Importer' }).disabled).toBe(true);
  });

  it('envoie les lignes et les décisions, à la version lue, puis dit ce qui a été écrit', async () => {
    const admin = serving();
    openSite('/admin/editions/e-j3', { auth: ADMIN, admin });
    await choose(aMatchWorkbook(NAMES));
    await decideEverything();

    fireEvent.click(screen.getByRole('button', { name: 'Importer' }));

    expect(
      await screen.findByText(
        'Matchs importés en brouillon : 1. Joueurs créés : 0. Équipes créées : 1. Transferts : 1.',
      ),
    ).toBeTruthy();
    const [editionId, version, rows, decisions] = admin.importEdition.mock.calls[0] ?? [];
    expect([editionId, version, rows?.length]).toEqual(['e-j3', 3, 5]);
    expect(decisions).toEqual({
      names: { zephir: { kind: 'existing', playerId: 'p-Zéphyr' } },
      unknownTeams: { ION: 'create' },
      transfers: { 'p-Sirocco': 'apply' },
    });
    // La page relit l'édition juste après avoir affiché le résultat.
    await waitFor(() => {
      expect(admin.editionForm).toHaveBeenCalledTimes(2);
    });
  });

  it('propose de désigner la finale parmi les matchs du fichier, rien de coché d’avance', async () => {
    const admin = serving();
    openSite('/admin/editions/e-j3', { auth: ADMIN, admin });
    await choose(aMatchWorkbook(NAMES));
    await decideEverything();

    const final = screen.getByRole<HTMLInputElement>('checkbox', { name: 'Match 1 · NOX vs ION' });
    expect(final.checked).toBe(false);
    fireEvent.click(final);
    fireEvent.click(screen.getByRole('button', { name: 'Importer' }));

    await screen.findByText(/^Matchs importés en brouillon/);
    expect(admin.importEdition.mock.calls[0]?.[3].finalMatches).toEqual([1]);
  });

  it('une finale cochée puis décochée n’est pas envoyée', async () => {
    const admin = serving();
    openSite('/admin/editions/e-j3', { auth: ADMIN, admin });
    await choose(aMatchWorkbook(NAMES));
    await decideEverything();

    const final = screen.getByRole('checkbox', { name: 'Match 1 · NOX vs ION' });
    fireEvent.click(final);
    fireEvent.click(final);
    fireEvent.click(screen.getByRole('button', { name: 'Importer' }));

    await screen.findByText(/^Matchs importés en brouillon/);
    expect(admin.importEdition.mock.calls[0]?.[3].finalMatches).toEqual([]);
  });

  it('montre les problèmes d’un fichier mal formé, sans rien proposer d’importer', async () => {
    openSite('/admin/editions/e-j3', { auth: ADMIN, admin: serving() });

    await choose(aWorkbook());

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Le fichier sera refusé :\nMatch 1 (lignes 3, 5) : 2 ligne(s) au lieu de 5.',
    );
    expect(screen.queryByRole('button', { name: 'Importer' })).toBeNull();
  });

  it('relie une équipe inconnue à une équipe connue, et ne propose plus le transfert vers elle', async () => {
    const admin = serving();
    openSite('/admin/editions/e-j3', { auth: ADMIN, admin });
    await choose(aMatchWorkbook(NAMES));

    fireEvent.change(await screen.findByLabelText(/^ION ·/), { target: { value: 'team:VNT' } });

    // Sirocco joue pour NOX : son transfert reste proposé.
    expect(screen.getByRole('radiogroup', { name: 'Sirocco : VNT → NOX' })).toBeTruthy();
  });

  /** Le fichier choisi, avec deux équipes inconnues : NOX et ION. */
  async function twoUnknownTeams() {
    const directory = { players: DIRECTORY.players, teams: [knownTeam('VNT')] };
    const admin = { ...serving(), importDirectory: () => Promise.resolve(directory) };
    openSite('/admin/editions/e-j3', { auth: ADMIN, admin });
    await choose(aMatchWorkbook(NAMES));
    return {
      ion: await screen.findByLabelText<HTMLSelectElement>(/^ION ·/),
      nox: screen.getByLabelText<HTMLSelectElement>(/^NOX ·/),
    };
  }

  it('propose de relier une équipe à une autre, une fois celle-ci créée par le même import', async () => {
    const { ion, nox } = await twoUnknownTeams();
    const linkToIon = (select: HTMLElement) =>
      within(select).queryByRole('option', { name: 'Relier à ION (créée par cet import)' });
    expect(linkToIon(nox)).toBeNull();

    fireEvent.change(ion, { target: { value: 'create' } });

    expect(linkToIon(nox)).toBeTruthy();
    expect(linkToIon(ion)).toBeNull();
  });

  it('une équipe reliée est de nouveau à décider si l’autre n’est plus créée', async () => {
    const { ion, nox } = await twoUnknownTeams();
    fireEvent.change(ion, { target: { value: 'create' } });
    fireEvent.change(nox, { target: { value: 'team:ION' } });
    expect(nox.value).toBe('team:ION');

    fireEvent.change(ion, { target: { value: 'ignore' } });

    expect(nox.value).toBe('');
  });

  it('nomme les matchs de la finale avec l’équipe reliée, qui sera enregistrée', async () => {
    openSite('/admin/editions/e-j3', { auth: ADMIN, admin: serving() });
    await choose(aMatchWorkbook(NAMES));

    fireEvent.change(await screen.findByLabelText(/^ION ·/), { target: { value: 'team:VNT' } });

    expect(screen.getByRole('checkbox', { name: 'Match 1 · NOX vs VNT' })).toBeTruthy();
  });

  it('prévient qu’un fichier a déjà été importé, sans proposer de l’importer', async () => {
    openSite('/admin/editions/e-j3', { auth: ADMIN, admin: serving(undefined, 'IH #12') });

    await choose(aMatchWorkbook(NAMES));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Ce fichier a déjà été importé, dans l’édition « IH #12 ».',
    );
    expect(screen.queryByRole('button', { name: 'Importer' })).toBeNull();
  });

  it('montre le refus du serveur, une ligne par ligne du message', async () => {
    const admin = serving(() =>
      Promise.reject(
        new CommandFailed('Ce fichier a déjà été importé, dans l’édition « IH #12 ».'),
      ),
    );
    openSite('/admin/editions/e-j3', { auth: ADMIN, admin });
    await choose(aMatchWorkbook(NAMES));
    await decideEverything();

    fireEvent.click(screen.getByRole('button', { name: 'Importer' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Ce fichier a déjà été importé, dans l’édition « IH #12 ».',
    );
  });

  it('relit l’édition qu’un autre admin a modifiée entre-temps, et le dit', async () => {
    const admin = serving(() =>
      Promise.reject(new CommandFailed('L’édition a changé.', 'stale_version')),
    );
    openSite('/admin/editions/e-j3', { auth: ADMIN, admin });
    await choose(aMatchWorkbook(NAMES));
    await decideEverything();

    fireEvent.click(screen.getByRole('button', { name: 'Importer' }));

    expect(
      await screen.findByText(
        'Un autre admin a modifié cette édition entre-temps : la page montre maintenant sa version. Vérifie-la avant de renvoyer.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('dit qu’un fichier n’est pas un fichier Excel, sans rien envoyer', async () => {
    const admin = serving();
    openSite('/admin/editions/e-j3', { auth: ADMIN, admin });

    await choose(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]));

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(admin.importEdition).not.toHaveBeenCalled();
  });

  it('n’est pas proposé pour un événement externe', async () => {
    const admin = {
      ...serving(),
      editionForm: () =>
        Promise.resolve({ ...FORM, edition: { ...DAY, type: 'external_lan' as const } }),
    };
    openSite('/admin/editions/e-lan', { auth: ADMIN, admin });

    expect(await screen.findByLabelText('Nom')).toBeTruthy();
    expect(screen.queryByLabelText('Fichier Excel')).toBeNull();
  });
});
