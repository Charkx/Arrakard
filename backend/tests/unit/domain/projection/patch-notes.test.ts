import { describe, expect, it } from 'vitest';
import type { Facts, PatchNoteFact } from '#domain/facts.ts';
import { compareRules, projectPatchNoteShifts } from '#domain/projection/patch-notes.ts';
import { project } from '#domain/projection/project.ts';
import { E1_E2_RATING_RULES, V1_RATING_RULES } from '#domain/rating/rules.ts';
import { anEdition, facts, type PerfSpec } from '#support/domain/facts.ts';

const strong = (playerId: string): PerfSpec => ({ playerId, kills: 12, deaths: 1, assists: 9 });
const weak = (playerId: string): PerfSpec => ({
  playerId,
  result: 'loss',
  kills: 0,
  deaths: 9,
  assists: 1,
});
const eight = (spec: PerfSpec): PerfSpec[][] => Array.from({ length: 8 }, () => [spec]);

const aPatchNote = (overrides: Partial<PatchNoteFact> = {}): PatchNoteFact => ({
  id: 'n1',
  publishedAt: '2026-06-01T12:00:00.000Z',
  rules: 'e1_e2',
  seasonId: 's1',
  ...overrides,
});

/**
 * Zéphyr perd un match de ligue et brille huit fois en In House. Calculé à la main avec
 * la spec : 92 avec tout (99, 78, 99), 60 sans les In House (56, 57, 57, sous le plancher).
 */
const zephyrShines = [
  anEdition('ligue', {}, [[weak('zephyr')]]),
  anEdition('soiree', { type: 'inhouse', date: '2026-02-01' }, eight(strong('zephyr'))),
];

const ratingOf = (all: Facts, playerId: string, seasonId = 's1') =>
  project(all, V1_RATING_RULES).seasonRatings.find(
    (r) => r.playerId === playerId && r.seasonId === seasonId,
  )?.rating.rating;

describe('compareRules', () => {
  it('donne la note et le palier de chaque joueur avec les deux formules, sur les mêmes matchs', () => {
    const all = facts(...zephyrShines);

    const shifts = compareRules(all, 's1', V1_RATING_RULES, E1_E2_RATING_RULES);

    expect(shifts).toEqual([
      {
        playerId: 'zephyr',
        dominantRole: 'MID',
        ratingBefore: 92,
        ratingAfter: 60,
        tierBefore: 'elite',
        tierAfter: 'bronze',
      },
    ]);
  });

  it('un joueur que la nouvelle formule ne note plus n’a pas de note après, et l’inverse', () => {
    const all = facts(anEdition('soiree', { type: 'inhouse' }, [[strong('sirocco')]]));

    expect(compareRules(all, 's1', V1_RATING_RULES, E1_E2_RATING_RULES)).toEqual([
      expect.objectContaining({ playerId: 'sirocco', ratingAfter: null, tierAfter: null }),
    ]);
    expect(compareRules(all, 's1', E1_E2_RATING_RULES, V1_RATING_RULES)).toEqual([
      expect.objectContaining({ playerId: 'sirocco', ratingBefore: null, tierBefore: null }),
    ]);
  });

  it('ne lit que la saison demandée, et garde les joueurs dont la note ne bouge pas', () => {
    const all = facts(
      anEdition('e1', {}, [[strong('zephyr')]]),
      anEdition('e2', { seasonId: 's2' }, [[strong('sirocco')]]),
      anEdition('e3', { seasonId: null }, [[strong('brise')]]),
    );

    const shifts = compareRules(all, 's1', V1_RATING_RULES, V1_RATING_RULES);

    expect(shifts.map((s) => s.playerId)).toEqual(['zephyr']);
    expect(shifts[0]?.ratingAfter).toBe(shifts[0]?.ratingBefore);
  });
});

