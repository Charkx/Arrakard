import type { EditionType, SeriesFact, TeamFact } from '@arrakis/backend/domain';
import { describe, expect, it } from 'vitest';
import type { EditionMatch } from '#src/features/admin/edition-matches.ts';
import {
  recordedSeries,
  seriesAt,
  seriesChoiceOf,
  winsSeries,
  type EditionSeries,
  type SeriesDraft,
} from '#src/features/admin/match-series.ts';
import { anEditionMatch } from '#support/edition-matches.ts';

const aSeries = (overrides: Partial<SeriesFact> = {}): SeriesFact => ({
  id: 's-1',
  round: null,
  matchday: 4,
  bestOf: 3,
  ...overrides,
});
/** Un match de cette série : Noxus contre Ionia. */
const aGame = (matchNumber: number, series: SeriesFact, winnerTeam = 'Ionia'): EditionMatch =>
  anEditionMatch({ matchId: `m-${String(matchNumber)}`, matchNumber, winnerTeam, series });
const context = (
  matches: readonly EditionMatch[],
  { type = 'league_div2', ...others }: Partial<EditionSeries> = {},
): EditionSeries => ({ type, teams: [], matches, own: null, ...others });
const draft = (overrides: Partial<SeriesDraft> = {}): SeriesDraft => ({
  outside: false,
  round: null,
  matchday: 4,
  bestOf: null,
  apart: false,
  ...overrides,
});
const TEAMS = ['Noxus', 'Ionia'] as const;

describe('les séries saisies d’une édition', () => {
  it('donnent leur score et leurs matchs ; un ancien match sans série n’y est pas', () => {
    const matches = [
      anEditionMatch({ matchId: 'm-9', matchNumber: 9 }),
      aGame(1, aSeries(), 'Noxus'),
      aGame(2, aSeries()),
    ];

    expect(recordedSeries(context(matches))).toEqual([
      {
        series: aSeries(),
        teams: ['Noxus', 'Ionia'],
        wins: [1, 1],
        isWon: false,
        matchNumbers: [1, 2],
      },
    ]);
  });
});

describe('la série que rejoint un match', () => {
  it('est celle de la même affiche, à la même journée, quels que soient les côtés', () => {
    const edition = context([aGame(1, aSeries())]);

    expect(seriesAt(edition, draft(), ['ionia ', 'NOXUS'])?.series.id).toBe('s-1');
    expect(seriesChoiceOf(edition, draft(), TEAMS)).toEqual({ kind: 'existing', seriesId: 's-1' });
  });

  it.each([
    ['à une autre journée', draft({ matchday: 5 }), TEAMS],
    ['à un tour', draft({ round: 'winnerFinal', matchday: null }), TEAMS],
    ['entre d’autres équipes', draft(), ['Noxus', 'Zaun'] as const],
  ])('est nouvelle %s', (_case, chosen, teams) => {
    expect(seriesAt(context([aGame(1, aSeries())]), chosen, teams)).toBeNull();
  });

  it('se retrouve même si une équipe permanente est écrite par son nom', () => {
    const noxus: TeamFact = {
      id: 't-1',
      tag: 'NOX',
      name: 'Noxus',
      archived: false,
      formerTags: ['OLD'],
      formerNames: [],
    };
    const edition = context([aGame(1, aSeries())], { teams: [noxus] });

    expect(seriesAt(edition, draft(), ['NOX', 'Ionia'])?.series.id).toBe('s-1');
    expect(seriesAt(edition, draft(), ['OLD', 'Ionia'])?.series.id).toBe('s-1');
  });

  it('reste la même quand elle est déjà gagnée, sauf si l’admin en veut une autre', () => {
    const edition = context([aGame(1, aSeries()), aGame(2, aSeries())]);

    expect(seriesAt(edition, draft(), TEAMS)?.isWon).toBe(true);
    expect(seriesChoiceOf(edition, draft({ apart: true }), TEAMS)).toEqual({
      kind: 'new',
      round: null,
      matchday: 4,
    });
  });

  it('entre deux séries de la même affiche, est celle qui n’est pas gagnée', () => {
    const second = aSeries({ id: 's-2' });
    const won = [aGame(1, aSeries()), aGame(2, aSeries())];

    expect(seriesAt(context([...won, aGame(3, second)]), draft(), TEAMS)?.series.id).toBe('s-2');
  });

  it('une édition n’a qu’une grande finale : une autre affiche la rejoint, et le serveur tranche', () => {
    const edition = context([aGame(1, aSeries({ round: 'grandFinal', matchday: null }))]);
    const final = draft({ round: 'grandFinal', matchday: null, apart: true });

    expect(seriesChoiceOf(edition, final, ['Noxus', 'Zaun'])).toEqual({
      kind: 'existing',
      seriesId: 's-1',
    });
  });

  it('un nom corrigé dans la seule manche d’une série ne la quitte pas', () => {
    const edition = context([], { own: aSeries() });

    expect(seriesAt(edition, draft(), ['Noxus', 'Zaun'])?.series.id).toBe('s-1');
  });

  it('envoie le format seulement si l’admin l’a choisi', () => {
    expect(seriesChoiceOf(context([]), draft({ bestOf: 5 }), TEAMS)).toEqual({
      kind: 'new',
      round: null,
      matchday: 4,
      bestOf: 5,
    });
  });

  it('un match corrigé peut quitter la sienne ; un ancien match n’en dit rien', () => {
    const outside = draft({ outside: true });

    expect(seriesChoiceOf(context([], { own: aSeries() }), outside, TEAMS)).toEqual({
      kind: 'none',
    });
    expect(seriesChoiceOf(context([]), outside, TEAMS)).toBeUndefined();
  });
});

describe('une manche qui gagne sa série', () => {
  it.each<[string, EditionType, SeriesDraft, readonly EditionMatch[], string, boolean]>([
    ['la première d’une BO3', 'league_div2', draft(), [], 'Noxus', false],
    ['la deuxième gagnée d’une BO3', 'league_div2', draft(), [aGame(1, aSeries())], 'Ionia', true],
    ['un partout en BO3', 'league_div2', draft(), [aGame(1, aSeries())], 'Noxus', false],
    ['une poule de LAN, en BO1', 'lan', draft({ matchday: null }), [], 'Noxus', true],
  ])('%s', (_case, type, chosen, matches, winner, expected) => {
    expect(winsSeries(context(matches, { type }), chosen, TEAMS, winner)).toBe(expected);
  });
});
