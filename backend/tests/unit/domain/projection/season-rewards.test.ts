import { describe, expect, it } from 'vitest';
import type { EditionFact, Facts, PublicationFact } from '#domain/facts.ts';
import { project } from '#domain/projection/project.ts';
import type { SeasonReward } from '#domain/projection/season-rewards.ts';
import { E1_E2_RATING_RULES, V1_RATING_RULES, type RatingRules } from '#domain/rating/rules.ts';
import { anEdition, facts, type Part, type PerfSpec } from '#support/domain/facts.ts';

const strong = (playerId: string): PerfSpec => ({ playerId, kills: 12, deaths: 1, assists: 9 });
const fair = (playerId: string): PerfSpec => ({ playerId, kills: 5, deaths: 3, assists: 5 });
const weak = (playerId: string): PerfSpec => ({
  playerId,
  result: 'loss',
  kills: 0,
  deaths: 9,
  assists: 1,
});
const onB = (perf: PerfSpec): PerfSpec => ({ ...perf, side: 'B', team: 'BLB' });
const times = (count: number, perfs: PerfSpec[]) => Array.from({ length: count }, () => perfs);

/** Une publication par édition, dans l'ordre donné. */
const publishedInOrder = (base: Facts): Facts => ({
  ...base,
  publications: base.editions.map(({ id }, i): PublicationFact => ({
    id: `p${String(i + 1)}`,
    editionId: id,
    publishedAt: `2026-03-0${String(i + 1)}T20:00:00.000Z`,
    matchIds: base.matches.filter((m) => m.editionId === id).map((m) => m.id),
  })),
});

const rewardsOf = (base: Facts, rules: RatingRules = V1_RATING_RULES) =>
  project(base, rules).seasonRewards;

const reward = <K extends SeasonReward['kind']>(
  rewards: readonly SeasonReward[],
  kind: K,
  seasonId = 's1',
) =>
  rewards.find(
    (r): r is Extract<SeasonReward, { kind: K }> => r.kind === kind && r.seasonId === seasonId,
  );

describe('les récompenses de saison', () => {
  it('manquent toutes dans une saison sans match', () => {
    expect(rewardsOf(facts())).toEqual([]);
  });

  it('manquent toutes sous le minimum de parties, sans titre de MVP', () => {
    const rewards = rewardsOf(
      publishedInOrder(facts(anEdition('e1', {}, times(4, [strong('zephyr'), weak('sirocco')])))),
    );

    expect(rewards).toEqual([]);
  });

  it('ignorent une édition hors saison', () => {
    const rewards = rewardsOf(
      facts(
        anEdition(
          'e1',
          { seasonId: null, eventMvpPlayerId: 'zephyr' },
          times(6, [strong('zephyr')]),
        ),
      ),
    );

    expect(rewards).toEqual([]);
  });

  it('ignorent les matchs qui ne comptent pas dans la note, sauf pour les titres de MVP', () => {
    const rewards = rewardsOf(
      facts(
        anEdition(
          'e1',
          { type: 'inhouse', eventMvpPlayerId: 'zephyr' },
          times(6, [strong('zephyr'), strong('sirocco')]),
        ),
      ),
      E1_E2_RATING_RULES,
    );

    expect(rewards).toEqual([
      { seasonId: 's1', kind: 'mostEventMvps', playerId: 'zephyr', titles: 1 },
    ]);
  });

  it('ne dépendent pas de l’ordre des faits', () => {
    const base = publishedInOrder(
      facts(
        anEdition('e1', { eventMvpPlayerId: 'zephyr' }, [
          ...times(5, [fair('zephyr'), fair('sirocco'), onB(fair('mistral')), onB(fair('autan'))]),
        ]),
        anEdition(
          'e3',
          { date: '2027-01-01', seasonId: 's2' },
          times(5, [weak('zephyr'), onB(fair('autan'))]),
        ),
        anEdition('e2', { date: '2026-02-01', eventMvpPlayerId: 'autan' }, [
          ...times(5, [strong('zephyr'), strong('sirocco')]),
        ]),
      ),
    );
    const reversed: Facts = {
      seasons: base.seasons.toReversed(),
      editions: base.editions.toReversed(),
      matches: base.matches.toReversed(),
      performances: base.performances.toReversed(),
      players: base.players.toReversed(),
      publications: base.publications.toReversed(),
      patchNotes: base.patchNotes.toReversed(),
      teams: base.teams.toReversed(),
      scheduledMatches: base.scheduledMatches.toReversed(),
    };

    expect(rewardsOf(reversed)).toEqual(rewardsOf(base));
  });
});