describe('projectPatchNoteShifts', () => {
  it('sans note de patch, aucun avant/après', () => {
    expect(projectPatchNoteShifts(facts(...zephyrShines), V1_RATING_RULES)).toEqual([]);
  });

  it('compare la formule d’avant et celle de la note de patch, dans la saison alors active', () => {
    const all = { ...facts(...zephyrShines), patchNotes: [aPatchNote()] };

    expect(projectPatchNoteShifts(all, V1_RATING_RULES)).toEqual([
      expect.objectContaining({
        patchNoteId: 'n1',
        playerId: 'zephyr',
        ratingBefore: 92,
        ratingAfter: 60,
      }),
    ]);
  });

  it('« avant » est la formule de la note de patch précédente', () => {
    const back = aPatchNote({ id: 'n2', publishedAt: '2026-07-01T12:00:00.000Z', rules: 'v1' });
    const all = { ...facts(...zephyrShines), patchNotes: [back, aPatchNote()] };

    expect(
      projectPatchNoteShifts(all, V1_RATING_RULES).map((s) => [
        s.patchNoteId,
        s.ratingBefore,
        s.ratingAfter,
      ]),
    ).toEqual([
      ['n1', 92, 60],
      ['n2', 60, 92],
    ]);
  });

  it('ne compte ni un match publié après elle, ni ne perd ceux sans publication', () => {
    const all: Facts = {
      ...facts(...zephyrShines, anEdition('tard', {}, [[strong('sirocco')]])),
      publications: [
        {
          id: 'p1',
          editionId: 'tard',
          publishedAt: '2026-06-02T12:00:00.000Z',
          matchIds: ['tard-m1'],
        },
      ],
      patchNotes: [aPatchNote()],
    };

    expect(projectPatchNoteShifts(all, V1_RATING_RULES).map((s) => s.playerId)).toEqual(['zephyr']);
  });

  it('entre deux saisons, une note de patch n’a pas d’avant/après', () => {
    const all = { ...facts(...zephyrShines), patchNotes: [aPatchNote({ seasonId: null })] };

    expect(projectPatchNoteShifts(all, V1_RATING_RULES)).toEqual([]);
  });
});

describe('project, avec une note de patch', () => {
  it('sans note de patch, rend exactement les projections de la formule d’origine', () => {
    const all = facts(...zephyrShines);

    expect(ratingOf(all, 'zephyr')).toBe(92);
    expect(project(all, V1_RATING_RULES).patchNoteShifts).toEqual([]);
  });

  it('recalcule la saison ouverte en entier, et laisse la saison clôturée intacte', () => {
    const closed = [
      anEdition('vieille', { seasonId: 's0', date: '2025-01-01' }, [[weak('zephyr')]]),
      anEdition(
        'vieille-soiree',
        { seasonId: 's0', type: 'inhouse', date: '2025-02-01' },
        eight(strong('zephyr')),
      ),
    ];
    const all: Facts = {
      ...facts(...closed, ...zephyrShines),
      seasons: [{ id: 's0', closedAt: '2025-12-31T12:00:00.000Z' }, { id: 's1' }],
      patchNotes: [aPatchNote()],
    };

    expect(ratingOf(all, 'zephyr', 's0')).toBe(92);
    expect(ratingOf(all, 'zephyr', 's1')).toBe(60);
    expect(project(all, V1_RATING_RULES).patchNoteShifts).toHaveLength(1);
  });

  it('la frise et les récaps de la saison ouverte suivent la nouvelle formule', () => {
    const all: Facts = {
      ...facts(...zephyrShines),
      publications: [
        {
          id: 'p1',
          editionId: 'soiree',
          publishedAt: '2026-02-01T12:00:00.000Z',
          matchIds: ['soiree-m1'],
        },
      ],
    };

    const before = project(all, V1_RATING_RULES);
    const after = project({ ...all, patchNotes: [aPatchNote()] }, V1_RATING_RULES);

    expect(before.timeline).toHaveLength(1);
    expect(after.timeline).toEqual([]);
    expect(before.recaps[0]?.risers).toHaveLength(1);
    expect(after.recaps[0]?.risers).toEqual([]);
  });
});
