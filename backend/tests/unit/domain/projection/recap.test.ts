import { describe, expect, it } from 'vitest';
import type { Facts, PublicationFact } from '#domain/facts.ts';
import { previewPublication } from '#domain/projection/preview.ts';
import { projectRecaps, topRiser } from '#domain/projection/recap.ts';
import { V1_RATING_RULES } from '#domain/rating/rules.ts';
import { anEdition, facts, matchesOf, type PerfSpec } from '#support/domain/facts.ts';

// ── Constructeurs ─────────────────────────────────────────────────────────────

const strong = (playerId: string): PerfSpec => ({ playerId, kills: 12, deaths: 1, assists: 9 });
/** Quatre défaites de ce genre donnent la note plancher, 60 : il faut huit victoires pour en sortir. */
const weak = (playerId: string): PerfSpec => ({
  playerId,
  result: 'loss',
  kills: 0,
  deaths: 9,
  assists: 1,
});
const times = (count: number, perfs: PerfSpec[]) => Array.from({ length: count }, () => perfs);

const EIGHT = [1, 2, 3, 4, 5, 6, 7, 8];

function aPublication(
  id: string,
  editionId: string,
  day: number,
  matchNumbers: number[],
): PublicationFact {
  return {
    id,
    editionId,
    publishedAt: `2026-03-${String(day).padStart(2, '0')}T20:00:00.000Z`,
    matchIds: matchNumbers.map((n) => `${editionId}-m${n}`),
  };
}

const published = (base: Facts, ...publications: PublicationFact[]): Facts => ({
  ...base,
  publications,
});