describe('le champion de la saison', () => {
  it('est le premier du classement', () => {
    const rewards = rewardsOf(
      facts(anEdition('e1', {}, times(5, [fair('sirocco'), strong('zephyr')]))),
    );

    expect(reward(rewards, 'seasonChampion')?.playerId).toBe('zephyr');
  });

  it('a joué cinq parties au moins', () => {
    const rewards = rewardsOf(
      facts(
        anEdition('e1', {}, [...times(4, [fair('sirocco'), strong('zephyr')]), [fair('sirocco')]]),
      ),
    );

    expect(reward(rewards, 'seasonChampion')?.playerId).toBe('sirocco');
  });

  it('est unique même entre deux joueurs au même pseudo', () => {
    const base = facts(anEdition('e1', {}, times(5, [fair('j2'), onB(fair('j1'))])));
    const homonyms = { ...base, players: base.players.map((p) => ({ ...p, nickname: 'Zéphyr' })) };

    expect(reward(rewardsOf(homonyms), 'seasonChampion')?.playerId).toBe('j1');
  });
});

describe('la meilleure progression', () => {
  const twoEditions = (first: PerfSpec[], second: PerfSpec[]) =>
    facts(
      anEdition('e1', {}, times(5, first)),
      anEdition('e2', { date: '2026-02-01' }, times(10, second)),
    );

  it('va de la note après la première étape de la frise à la note finale', () => {
    const rewards = rewardsOf(
      publishedInOrder(
        twoEditions([fair('zephyr'), strong('sirocco')], [strong('zephyr'), strong('sirocco')]),
      ),
    );

    expect(reward(rewards, 'mostImproved')).toEqual({
      seasonId: 's1',
      kind: 'mostImproved',
      playerId: 'zephyr',
      ratingBefore: 68,
      ratingAfter: 99,
    });
  });

  it('revient au mieux classé à gain égal', () => {
    const { seasonRewards } = project(
      publishedInOrder(twoEditions([fair('b'), onB(fair('a'))], [strong('b'), onB(strong('a'))])),
      V1_RATING_RULES,
    );

    expect(reward(seasonRewards, 'mostImproved')?.playerId).toBe('a');
  });

  it('part de la première étape de la saison, pas d’une saison passée', () => {
    const { seasonRewards } = project(
      publishedInOrder(
        facts(
          anEdition('past', { date: '2025-01-01' }, times(5, [weak('zephyr')])),
          anEdition('e1', { seasonId: 's2' }, times(5, [fair('zephyr')])),
          anEdition('e2', { seasonId: 's2', date: '2026-02-01' }, times(10, [strong('zephyr')])),
        ),
      ),
      V1_RATING_RULES,
    );

    expect(reward(seasonRewards, 'mostImproved', 's2')).toMatchObject({
      ratingBefore: 68,
      ratingAfter: 99,
    });
  });

  it('manque si la note finit au même point', () => {
    const rewards = rewardsOf(publishedInOrder(twoEditions([weak('zephyr')], [weak('zephyr')])));

    expect(reward(rewards, 'mostImproved')).toBeUndefined();
  });

  it('manque si personne ne monte', () => {
    const rewards = rewardsOf(publishedInOrder(twoEditions([strong('zephyr')], [weak('zephyr')])));

    expect(reward(rewards, 'mostImproved')).toBeUndefined();
  });

  it('manque pour un joueur sans étape de frise', () => {
    const rewards = rewardsOf(twoEditions([fair('zephyr')], [strong('zephyr')]));

    expect(reward(rewards, 'mostImproved')).toBeUndefined();
  });
});

