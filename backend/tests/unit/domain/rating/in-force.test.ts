import { describe, expect, it } from 'vitest';
import type { EditionFact, PatchNoteFact, SeasonFact } from '#domain/facts.ts';
import { rulesInForce } from '#domain/rating/in-force.ts';
import { V1_RATING_RULES } from '#domain/rating/rules.ts';

/** Une soirée In House : elle compte avec `v1`, pas avec `e1_e2`. C'est ce qui les distingue ici. */
const anInhouse = (seasonId: string | null): EditionFact => ({
  id: 'e',
  type: 'inhouse',
  date: '2026-01-01',
  seasonId,
  prestige: 'normal',
});

const aPatchNote = (overrides: Partial<PatchNoteFact> = {}): PatchNoteFact => ({
  id: 'n1',
  publishedAt: '2026-06-01T12:00:00.000Z',
  rules: 'e1_e2',
  seasonId: 's1',
  ...overrides,
});

/** L'édition compte-t-elle dans la note, avec la formule d'origine `v1` et ces notes de patch ? */
const counts = (
  seasonId: string | null,
  patchNotes: readonly PatchNoteFact[],
  seasons: readonly SeasonFact[] = [{ id: 's1' }],
): boolean =>
  rulesInForce({ seasons, patchNotes }, V1_RATING_RULES).countsTowardRating(anInhouse(seasonId));

describe('rulesInForce', () => {
  it('sans note de patch, la formule d’origine vaut partout', () => {
    expect(counts('s1', [])).toBe(true);
    expect(counts(null, [])).toBe(true);
  });

  it('une note de patch change la formule de la saison ouverte et des éditions hors saison', () => {
    expect(counts('s1', [aPatchNote()])).toBe(false);
    expect(counts(null, [aPatchNote()])).toBe(false);
  });

  it('le multiplicateur suit aussi la formule en vigueur', () => {
    const premium: EditionFact = { ...anInhouse('s1'), type: 'league_div1', prestige: 'premium' };
    const seasons = [{ id: 's1' }];

    const before = rulesInForce({ seasons, patchNotes: [] }, V1_RATING_RULES);
    const after = rulesInForce({ seasons, patchNotes: [aPatchNote()] }, V1_RATING_RULES);

    expect(before.weightOf(premium)).toBe(1.3);
    expect(after.weightOf(premium)).toBe(1.6);
  });

  it('la dernière note de patch l’emporte, quel que soit l’ordre où on les range', () => {
    const back = aPatchNote({ id: 'n2', publishedAt: '2026-07-01T12:00:00.000Z', rules: 'v1' });

    expect(counts('s1', [back, aPatchNote()])).toBe(true);
  });

  it('une saison clôturée avant la note de patch garde sa formule', () => {
    const closed = [{ id: 's1', closedAt: '2026-05-31T12:00:00.000Z' }, { id: 's2' }];

    expect(counts('s1', [aPatchNote({ seasonId: 's2' })], closed)).toBe(true);
    expect(counts('s2', [aPatchNote({ seasonId: 's2' })], closed)).toBe(false);
  });

  it('une saison clôturée après la note de patch garde la formule de cette note', () => {
    const closed = [{ id: 's1', closedAt: '2026-06-30T12:00:00.000Z' }];
    const back = aPatchNote({
      id: 'n2',
      publishedAt: '2026-07-01T12:00:00.000Z',
      rules: 'v1',
      seasonId: null,
    });

    expect(counts('s1', [aPatchNote(), back], closed)).toBe(false);
  });

  it('le même jour, l’heure départage la clôture et la note de patch', () => {
    const closed = [{ id: 's1', closedAt: '2026-06-01T11:59:59.000Z' }];

    expect(counts('s1', [aPatchNote({ seasonId: null })], closed)).toBe(true);
  });

  it('une saison clôturée sans heure connue, comme celles de la v1, garde la formule d’origine', () => {
    expect(counts('s1', [aPatchNote()], [{ id: 's1', closedAt: null }])).toBe(true);
  });
});