const recapOf = (all: Facts, publicationId: string) => {
  const recap = projectRecaps(all, V1_RATING_RULES).find((r) => r.publicationId === publicationId);
  if (!recap) throw new Error(`Aucun récap pour ${publicationId}.`);
  return recap;
};

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('projectRecaps', () => {
  it('sans publication, aucun récap', () => {
    expect(
      projectRecaps(facts(anEdition('e1', {}, [[strong('zephyr')]])), V1_RATING_RULES),
    ).toEqual([]);
  });

  it('« Qui monte » donne la note avant et après, les mêmes que l’aperçu', () => {
    const before = facts(anEdition('e1', {}, times(4, [weak('zephyr')])), anEdition('e2', {}, []));
    const drafts = { editionId: 'e2', ...matchesOf('e2', times(8, [strong('zephyr')]), 0) };
    const [expected] = previewPublication(before, drafts, V1_RATING_RULES).players;
    const after = facts(
      anEdition('e1', {}, times(4, [weak('zephyr')])),
      anEdition('e2', {}, times(8, [strong('zephyr')])),
    );

    const recap = recapOf(published(after, aPublication('p1', 'e2', 1, EIGHT)), 'p1');

    expect(recap.editionId).toBe('e2');
    expect(recap.risers).toEqual([
      expect.objectContaining({
        playerId: 'zephyr',
        ratingBefore: expected?.ratingBefore,
        ratingAfter: expected?.ratingAfter,
        tier: expected?.tierAfter,
      }),
    ]);
  });

  it('« Avant » ne compte que les publications précédentes : une suivante ne change pas un récap', () => {
    const e1 = anEdition('e1', {}, [
      ...times(4, [weak('zephyr')]),
      ...times(8, [strong('zephyr')]),
    ]);
    const e2 = anEdition('e2', { date: '2026-01-02' }, times(6, [strong('zephyr')]));
    const first = aPublication('p1', 'e1', 1, [1, 2, 3, 4]);
    const second = aPublication('p2', 'e1', 2, [5, 6, 7, 8, 9, 10, 11, 12]);
    const third = aPublication('p3', 'e2', 3, [1, 2, 3, 4, 5, 6]);

    const alone = recapOf(published(facts(e1), first, second), 'p2');
    const followed = recapOf(published(facts(e1, e2), third, second, first), 'p2');

    expect(followed).toEqual(alone);
    expect(followed.risers).toHaveLength(1);
  });

  it('un match sans publication compte comme un état de départ', () => {
    const e1 = anEdition('e1', {}, times(4, [weak('zephyr')]));
    const e2 = anEdition('e2', {}, times(8, [strong('zephyr')]));

    const recap = recapOf(published(facts(e1, e2), aPublication('p1', 'e2', 1, EIGHT)), 'p1');

    expect(recap.risers.map((r) => r.playerId)).toEqual(['zephyr']);
    expect(recap.newcomers).toEqual([]);
  });

  it('range ceux qui montent de la plus grosse hausse à la plus petite, sans ceux qui baissent', () => {
    const e1 = anEdition(
      'e1',
      {},
      times(4, [weak('mistral'), { playerId: 'sirocco' }, strong('zephyr')]),
    );
    const e2 = anEdition(
      'e2',
      {},
      times(8, [strong('mistral'), strong('sirocco'), weak('zephyr')]),
    );

    const { risers } = recapOf(published(facts(e1, e2), aPublication('p1', 'e2', 1, EIGHT)), 'p1');

    expect(risers.map((r) => r.playerId)).toEqual(['sirocco', 'mistral']);
  });

  it('dit qui gagne un palier, et compte les descentes sans les nommer', () => {
    const e1 = anEdition('e1', {}, times(4, [weak('mistral'), strong('zephyr')]));
    const e2 = anEdition('e2', {}, times(8, [strong('mistral'), weak('zephyr')]));

    const recap = recapOf(published(facts(e1, e2), aPublication('p1', 'e2', 1, EIGHT)), 'p1');

    expect(recap.risers).toEqual([expect.objectContaining({ playerId: 'mistral', tierUp: true })]);
    expect(recap.tierChangeCount).toBe(2);
    expect(JSON.stringify(recap)).not.toContain('zephyr');
  });

  it('une hausse sans nouveau palier n’est pas un changement de palier', () => {
    const e1 = anEdition('e1', {}, times(4, [weak('zephyr')]));
    const e2 = anEdition('e2', {}, times(7, [strong('zephyr')]));

    const recap = recapOf(
      published(facts(e1, e2), aPublication('p1', 'e2', 1, EIGHT.slice(0, 7))),
      'p1',
    );

    expect(recap.risers).toEqual([expect.objectContaining({ tier: 'bronze', tierUp: false })]);
    expect(recap.tierChangeCount).toBe(0);
  });

  it('une première note de la saison est un nouveau : ni hausse, ni changement de palier', () => {
    const e1 = anEdition('e1', {}, times(4, [strong('zephyr')]));

    const recap = recapOf(published(facts(e1), aPublication('p1', 'e1', 1, [1, 2, 3, 4])), 'p1');

    expect(recap).toMatchObject({
      risers: [],
      tierChangeCount: 0,
      newcomers: [{ playerId: 'zephyr' }],
    });
  });

  it('nomme les nouveaux avec leur note et leur palier, de la meilleure note à la plus basse', () => {
    const e1 = anEdition('e1', {}, times(4, [weak('sirocco'), strong('zephyr'), weak('mistral')]));
    const drafts = { editionId: 'e1', ...matchesOf('e1', times(4, [strong('zephyr')]), 0) };
    const [zephyr] = previewPublication(
      facts(anEdition('e1', {}, [])),
      drafts,
      V1_RATING_RULES,
    ).players;

    const recap = recapOf(published(facts(e1), aPublication('p1', 'e1', 1, [1, 2, 3, 4])), 'p1');

    // À note égale, par identifiant. 60 est la note plancher.
    expect(recap.newcomers).toEqual([
      { playerId: 'zephyr', rating: zephyr?.ratingAfter, tier: zephyr?.tierAfter },
      { playerId: 'mistral', rating: 60, tier: 'bronze' },
      { playerId: 'sirocco', rating: 60, tier: 'bronze' },
    ]);
  });

  /** Zéphyr reçoit sa première note avec p1, puis baisse avec p2. */
  const newThenDown = () =>
    published(
      facts(anEdition('e1', {}, [...times(4, [strong('zephyr')]), ...times(8, [weak('zephyr')])])),
      aPublication('p1', 'e1', 1, [1, 2, 3, 4]),
      aPublication('p2', 'e1', 2, [5, 6, 7, 8, 9, 10, 11, 12]),
    );

  it('un nouveau ne l’est qu’une fois par saison', () => {
    const all = newThenDown();

    expect(['p1', 'p2'].map((id) => recapOf(all, id).newcomers.length)).toEqual([1, 0]);
  });

  it('un nouveau qui baisse ensuite n’est pas nommé dans le récap de sa baisse', () => {
    expect(JSON.stringify(recapOf(newThenDown(), 'p2'))).not.toContain('zephyr');
  });

  it('une édition hors saison ne change aucune note : le récap reste lisible', () => {
    const e1 = anEdition('e1', { seasonId: null }, [[strong('zephyr')]]);

    const recap = recapOf(published(facts(e1), aPublication('p1', 'e1', 1, [1])), 'p1');

    expect(recap).toEqual({
      publicationId: 'p1',
      editionId: 'e1',
      winnerTeam: null,
      eventMvpPlayerId: null,
      risers: [],
      tierChangeCount: 0,
      newcomers: [],
    });
  });

  it('corriger un match publié change son récap', () => {
    const e1 = anEdition('e1', {}, times(4, [{ playerId: 'zephyr', deaths: 5 }]));
    const e2 = anEdition('e2', {}, times(4, [strong('zephyr')]));
    const corrected = anEdition('e2', {}, times(4, [weak('zephyr')]));
    const publication = aPublication('p1', 'e2', 1, [1, 2, 3, 4]);

    expect(recapOf(published(facts(e1, e2), publication), 'p1').risers).toHaveLength(1);
    expect(recapOf(published(facts(e1, corrected), publication), 'p1').risers).toEqual([]);
  });

  it('corriger un match publié met à jour les nouveaux : leur note, et qui en est un', () => {
    const publication = aPublication('p1', 'e1', 1, [1, 2, 3, 4]);
    const newcomers = (...perfs: PerfSpec[]) =>
      recapOf(published(facts(anEdition('e1', {}, times(4, perfs))), publication), 'p1').newcomers;

    const [entered] = newcomers(strong('zephyr'));

    expect(entered?.rating).toBeGreaterThan(60);
    expect(newcomers(weak('zephyr'))).toEqual([{ playerId: 'zephyr', rating: 60, tier: 'bronze' }]);
    expect(newcomers(weak('mistral')).map((n) => n.playerId)).toEqual(['mistral']);
  });

  describe('le MVP de soirée (ADR 0048)', () => {
    const designating = (publication: PublicationFact): PublicationFact => ({
      ...publication,
      designatesEventMvp: true,
    });
    const first = aPublication('p1', 'e1', 1, [1]);
    const second = aPublication('p2', 'e1', 2, [2]);
    const third = aPublication('p3', 'e1', 3, [3]);
    const league = facts(
      anEdition('e1', { eventMvpPlayerId: 'zephyr' }, times(3, [strong('zephyr')])),
    );
    const mvps = (...publications: PublicationFact[]) =>
      projectRecaps(published(league, ...publications), V1_RATING_RULES).map(
        (r) => r.eventMvpPlayerId,
      );

    it('n’est que dans le récap de la publication qui l’a désigné', () => {
      expect(mvps(first, designating(second), third)).toEqual([null, 'zephyr', null]);
    });

    it('désigné de nouveau, il disparaît du récap précédent', () => {
      expect(mvps(designating(first), second, designating(third))).toEqual([null, null, 'zephyr']);
    });

    it('la publication d’une autre édition ne le retire pas', () => {
      const other = anEdition('e2', { eventMvpPlayerId: 'sirocco' }, [[weak('sirocco')]]);
      const all = published(
        facts(anEdition('e1', { eventMvpPlayerId: 'zephyr' }, times(3, [strong('zephyr')])), other),
        designating(first),
        designating(aPublication('p4', 'e2', 4, [1])),
      );

      expect(recapOf(all, 'p1').eventMvpPlayerId).toBe('zephyr');
      expect(recapOf(all, 'p4').eventMvpPlayerId).toBe('sirocco');
    });
  });

  describe('le vainqueur', () => {
    const edition = anEdition('e1', { type: 'inhouse' }, times(4, [strong('zephyr')]));
    /** Une finale en trois manches, après un match de poule : ARK, puis VNT, puis ARK. */
    const withFinal: Facts = {
      ...facts(edition),
      matches: edition.matches
        .map((m) =>
          m.matchNumber === 1
            ? { ...m, winnerTeam: 'SAL' }
            : { ...m, isFinal: true, winnerTeam: m.matchNumber === 3 ? 'VNT' : 'ARK' },
        )
        .toReversed(),
    };

    it('est l’équipe qui gagne la dernière manche de la finale', () => {
      const all = published(withFinal, aPublication('p1', 'e1', 1, [1, 2, 3, 4]));

      expect(recapOf(all, 'p1').winnerTeam).toBe('ARK');
    });

    it('n’est pas connu tant que la finale n’est pas publiée', () => {
      const all = published(
        withFinal,
        aPublication('p1', 'e1', 1, [1]),
        aPublication('p2', 'e1', 2, [2, 3, 4]),
      );

      expect(recapOf(all, 'p1').winnerTeam).toBeNull();
      expect(recapOf(all, 'p2').winnerTeam).toBe('ARK');
    });

    it('reste vide sans finale', () => {
      const all = published(facts(edition), aPublication('p1', 'e1', 1, [1, 2, 3, 4]));

      expect(recapOf(all, 'p1').winnerTeam).toBeNull();
    });
  });

  it('range les récaps du plus ancien au plus récent', () => {
    const e1 = anEdition('e1', {}, times(3, [strong('zephyr')]));
    const all = published(
      facts(e1),
      aPublication('p3', 'e1', 3, [3]),
      aPublication('p2', 'e1', 1, [2]),
      aPublication('p1', 'e1', 1, [1]),
    );

    expect(projectRecaps(all, V1_RATING_RULES).map((r) => r.publicationId)).toEqual([
      'p1',
      'p2',
      'p3',
    ]);
  });
});

describe('topRiser', () => {
  const aRiser = (playerId: string, ratingBefore: number, ratingAfter: number) => ({
    playerId,
    ratingBefore,
    ratingAfter,
  });

  it('ne rend personne quand personne ne monte', () => {
    expect(topRiser([])).toBeNull();
  });

  it('rend le joueur au plus grand gain, avec ce gain', () => {
    const zephyr = aRiser('zephyr', 72, 86);

    expect(topRiser([aRiser('mistral', 88, 91), zephyr])).toEqual({ riser: zephyr, gain: 14 });
  });

  it('à égalité, départage par identifiant, comme « Qui monte »', () => {
    const risers = [aRiser('zephyr', 60, 65), aRiser('mistral', 80, 85)];

    expect(topRiser(risers)?.riser.playerId).toBe('mistral');
  });

  it('sur plusieurs récaps, garde le meilleur gain, sans additionner ceux d’un joueur', () => {
    const firstRecap = [aRiser('zephyr', 60, 64), aRiser('mistral', 70, 76)];
    const secondRecap = [aRiser('zephyr', 64, 69)];

    expect(topRiser([...firstRecap, ...secondRecap])).toEqual({
      riser: aRiser('mistral', 70, 76),
      gain: 6,
    });
  });
});
