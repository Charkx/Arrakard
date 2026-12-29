import { describe, expect, it } from 'vitest';
import { correctSeriesRequest } from '#contracts/correct-series.ts';

const ID = '00000000-0000-4000-8000-000000000002';
const SERIES = {
  organizationId: ID,
  editionId: ID,
  version: 1,
  seriesId: ID,
  round: 'winnerSemifinal',
  matchday: null,
};

describe('correctSeriesRequest', () => {
  it('demande la série, son tour et sa journée ; le format est facultatif', () => {
    expect(correctSeriesRequest.parse(SERIES).bestOf).toBeUndefined();
    expect(correctSeriesRequest.parse({ ...SERIES, bestOf: 5 }).bestOf).toBe(5);
  });

  it.each([
    ['un tour oublié', { round: undefined }],
    ['un tour inconnu', { round: 'quarterFinal' }],
    ['une journée nulle', { round: null, matchday: 0 }],
    ['un format inconnu', { bestOf: 7 }],
    ['un score', { wins: [2, 1] }],
  ])('refuse %s', (_case, change) => {
    expect(correctSeriesRequest.safeParse({ ...SERIES, ...change }).success).toBe(false);
  });
});
