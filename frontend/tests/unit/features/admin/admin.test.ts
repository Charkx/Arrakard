import { describe, expect, it } from 'vitest';
import {
  adminSummary,
  bySeason,
  editionToPublish,
  timeSince,
  type AdminEdition,
} from '#src/features/admin/admin.ts';

function anEdition(overrides: Partial<AdminEdition> = {}): AdminEdition {
  return {
    editionId: 'e-1',
    name: 'In House #12',
    type: 'inhouse',
    date: '2026-11-02',
    season: { id: 's-3', name: 'Saison 3', status: 'open' },
    closedAt: null,
    hasPublishedResults: true,
    hasPublishedFinal: false,
    draftCount: 0,
    capacity: null,
    registrationCount: 0,
    ...overrides,
  };
}

describe('bySeason', () => {
  it('ne rend aucune section sans édition', () => {
    expect(bySeason([], '2026-11-22')).toEqual([]);
  });

  it('range les éditions par saison, la saison en cours d’abord, puis la plus récente', () => {
    const sections = bySeason(
      [
        anEdition({
          editionId: 'ancienne',
          season: { id: 's-1', name: 'Saison 1', status: 'closed' },
          date: '2025-03-01',
        }),
        anEdition({ editionId: 'en-cours', date: '2026-11-02' }),
        anEdition({
          editionId: 'precedente',
          season: { id: 's-2', name: 'Saison 2', status: 'closed' },
          date: '2026-06-14',
        }),
      ],
      '2026-11-22',
    );

    expect(sections.map((s) => s.season?.name)).toEqual(['Saison 3', 'Saison 2', 'Saison 1']);
  });

  it('dit terminée une ligue sans finale d’une saison clôturée, et elle seule', () => {
    const league = { type: 'league_div1', date: '2025-03-10' } as const;
    const sections = bySeason(
      [
        anEdition({ ...league, season: { id: 's-1', name: 'Saison 1', status: 'closed' } }),
        anEdition(league),
        anEdition({ ...league, season: null }),
      ],
      '2026-11-22',
    );

    expect(sections.map((s) => [s.season?.name, s.editions[0]?.status])).toEqual([
      ['Saison 3', 'ongoing'],
      ['Saison 1', 'completed'],
      [undefined, 'ongoing'],
    ]);
  });

  it('met les éditions hors saison à la fin', () => {
    const sections = bySeason(
      [
        anEdition({
          editionId: 'hors',
          season: null,
          date: '2026-12-01',
        }),
        anEdition(),
      ],
      '2026-11-22',
    );

    expect(sections.map((s) => s.season?.name ?? null)).toEqual(['Saison 3', null]);
  });

  it('montre dans une saison la plus récente édition en haut, avec son statut déduit', () => {
    const [section] = bySeason(
      [
        anEdition({ editionId: 'lan', type: 'lan', date: '2026-10-19', hasPublishedFinal: true }),
        anEdition({ editionId: 'ligue', type: 'league_div1', date: '2026-11-09', draftCount: 2 }),
        anEdition({
          editionId: 'a-venir',
          type: 'tournament',
          date: '2026-12-05',
          hasPublishedResults: false,
        }),
      ],
      '2026-11-22',
    );

    expect(section?.editions.map((e) => [e.editionId, e.status, e.draftCount])).toEqual([
      ['a-venir', 'upcoming', 0],
      ['ligue', 'ongoing', 2],
      ['lan', 'completed', 0],
    ]);
  });
});

