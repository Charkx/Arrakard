import { describe, expect, it } from 'vitest';
import type { EditionFact, Facts, PublicationFact, SeasonFact } from '#domain/facts.ts';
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

/** Toutes les saisons dans cet état. */
const inSeasons = (base: Facts, state: Omit<SeasonFact, 'id'>): Facts => ({
  ...base,
  seasons: base.seasons.map(({ id }) => ({ id, ...state })),
});

/** Close avant la règle « une seule par personne » : chaque récompense va à son premier (ADR 0058). */
const rewardsOf = (base: Facts, rules: RatingRules = V1_RATING_RULES) =>
  project(inSeasons(base, { closedAt: null }), rules).seasonRewards;

/** Ouverte : une seule récompense par personne (ADR 0083). */
const singleRewardsOf = (base: Facts) => project(base, V1_RATING_RULES).seasonRewards;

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
    const seasonRewards = rewardsOf(
      publishedInOrder(twoEditions([fair('b'), onB(fair('a'))], [strong('b'), onB(strong('a'))])),
    );

    expect(reward(seasonRewards, 'mostImproved')?.playerId).toBe('a');
  });

  it('part de la première étape de la saison, pas d’une saison passée', () => {
    const seasonRewards = rewardsOf(
      publishedInOrder(
        facts(
          anEdition('past', { date: '2025-01-01' }, times(5, [weak('zephyr')])),
          anEdition('e1', { seasonId: 's2' }, times(5, [fair('zephyr')])),
          anEdition('e2', { seasonId: 's2', date: '2026-02-01' }, times(10, [strong('zephyr')])),
        ),
      ),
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

describe('le MVP de la saison', () => {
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

describe('une seule récompense par personne', () => {
  /** L'as domine tout ; les autres suivent, du mieux au moins bien classé. */
  const night = (id: string, date: string, mvp: string, perfs: PerfSpec[], count = 5) =>
    anEdition(id, { date, eventMvpPlayerId: mvp }, times(count, perfs));
  const solid = (playerId: string): PerfSpec => ({ playerId, kills: 7, deaths: 3, assists: 6 });
  const winners = (rewards: readonly SeasonReward[], seasonId = 's1') =>
    rewards
      .filter((r) => r.seasonId === seasonId)
      .map((r) => [r.kind, r.kind === 'bestDuo' ? r.playerIds.join(' + ') : r.playerId]);

  it('donne le titre de MVP au suivant quand le champion est aussi le premier MVP', () => {
    const base = facts(
      night('e1', '2026-01-01', 'as', [strong('as'), onB(fair('brise'))]),
      night('e2', '2026-02-01', 'as', [strong('as'), onB(fair('brise'))]),
      night('e3', '2026-03-01', 'brise', [strong('as'), onB(fair('brise'))]),
    );

    expect(reward(singleRewardsOf(base), 'mostEventMvps')).toEqual({
      seasonId: 's1',
      kind: 'mostEventMvps',
      playerId: 'brise',
      titles: 1,
    });
    expect(reward(rewardsOf(base), 'mostEventMvps')?.playerId).toBe('as');
  });

  it('donne la révélation au nouveau suivant quand le mieux classé est déjà champion', () => {
    const base = facts(
      anEdition('past', { date: '2025-01-01' }, [[weak('ancien')]]),
      anEdition('now', { seasonId: 's2' }, times(5, [strong('as'), fair('brise')])),
    );

    expect(reward(singleRewardsOf(base), 'breakthrough', 's2')?.playerId).toBe('brise');
  });

  it('garde MVP plutôt que Révélation, qui passe au nouveau suivant', () => {
    const base = facts(
      anEdition('past', { date: '2025-01-01' }, [[weak('as')]]),
      anEdition(
        'now',
        { seasonId: 's2', eventMvpPlayerId: 'brise' },
        times(5, [strong('as'), onB(fair('brise')), onB(weak('crachin'))]),
      ),
    );

    expect(winners(singleRewardsOf(base), 's2').slice(0, 3)).toEqual([
      ['seasonChampion', 'as'],
      ['breakthrough', 'crachin'],
      ['mostEventMvps', 'brise'],
    ]);
  });

  it('garde MVP plutôt que Progression, qui passe au gain suivant', () => {
    const base = publishedInOrder(
      facts(
        night('e1', '2026-01-01', 'brise', [
          strong('as'),
          onB(fair('brise')),
          onB(solid('crachin')),
        ]),
        anEdition(
          'e2',
          { date: '2026-02-01' },
          times(10, [strong('as'), onB(strong('brise')), onB(strong('crachin'))]),
        ),
      ),
    );

    expect(reward(rewardsOf(base), 'mostImproved')?.playerId).toBe('brise');
    expect(winners(singleRewardsOf(base)).slice(0, 3)).toEqual([
      ['seasonChampion', 'as'],
      ['mostImproved', 'crachin'],
      ['mostEventMvps', 'brise'],
    ]);
  });

  it('donne Fidélité à qui a joué le plus de parties, sans révélation', () => {
    const base = facts(
      anEdition('e1', {}, [
        ...times(5, [strong('as'), fair('brise'), weak('crachin')]),
        [strong('as'), weak('crachin')],
      ]),
    );

    expect(reward(singleRewardsOf(base), 'mostGames')).toEqual({
      seasonId: 's1',
      kind: 'mostGames',
      playerId: 'crachin',
    });
  });

  it('ne donne pas Fidélité quand la saison a sa révélation', () => {
    const base = facts(
      anEdition('past', { date: '2025-01-01' }, [[weak('ancien')]]),
      anEdition('now', { seasonId: 's2' }, times(5, [strong('as'), fair('brise'), weak('ancien')])),
    );

    expect(winners(singleRewardsOf(base), 's2')).toEqual([
      ['seasonChampion', 'as'],
      ['breakthrough', 'brise'],
      ['bestDuo', 'as + brise'],
    ]);
  });

  it('laisse le duo à part : ses deux joueurs gardent leur récompense', () => {
    const base = facts(night('e1', '2026-01-01', 'brise', [strong('as'), fair('brise')]));

    expect(winners(singleRewardsOf(base))).toEqual([
      ['seasonChampion', 'as'],
      ['mostEventMvps', 'brise'],
      ['bestDuo', 'as + brise'],
    ]);
  });

  it('laisse manquer les récompenses quand il y a moins de joueurs que de récompenses', () => {
    const base = publishedInOrder(
      facts(
        night('e1', '2026-01-01', 'as', [fair('as')]),
        night('e2', '2026-02-01', 'as', [strong('as')], 10),
      ),
    );

    expect(winners(singleRewardsOf(base))).toEqual([['seasonChampion', 'as']]);
  });

  describe('à égalité, une fois le champion servi', () => {
    // « a », « b » et « c » jouent pareil : le classement les range par pseudo.
    const equals = (perf: (id: string) => PerfSpec) => [perf('b'), onB(perf('c')), onB(perf('a'))];

    it('le titre de MVP va au premier par le pseudo', () => {
      const base = facts(
        night('e1', '2026-01-01', 'c', equals(fair)),
        night('e2', '2026-02-01', 'b', equals(fair)),
        night('e3', '2026-03-01', 'a', equals(fair)),
      );

      expect(reward(singleRewardsOf(base), 'seasonChampion')?.playerId).toBe('a');
      expect(reward(singleRewardsOf(base), 'mostEventMvps')?.playerId).toBe('b');
    });

    it('la révélation va au mieux classé', () => {
      const base = facts(
        anEdition('past', { date: '2025-01-01' }, [[weak('ancien')]]),
        anEdition('now', { seasonId: 's2' }, times(5, equals(fair))),
      );

      expect(reward(singleRewardsOf(base), 'seasonChampion', 's2')?.playerId).toBe('a');
      expect(reward(singleRewardsOf(base), 'breakthrough', 's2')?.playerId).toBe('b');
    });

    it('la progression va au mieux classé', () => {
      const base = publishedInOrder(
        facts(
          anEdition('e1', {}, times(5, equals(fair))),
          anEdition('e2', { date: '2026-02-01' }, times(10, equals(strong))),
        ),
      );

      expect(reward(singleRewardsOf(base), 'mostImproved')?.playerId).toBe('b');
      expect(reward(singleRewardsOf(base), 'mostGames')?.playerId).toBe('c');
    });

    it('Fidélité va au mieux classé', () => {
      const base = facts(anEdition('e1', {}, times(5, equals(fair))));

      expect(reward(singleRewardsOf(base), 'mostGames')?.playerId).toBe('b');
    });
  });
});

describe('les récompenses d’une saison close', () => {
  /** L'as est champion, en progression, révélation et MVP à la fois. */
  const dominated = publishedInOrder(
    facts(
      anEdition('past', { date: '2025-01-01' }, [[weak('ancien')]]),
      anEdition('e1', { seasonId: 's2', eventMvpPlayerId: 'as' }, [
        ...times(5, [fair('as'), fair('brise'), onB(weak('crachin'))]),
      ]),
      anEdition(
        'e2',
        { seasonId: 's2', date: '2026-02-01', eventMvpPlayerId: 'as' },
        times(10, [strong('as'), fair('brise'), onB(weak('crachin'))]),
      ),
      anEdition('e3', { seasonId: 's2', date: '2026-03-01', eventMvpPlayerId: 'crachin' }, [
        [strong('as'), fair('brise'), onB(weak('crachin'))],
      ]),
    ),
  );
  const rewardsIn = (state: Omit<SeasonFact, 'id'>) =>
    project(inSeasons(dominated, state), V1_RATING_RULES)
      .seasonRewards.filter((r) => r.seasonId === 's2')
      .map((r) => [r.kind, r.kind === 'bestDuo' ? r.playerIds : r.playerId]);

  it.each([
    ['à une heure inconnue', null],
    ['par une fonction d’avant la règle', '2026-12-31T20:00:00.000Z'],
  ])('sans règle gardée, %s, laissent un joueur tout cumuler', (_case, closedAt) => {
    expect(rewardsIn({ closedAt })).toEqual([
      ['seasonChampion', 'as'],
      ['mostImproved', 'as'],
      ['breakthrough', 'as'],
      ['mostEventMvps', 'as'],
      ['bestDuo', ['as', 'brise']],
    ]);
  });

  it('sous la nouvelle règle restent celles de son aperçu', () => {
    const closed = rewardsIn({
      closedAt: '2027-01-04T20:00:00.000Z',
      rewardRules: 'onePerPlayer',
    });

    expect(closed).toEqual([
      ['seasonChampion', 'as'],
      ['breakthrough', 'brise'],
      ['mostEventMvps', 'crachin'],
      ['bestDuo', ['as', 'brise']],
    ]);
    expect(closed).toEqual(rewardsIn({}));
  });
});
