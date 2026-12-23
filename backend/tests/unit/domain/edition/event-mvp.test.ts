import { describe, expect, it } from 'vitest';
import { publicationToDesignate, type PublicationFact } from '#domain/index.ts';

/** La journée `day` d'une ligue, publiée ce jour-là, avec le match `m<day>`. */
const matchday = (day: number, designatesEventMvp = false): PublicationFact => ({
  id: `journee-${String(day)}`,
  editionId: 'ligue',
  publishedAt: `2026-12-0${String(day)}T20:00:00.000Z`,
  matchIds: [`m${String(day)}`],
  designatesEventMvp,
});

describe('la publication qui désigne un MVP choisi après coup (ADR 0050, ADR 0051)', () => {
  it('est la dernière de l’édition si aucune n’en a désigné', () => {
    const publications = [matchday(3), matchday(1), matchday(2)];

    expect(publicationToDesignate(publications, ['m1', 'm2', 'm3'])).toBe('journee-3');
  });

  it('reste la dernière à en avoir désigné un', () => {
    const publications = [matchday(1, true), matchday(2, true), matchday(3)];

    expect(publicationToDesignate(publications, ['m1', 'm2', 'm3'])).toBe('journee-2');
  });

  it('n’est jamais une publication vidée de ses matchs', () => {
    expect(publicationToDesignate([matchday(1), matchday(2)], ['m1'])).toBe('journee-1');
    expect(publicationToDesignate([matchday(1), matchday(2, true)], ['m1'])).toBe('journee-1');
  });

  it('ne revient pas à une désignation plus ancienne quand la dernière est vidée', () => {
    const publications = [matchday(1, true), matchday(2), matchday(3, true)];

    expect(publicationToDesignate(publications, ['m1', 'm2'])).toBe('journee-2');
  });

  it('n’existe pas pour une édition sans publication', () => {
    expect(publicationToDesignate([], ['m1'])).toBeNull();
  });
});