describe('la révélation', () => {
  const past = (overrides: Partial<EditionFact>, ...perfs: PerfSpec[]): Part =>
    anEdition('past', { date: '2025-01-01', ...overrides }, [perfs]);
  const current = anEdition(
    'now',
    { seasonId: 's2' },
    times(5, [strong('zephyr'), fair('sirocco'), weak('mistral')]),
  );

  it('est le mieux classé des joueurs sans saison passée', () => {
    const rewards = rewardsOf(facts(past({}, strong('zephyr')), current));

    expect(reward(rewards, 'seasonChampion', 's2')?.playerId).toBe('zephyr');
    expect(reward(rewards, 'breakthrough', 's2')?.playerId).toBe('sirocco');
  });

  it('manque dans la première saison, où personne n’a de saison passée', () => {
    const rewards = rewardsOf(facts(current));

    expect(reward(rewards, 'seasonChampion', 's2')?.playerId).toBe('zephyr');
    expect(reward(rewards, 'breakthrough', 's2')).toBeUndefined();
  });

  it('manque si tous les classés ont une saison passée', () => {
    const rewards = rewardsOf(
      facts(past({}, strong('zephyr'), fair('sirocco'), weak('mistral')), current),
    );

    expect(reward(rewards, 'breakthrough', 's2')).toBeUndefined();
  });

  it('compte comme saison passée un match qui ne compte pas dans la note', () => {
    const rewards = rewardsOf(
      facts(past({ type: 'inhouse' }, strong('zephyr')), current),
      E1_E2_RATING_RULES,
    );

    expect(reward(rewards, 'breakthrough', 's2')?.playerId).toBe('sirocco');
  });

  it('ne compte pas comme saison passée une saison plus récente', () => {
    const later = anEdition('later', { date: '2027-01-01', seasonId: 's3' }, [[strong('zephyr')]]);
    const rewards = rewardsOf(facts(past({}, weak('mistral')), current, later));

    expect(reward(rewards, 'breakthrough', 's2')?.playerId).toBe('zephyr');
  });

  it('ne compte pas comme saison passée un match hors saison', () => {
    const offSeason = anEdition('off', { date: '2025-02-01', seasonId: null }, [
      [strong('zephyr')],
    ]);
    const rewards = rewardsOf(facts(past({}, weak('mistral')), offSeason, current));

    expect(reward(rewards, 'breakthrough', 's2')?.playerId).toBe('zephyr');
  });
});

describe('le roi des MVP', () => {
  it('a le plus de titres de MVP de soirée, sans minimum de parties', () => {
    const rewards = rewardsOf(
      facts(
        anEdition('e1', { eventMvpPlayerId: 'sirocco' }, [[weak('sirocco')]]),
        anEdition('e2', { eventMvpPlayerId: 'sirocco' }, [[weak('sirocco')]]),
        anEdition('e3', { eventMvpPlayerId: 'zephyr' }, times(5, [strong('zephyr')])),
      ),
    );

    expect(reward(rewards, 'mostEventMvps')).toEqual({
      seasonId: 's1',
      kind: 'mostEventMvps',
      playerId: 'sirocco',
      titles: 2,
    });
  });

  it('se départage aux MVP de match de toute la saison', () => {
    const base = facts(
      anEdition('e1', { eventMvpPlayerId: 'autan' }, [[fair('autan')]]),
      anEdition('e2', { eventMvpPlayerId: 'zephyr' }, [[fair('zephyr')]]),
      anEdition('e3', {}, [[fair('zephyr')]]),
    );
    const rewards = rewardsOf({
      ...base,
      matches: base.matches.map((m) =>
        m.editionId === 'e3' ? { ...m, mvpPlayerId: 'zephyr' } : m,
      ),
    });

    expect(reward(rewards, 'mostEventMvps')?.playerId).toBe('zephyr');
  });

  it('est unique même entre deux joueurs au même pseudo', () => {
    const base = facts(
      anEdition('e1', { eventMvpPlayerId: 'j2' }, [[fair('j2')]]),
      anEdition('e2', { date: '2026-02-01', eventMvpPlayerId: 'j1' }, [[fair('j1')]]),
    );
    const homonyms = { ...base, players: base.players.map((p) => ({ ...p, nickname: 'Zéphyr' })) };

    expect(reward(rewardsOf(homonyms), 'mostEventMvps')?.playerId).toBe('j1');
  });
});