describe('adminSummary', () => {
  it('ne propose rien sans édition', () => {
    expect(adminSummary([], '2026-12-22')).toEqual({ editionsWithDrafts: [], next: null });
  });

  it('liste les éditions qui ont des brouillons, la plus récente d’abord', () => {
    const { editionsWithDrafts } = adminSummary(
      [
        anEdition({ editionId: 'sans', date: '2026-12-20', draftCount: 0 }),
        anEdition({ editionId: 'ancienne', date: '2026-11-02', draftCount: 3 }),
        anEdition({ editionId: 'recente', date: '2026-12-13', draftCount: 1 }),
      ],
      '2026-12-22',
    );

    expect(editionsWithDrafts.map((e) => e.editionId)).toEqual(['recente', 'ancienne']);
  });

  it('annonce l’édition à venir la plus proche, avec ses inscrits', () => {
    const { next } = adminSummary(
      [
        anEdition({ editionId: 'passee', date: '2026-12-13', hasPublishedResults: true }),
        anEdition({ editionId: 'lointaine', date: '2027-02-13', hasPublishedResults: false }),
        anEdition({
          editionId: 'proche',
          date: '2026-12-26',
          hasPublishedResults: false,
          capacity: 20,
          registrationCount: 11,
        }),
      ],
      '2026-12-22',
    );

    expect(next).toMatchObject({ editionId: 'proche', capacity: 20, registrationCount: 11 });
  });

  it('n’annonce pas une édition terminée d’avance : clôturée, ou d’une saison clôturée', () => {
    const later = { date: '2026-12-26', hasPublishedResults: false };
    const { next } = adminSummary(
      [
        anEdition({ ...later, closedAt: '2026-12-20T20:00:00.000Z' }),
        anEdition({ ...later, season: { id: 's-2', name: 'Saison 2', status: 'closed' } }),
      ],
      '2026-12-22',
    );

    expect(next).toBeNull();
  });

  it('compte une édition du jour comme la prochaine', () => {
    const { next } = adminSummary(
      [anEdition({ editionId: 'ce-soir', date: '2026-12-22', hasPublishedResults: false })],
      '2026-12-22',
    );

    expect(next?.editionId).toBe('ce-soir');
  });
});

describe('editionToPublish', () => {
  const closed = { id: 's-2', name: 'Saison 2', status: 'closed' } as const;
  const recentButClosed = anEdition({ editionId: 'close', date: '2026-12-13', season: closed });
  const older = anEdition({ editionId: 'ancienne', date: '2026-11-02' });
  const oldest = anEdition({ editionId: 'plus-ancienne', date: '2026-10-05' });

  it('ne choisit rien sans brouillon', () => {
    expect(editionToPublish([], 'publiee')).toBeNull();
  });

  it('choisit la plus récente qui peut se publier, pas celle d’une saison clôturée', () => {
    expect(editionToPublish([recentButClosed, older, oldest], null)).toBe(older);
  });

  it('choisit une édition d’une saison clôturée s’il n’y a qu’elle', () => {
    expect(editionToPublish([recentButClosed], null)).toBe(recentButClosed);
  });

  it('peut choisir une édition hors saison', () => {
    const offSeason = anEdition({ editionId: 'hors', season: null });

    expect(editionToPublish([recentButClosed, offSeason], null)).toBe(offSeason);
  });

  it('garde l’édition affichée tant qu’elle a des brouillons', () => {
    expect(editionToPublish([recentButClosed, older, oldest], 'plus-ancienne')).toBe(oldest);
  });

  it('revient au choix d’office quand l’édition affichée n’a plus de brouillon', () => {
    expect(editionToPublish([recentButClosed, older], 'publiee')).toBe(older);
  });
});

describe('timeSince', () => {
  const now = new Date('2026-12-22T21:00:00Z');
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

  it('rend « à l’instant » sous une minute, puis des minutes, des heures et des jours', () => {
    expect(timeSince(ago(30_000), now)).toBeNull();
    expect(timeSince(ago(2 * 60_000), now)).toEqual({ value: 2, unit: 'minute' });
    expect(timeSince(ago(59 * 60_000 + 59_000), now)).toEqual({ value: 59, unit: 'minute' });
    expect(timeSince(ago(3 * 3_600_000 + 60_000), now)).toEqual({ value: 3, unit: 'hour' });
    expect(timeSince(ago(2 * 86_400_000), now)).toEqual({ value: 2, unit: 'day' });
  });

  it('rend « à l’instant » pour une date un peu en avance sur l’horloge du navigateur', () => {
    expect(timeSince(ago(-5_000), now)).toBeNull();
  });
});
