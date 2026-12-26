import { describe, expect, it } from 'vitest';
import {
  isEditionFull,
  registrationsListed,
  registrationsOpen,
  registrationsRemovable,
} from '#domain/edition/registration.ts';
import type { EditionStatusFacts } from '#domain/edition/status.ts';

const TODAY = '2026-12-24';

/** Une In House à venir, d'une saison ouverte : on change un fait à la fois. */
const inhouse = (facts: Partial<EditionStatusFacts> = {}): EditionStatusFacts => ({
  type: 'inhouse',
  date: '2026-12-30',
  closedAt: null,
  hasPublishedResults: false,
  hasPublishedFinal: false,
  seasonClosed: false,
  ...facts,
});

describe('registrationsOpen (ADR 0054)', () => {
  it('est ouverte pour une In House à venir', () => {
    expect(registrationsOpen(inhouse(), TODAY)).toBe(true);
  });

  it.each([
    'league_div1',
    'league_div2',
    'tournament',
    'lan',
    'external_lan',
    'external_event',
  ] as const)('est fermée pour un autre type : %s', (type) => {
    expect(registrationsOpen(inhouse({ type }), TODAY)).toBe(false);
  });

  it('ferme le jour même', () => {
    expect(registrationsOpen(inhouse({ date: TODAY }), TODAY)).toBe(false);
  });

  it('est fermée quand un admin a clôturé l’édition', () => {
    expect(registrationsOpen(inhouse({ closedAt: '2026-12-20T20:00:00Z' }), TODAY)).toBe(false);
  });

  it('est fermée quand la saison est clôturée', () => {
    expect(registrationsOpen(inhouse({ seasonClosed: true }), TODAY)).toBe(false);
  });
});

describe('registrationsListed (ADR 0054)', () => {
  it.each([
    ['à venir', '2026-12-30'],
    ['le jour de la soirée', TODAY],
    ['le lendemain, tant qu’aucun résultat n’est publié', '2026-12-23'],
  ])('montre les inscrits d’une In House %s', (_when, date) => {
    expect(registrationsListed(inhouse({ date }), TODAY)).toBe(true);
  });

  it.each<[string, Partial<EditionStatusFacts>]>([
    ['dès les premiers résultats publiés', { date: TODAY, hasPublishedResults: true }],
    ['quand un admin a clôturé l’édition', { date: TODAY, closedAt: '2026-12-24T22:00:00Z' }],
    ['quand la saison est clôturée', { date: TODAY, seasonClosed: true }],
    ['pour un type sans inscription', { type: 'tournament' }],
  ])('ne les montre plus %s', (_when, facts) => {
    expect(registrationsListed(inhouse(facts), TODAY)).toBe(false);
  });
});

describe('registrationsRemovable (ADR 0054)', () => {
  it.each<[string, Partial<EditionStatusFacts>]>([
    ['à venir', {}],
    ['le jour de la soirée', { date: TODAY }],
    // Un admin a changé son type après coup : ses inscrits restent à retirer.
    ['devenue un tournoi', { type: 'tournament' }],
  ])('un admin retire encore un inscrit d’une édition %s', (_case, facts) => {
    expect(registrationsRemovable(inhouse(facts), TODAY)).toBe(true);
  });

  it.each<[string, Partial<EditionStatusFacts>]>([
    ['dès les premiers résultats publiés', { date: TODAY, hasPublishedResults: true }],
    ['quand un admin a clôturé l’édition', { closedAt: '2026-12-20T20:00:00Z' }],
    ['quand la saison est clôturée', { seasonClosed: true }],
  ])('plus %s, quel que soit le type', (_case, facts) => {
    expect(registrationsRemovable(inhouse(facts), TODAY)).toBe(false);
    expect(registrationsRemovable(inhouse({ ...facts, type: 'tournament' }), TODAY)).toBe(false);
  });
});

describe('isEditionFull', () => {
  it.each([
    [39, 40, false],
    [40, 40, true],
    // Un admin a baissé la capacité après coup.
    [41, 40, true],
    [500, null, false],
  ])('%i inscrits pour une capacité de %s : %s', (registered, capacity, full) => {
    expect(isEditionFull(registered, capacity)).toBe(full);
  });
});