describe('le meilleur duo', () => {
  const lost = (perf: PerfSpec): PerfSpec => ({ ...perf, result: 'loss' });

  it('a le meilleur winrate ensemble, le mieux classé d’abord', () => {
    const rewards = rewardsOf(
      facts(
        anEdition('e1', {}, [
          ...times(5, [
            fair('sirocco'),
            strong('zephyr'),
            onB(weak('mistral')),
            onB(weak('autan')),
          ]),
          [lost(fair('sirocco')), lost(strong('zephyr')), onB(fair('mistral')), onB(fair('autan'))],
        ]),
      ),
    );

    expect(reward(rewards, 'bestDuo')).toEqual({
      seasonId: 's1',
      kind: 'bestDuo',
      playerIds: ['zephyr', 'sirocco'],
      games: 6,
      wins: 5,
    });
  });

  it('ne compte pas deux adversaires', () => {
    const rewards = rewardsOf(
      facts(anEdition('e1', {}, times(5, [strong('zephyr'), onB(strong('sirocco'))]))),
    );

    expect(reward(rewards, 'bestDuo')).toBeUndefined();
  });

  it('demande cinq matchs ensemble, même entre deux joueurs classés', () => {
    const rewards = rewardsOf(
      facts(
        anEdition('e1', {}, [
          ...times(4, [strong('zephyr'), strong('sirocco')]),
          [strong('zephyr'), onB(weak('sirocco'))],
        ]),
      ),
    );

    expect(reward(rewards, 'bestDuo')).toBeUndefined();
  });

  it('additionne les matchs joués ensemble dans deux équipes', () => {
    const inTeam = (team: string) => [
      { ...strong('zephyr'), team },
      { ...strong('sirocco'), team },
    ];
    const rewards = rewardsOf(
      facts(anEdition('e1', {}, [...times(3, inTeam('ARK')), ...times(2, inTeam('BLB'))])),
    );

    expect(reward(rewards, 'bestDuo')?.games).toBe(5);
  });

  it('ignore les matchs ensemble qui ne comptent pas dans la note', () => {
    const rewards = rewardsOf(
      facts(
        anEdition('e1', { type: 'inhouse' }, times(5, [strong('zephyr'), strong('sirocco')])),
        anEdition('e2', {}, times(5, [strong('zephyr'), onB(strong('sirocco'))])),
      ),
      E1_E2_RATING_RULES,
    );

    expect(reward(rewards, 'seasonChampion')).toBeDefined();
    expect(reward(rewards, 'bestDuo')).toBeUndefined();
  });

  it('ignore les matchs ensemble d’une autre saison', () => {
    const rewards = rewardsOf(
      facts(
        anEdition('past', { date: '2025-01-01' }, times(5, [strong('zephyr'), strong('sirocco')])),
        anEdition('now', { seasonId: 's2' }, times(5, [strong('zephyr'), onB(strong('sirocco'))])),
      ),
    );

    expect(reward(rewards, 'seasonChampion', 's2')).toBeDefined();
    expect(reward(rewards, 'bestDuo', 's2')).toBeUndefined();
  });

  it('compare les winrates sans les arrondir', () => {
    // 200 sur 201 s'arrondit à 100 % : arrondi, il passerait devant avec un match de plus.
    const rewards = rewardsOf(
      facts(
        anEdition('e1', {}, [
          ...times(200, [strong('a'), strong('b'), onB(strong('c')), onB(strong('d'))]),
          [onB(lost(strong('c'))), onB(lost(strong('d')))],
        ]),
      ),
    );

    expect(reward(rewards, 'bestDuo')).toMatchObject({ games: 200, wins: 200 });
  });

  it('se départage au nombre de matchs ensemble', () => {
    const rewards = rewardsOf(
      facts(
        anEdition('e1', {}, [
          ...times(5, [strong('a'), strong('b'), onB(fair('c')), onB(fair('d'))]),
          [onB(fair('c')), onB(fair('d'))],
        ]),
      ),
    );

    expect(reward(rewards, 'bestDuo')?.playerIds.toSorted()).toEqual(['c', 'd']);
  });

  it('se départage ensuite à la somme des notes, pas au joueur le mieux classé', () => {
    const good = (playerId: string): PerfSpec => ({ playerId, kills: 9, deaths: 2, assists: 7 });
    const poor = (playerId: string): PerfSpec => ({ playerId, kills: 0, deaths: 9, assists: 1 });
    const rewards = rewardsOf(
      facts(
        anEdition('e1', {}, times(5, [strong('a'), poor('z'), onB(good('m')), onB(good('n'))])),
      ),
    );

    expect(reward(rewards, 'seasonChampion')?.playerId).toBe('a');
    expect(reward(rewards, 'bestDuo')?.playerIds).toEqual(['m', 'n']);
  });

  it('se départage ensuite au rang de son joueur le mieux classé', () => {
    const rewards = rewardsOf(
      facts(anEdition('e1', {}, times(5, [fair('b'), fair('c'), onB(fair('a')), onB(fair('d'))]))),
    );

    expect(reward(rewards, 'bestDuo')?.playerIds).toEqual(['a', 'd']);
  });

  it('se départage enfin au rang du partenaire', () => {
    const rewards = rewardsOf(
      facts(
        anEdition('e1', {}, [
          ...times(5, [fair('a'), fair('c')]),
          ...times(5, [fair('a'), fair('b')]),
        ]),
      ),
    );

    expect(reward(rewards, 'bestDuo')?.playerIds).toEqual(['a', 'b']);
  });
});
