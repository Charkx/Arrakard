import { fireEvent, screen } from '@testing-library/react';
import { vi } from 'vitest';
import type { AdminSource } from '#src/data/admin-source.ts';
import type { AdminEdition, DraftMatch } from '#src/features/admin/admin.ts';
import type { NamedPreview, PublicationResult } from '#src/features/admin/preview.ts';
import { NOBODY, openSite, REFUSED } from './render.tsx';

// Un espace admin où plusieurs éditions attendent d'être publiées (#150).

export const ADMIN_ACCOUNT = {
  ...NOBODY,
  currentUser: () =>
    Promise.resolve({
      accountId: 'u-1',
      name: 'Kinox',
      role: 'admin',
      adminExpired: false,
    } as const),
};

export const DRAFT_INHOUSE: AdminEdition = {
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
export const DRAFT_LEAGUE: AdminEdition = {
  ...DRAFT_INHOUSE,
  editionId: 'e-ligue',
  name: 'Ligue D1 #4',
  type: 'league_div1',
  date: '2026-12-04',
};
/** La plus récente, mais sa saison est clôturée : le serveur refuse de la publier (ADR 0032). */
export const DRAFT_CLOSED: AdminEdition = {
  ...DRAFT_INHOUSE,
  editionId: 'e-close',
  name: 'Coupe des Dunes',
  date: '2026-12-20',
  season: { id: 's-2', name: 'Saison 2', status: 'closed' },
};

/** L'aperçu d'une édition : un seul joueur, qui porte son nom. */
export const previewOf = (editionId: string): NamedPreview => ({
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

export const draftOf = (editionId: string): DraftMatch => ({
  matchNumber: 1,
  matchday: null,
  isFinal: false,
  teamA: 'NOX',
  teamB: 'FRE',
  winnerTeam: `Équipe de ${editionId}`,
});

/** Une source où ces éditions attendent ; une édition publiée n'a plus de brouillon. */
export function servingDrafts(editions: AdminEdition[], changes: Partial<AdminSource> = {}) {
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

export const PUBLISH_TAB = '2. Ce qui va changer';
export const ENTRY_TAB = '1. Saisie des résultats';

export async function openTab(admin: AdminSource, tab: string) {
  openSite('/admin', { auth: ADMIN_ACCOUNT, admin });
  fireEvent.click(await screen.findByRole('tab', { name: tab }));
}

export const editionList = () =>
  screen.getByRole<HTMLSelectElement>('combobox', { name: 'Édition à publier' });
export const chooseEdition = (editionId: string) => {
  fireEvent.change(editionList(), { target: { value: editionId } });
};
export const publishShown = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Publier les résultats' }));
  fireEvent.click(screen.getByRole('button', { name: 'Oui, publier' }));
};

/** Une réponse que le test envoie quand il veut. */
export function later<T>() {
  let answer: (value: T) => void = () => undefined;
  let refuse: (error: Error) => void = () => undefined;
  const promise = new Promise<T>((resolve, reject) => {
    answer = resolve;
    refuse = reject;
  });
  return { promise, answer, refuse };
}
