import { describe, expect, it } from 'vitest';
import type { BadgeKind } from '#domain/badge/badge.ts';
import type { EditionFact, MatchFact } from '#domain/facts.ts';
import { project } from '#domain/projection/project.ts';
import { V1_RATING_RULES } from '#domain/rating/rules.ts';
import { anEdition, facts, type Part, type PerfSpec } from '#support/domain/facts.ts';
import { aTeam } from '#support/domain/team-texts.ts';

const win = (playerId: string, perf: Partial<PerfSpec> = {}): PerfSpec => ({ playerId, ...perf });
const loss = (playerId: string, perf: Partial<PerfSpec> = {}): PerfSpec => ({
  playerId,
  side: 'B',
  team: 'BLB',
  result: 'loss',
  ...perf,
});

/** Une In House : la seule famille, avec le tournoi, qui donne les badges de soirée. */
const inhouse = (id: string, matches: PerfSpec[][], overrides: Partial<EditionFact> = {}): Part =>
  anEdition(id, { type: 'inhouse', ...overrides }, matches);

const tournament = (id: string, matches: PerfSpec[][]): Part =>
  anEdition(id, { type: 'tournament' }, matches);

/** Un événement externe et ses participants, sans match. */
const external = (id: string, date: string, overrides: Partial<EditionFact> = {}): Part =>
  anEdition(id, { type: 'external_lan', date, participantIds: ['zephyr'], ...overrides }, []);

/** La même édition, dont le n-ième match (à partir de 1) porte ces faits. */
const withMatch = (part: Part, number: number, change: Partial<MatchFact>): Part => ({
  ...part,
  matches: part.matches.map((m) => (m.matchNumber === number ? { ...m, ...change } : m)),
});

/** La même édition, dont ces matchs sont les manches de la finale. */
const withFinals = (part: Part, ...numbers: number[]): Part =>
  numbers.reduce((edition, number) => withMatch(edition, number, { isFinal: true }), part);

/** Qui a gagné ce badge, dans quelle édition, combien de fois. */
const winners = (kind: BadgeKind, ...parts: Part[]) =>
  project(facts(...parts), V1_RATING_RULES)
    .badges.filter((b) => b.kind === kind)
    .map((b) => [b.playerId, b.editionId, b.count]);

const day = (n: number) => `2026-01-${String(n).padStart(2, '0')}`;

describe('les badges de participation', () => {
  it('« Présent » : une fois par édition, quel que soit le nombre de matchs', () => {
    const league = anEdition('e1', {}, [[win('zephyr'), loss('sirocco')], [win('zephyr')]]);

    expect(winners('attendee', league)).toEqual([
      ['sirocco', 'e1', 1],
      ['zephyr', 'e1', 1],
    ]);
  });

  it('« Présent » et « En LAN » : un événement externe compte ses participants, sans match', () => {
    const lan = external('e1', day(1));

    expect(winners('attendee', lan)).toEqual([['zephyr', 'e1', 1]]);
    expect(winners('lan', lan)).toEqual([['zephyr', 'e1', 1]]);
  });

  it('« En LAN » : une LAN avec des matchs et tout événement externe, jamais une In House', () => {
    const parts = [
      anEdition('e1', { type: 'lan' }, [[win('zephyr')]]),
      external('e2', day(2), { type: 'external_event' }),
      inhouse('e3', [[win('zephyr')]], { date: day(3) }),
    ];

    expect(winners('lan', ...parts).map(([, editionId]) => editionId)).toEqual(['e1', 'e2']);
  });

  it('« Champion » : les participants d’un événement dont l’admin déclare la victoire', () => {
    const parts = [
      external('e1', day(1), { arrakisWon: true, participantIds: ['zephyr', 'sirocco'] }),
      external('e2', day(2), { arrakisWon: false }),
      external('e3', day(3)),
    ];

    expect(winners('champion', ...parts)).toEqual([
      ['sirocco', 'e1', 1],
      ['zephyr', 'e1', 1],
    ]);
  });

  it('« Champion » : les joueurs de l’équipe qui gagne la finale d’un tournoi, pas ceux d’en face', () => {
    const cup = withFinals(tournament('e1', [[win('zephyr'), loss('sirocco')]]), 1);

    expect(winners('champion', cup)).toEqual([['zephyr', 'e1', 1]]);
  });

  it('« Champion » : une finale en trois manches se gagne à la dernière, et ne compte qu’une fois', () => {
    const arkWins = [win('zephyr'), loss('sirocco')];
    const blbWins = [loss('zephyr', { side: 'A', team: 'ARK' }), win('sirocco', { team: 'BLB' })];
    const games = tournament('e1', [arkWins, blbWins, arkWins]);
    const cup = withFinals(withMatch(games, 2, { winnerTeam: 'BLB' }), 1, 2, 3);

    expect(winners('champion', cup)).toEqual([['zephyr', 'e1', 1]]);
  });

  it('« Champion » : un remplaçant qui n’a joué qu’avant la finale l’a aussi', () => {
    const cup = withFinals(
      tournament('e1', [
        [win('mistral', { team: ' ark ' }), loss('ostro', { team: 'NOX' })],
        [win('zephyr'), loss('sirocco')],
      ]),
      2,
    );

    expect(winners('champion', cup).map(([playerId]) => playerId)).toEqual(['mistral', 'zephyr']);
  });

  it('« Champion » : avoir joué un match pour l’équipe gagnante suffit, même en finale contre elle', () => {
    const cup = withFinals(
      tournament('e1', [
        [win('mistral'), loss('ostro', { team: 'NOX' })],
        [win('zephyr'), loss('mistral')],
      ]),
      2,
    );

    expect(winners('champion', cup).map(([playerId]) => playerId)).toEqual(['mistral', 'zephyr']);
  });

  it('« Champion » : la finale d’une LAN d’Arrakis le donne aussi', () => {
    const lan = anEdition('e1', { type: 'lan' }, [[win('zephyr'), loss('sirocco')]]);

    expect(winners('champion', withFinals(lan, 1))).toEqual([['zephyr', 'e1', 1]]);
  });

  it.each(['league_div1', 'league_div2', 'inhouse'] as const)(
    '« Champion » ne se gagne jamais dans une édition %s, même avec une finale ou une victoire déclarée',
    (type) => {
      const edition = anEdition('e1', { type, arrakisWon: true }, [[win('zephyr')]]);

      expect(winners('champion', withFinals(edition, 1))).toEqual([]);
    },
  );

  it('« Champion » : une équipe permanente écrite par son tag puis par son nom reste la même', () => {
    const cup = withFinals(
      tournament('e1', [[win('mistral', { team: 'Arrakeen' })], [win('zephyr'), loss('sirocco')]]),
      2,
    );
    const teams = [aTeam({ id: 't1', tag: 'ARK', name: 'Arrakeen' })];

    const { badges } = project({ ...facts(cup), teams }, V1_RATING_RULES);

    const champions = badges.filter(({ kind }) => kind === 'champion');
    expect(champions.map(({ playerId }) => playerId)).toEqual(['mistral', 'zephyr']);
  });

  it('« Champion » : un tournoi sans finale publiée ne le donne à personne', () => {
    expect(winners('champion', tournament('e1', [[win('zephyr')], [win('zephyr')]]))).toEqual([]);
  });

  it('« Vétéran » : une seule fois, à la dixième édition', () => {
    const editions = Array.from({ length: 12 }, (_, i) =>
      external(`e${String(i + 1)}`, day(i + 1), { type: 'external_event' }),
    );

    expect(winners('veteran', ...editions)).toEqual([['zephyr', 'e10', 1]]);
    expect(winners('veteran', ...editions.slice(0, 9))).toEqual([]);
  });

  it('« Globe-trotter » : une seule fois, à la troisième LAN', () => {
    const lans = [1, 2, 3, 4].map((n) => external(`e${String(n)}`, day(n)));

    expect(winners('globetrotter', ...lans)).toEqual([['zephyr', 'e3', 1]]);
    expect(winners('globetrotter', ...lans.slice(0, 2))).toEqual([]);
  });
});

describe('les badges d’un match', () => {
  it('« Finaliste » : une fois par finale, même en trois manches, dans les deux équipes', () => {
    const teams = [win('zephyr'), loss('sirocco')];
    let league = anEdition('e1', {}, [[win('mistral')], teams, teams, teams]);
    for (const number of [2, 3, 4]) league = withMatch(league, number, { isFinal: true });

    expect(winners('finalist', league)).toEqual([
      ['sirocco', 'e1', 1],
      ['zephyr', 'e1', 1],
    ]);
  });

  it('« Homme du Match » : une fois par match dont on est le MVP, dans toute édition', () => {
    let league = anEdition('e1', {}, [[win('zephyr')], [win('zephyr')], [win('zephyr')]]);
    for (const number of [1, 3]) league = withMatch(league, number, { mvpPlayerId: 'zephyr' });

    expect(winners('matchMvp', league)).toEqual([['zephyr', 'e1', 2]]);
  });

  it('« Spécialiste » : une seule fois, à la cinquième partie sur un même champion', () => {
    const vi = win('zephyr', { champion: 'Vi' });
    const parts = [
      anEdition('e1', { date: day(1) }, [[vi], [vi], [win('zephyr')], [vi]]),
      anEdition('e2', { date: day(2), seasonId: null }, [[vi], [vi]]),
      anEdition(
        'e3',
        { date: day(3) },
        Array.from({ length: 5 }, () => [win('zephyr')]),
      ),
    ];

    expect(winners('specialist', ...parts)).toEqual([['zephyr', 'e2', 1]]);
  });

  it('« Caméléon » : une seule fois, au troisième rôle joué', () => {
    const parts = (['MID', 'TOP', 'TOP', 'SUP', 'ADC'] as const).map((role, i) =>
      anEdition(`e${String(i + 1)}`, { date: day(i + 1) }, [[win('zephyr', { role })]]),
    );

    expect(winners('chameleon', ...parts)).toEqual([['zephyr', 'e4', 1]]);
  });
});

describe('les badges d’une soirée', () => {
  it('ne se gagnent que dans une In House ou un tournoi', () => {
    const matches = [[win('zephyr', { kills: 5 }), loss('sirocco')]];
    const kinds = (type: EditionFact['type']) =>
      project(facts(anEdition('e1', { type }, matches)), V1_RATING_RULES).badges.map((b) => b.kind);

    expect(kinds('inhouse')).toContain('executioner');
    expect(kinds('tournament')).toContain('executioner');
    expect(new Set(kinds('league_div1'))).toEqual(new Set(['attendee']));
    expect(new Set(kinds('lan'))).toEqual(new Set(['lan', 'attendee']));
  });

  it('« Bourreau » et « Stratège » : le plus de kills et d’assists au total, à égalité tous', () => {
    const edition = inhouse('e1', [
      [win('zephyr', { kills: 4, assists: 1 }), loss('sirocco', { kills: 7 })],
      [win('zephyr', { kills: 3, assists: 1 }), loss('sirocco', { assists: 5 }), win('mistral')],
    ]);

    expect(winners('executioner', edition)).toEqual([
      ['sirocco', 'e1', 1],
      ['zephyr', 'e1', 1],
    ]);
    expect(winners('playmaker', edition)).toEqual([['sirocco', 'e1', 1]]);
  });

  it('sans aucun kill ni assist, personne n’est « Bourreau », « Carnage », « Stratège » ni « Altruiste »', () => {
    const edition = inhouse('e1', [[win('zephyr'), loss('sirocco')]]);

    for (const kind of ['executioner', 'carnage', 'playmaker', 'altruist', 'surgeon'] as const) {
      expect(winners(kind, edition)).toEqual([]);
    }
  });

  it('« Forteresse » : le moins de morts au total', () => {
    const edition = inhouse('e1', [
      [win('zephyr', { deaths: 1 }), loss('sirocco', { deaths: 2 })],
      [win('zephyr', { deaths: 2 }), loss('sirocco')],
    ]);

    expect(winners('fortress', edition)).toEqual([['sirocco', 'e1', 1]]);
  });

  it('« Triple Couronne » : le plus de kills, le plus d’assists et le moins de morts', () => {
    const best = win('zephyr', { kills: 9, assists: 9, deaths: 1 });

    expect(winners('tripleCrown', inhouse('e1', [[best, loss('sirocco', { deaths: 2 })]]))).toEqual(
      [['zephyr', 'e1', 1]],
    );
    expect(winners('tripleCrown', inhouse('e1', [[best, loss('sirocco')]]))).toEqual([]);
  });

  it('« Régularité » : la meilleure moyenne des KDA de chaque match, pas le KDA des totaux', () => {
    // Zéphyr : 10 puis 1, soit 5,5 de moyenne et 2 sur les totaux. Sirocco : 3 et 3.
    const edition = inhouse('e1', [
      [win('zephyr', { kills: 10, deaths: 1 }), loss('sirocco', { kills: 3, deaths: 1 })],
      [win('zephyr', { kills: 9, deaths: 9 }), loss('sirocco', { kills: 3, deaths: 1 })],
    ]);

    expect(winners('steady', edition)).toEqual([['zephyr', 'e1', 1]]);
  });

  it('« Chirurgien », « Carnage » et « Altruiste » : le meilleur match, une fois par soirée', () => {
    const edition = inhouse('e1', [
      [win('zephyr', { kills: 8, deaths: 2 }), loss('sirocco', { assists: 9, deaths: 3 })],
      [win('zephyr', { kills: 8, deaths: 2 }), loss('sirocco', { kills: 7, deaths: 9 })],
      [win('mistral', { kills: 2, assists: 3 })],
    ]);

    expect(winners('carnage', edition)).toEqual([['zephyr', 'e1', 1]]);
    expect(winners('altruist', edition)).toEqual([['sirocco', 'e1', 1]]);
    expect(winners('surgeon', edition)).toEqual([['mistral', 'e1', 1]]);
  });

  it('« Magnat » : le meilleur or par minute d’un match, si la durée est connue', () => {
    const edition = inhouse('e1', [
      [win('zephyr', { gold: 12000 })],
      [win('sirocco', { gold: 11000 })],
      [win('mistral', { gold: 20000 })],
    ]);
    const timed = withMatch(withMatch(edition, 2, { durationSeconds: 1200 }), 3, {
      durationSeconds: 0,
    });

    expect(winners('tycoon', timed)).toEqual([['sirocco', 'e1', 1]]);
  });

  it('« Éclair » : les vainqueurs du match le plus court ; « Marathonien » : tous ceux du plus long', () => {
    const edition = inhouse('e1', [
      [win('zephyr'), loss('sirocco')],
      [win('mistral'), loss('autan')],
      [win('brise')],
    ]);
    const timed = withMatch(withMatch(edition, 1, { durationSeconds: 1200 }), 3, {
      durationSeconds: 0,
    });

    expect(winners('blitz', timed)).toEqual([['zephyr', 'e1', 1]]);
    expect(winners('marathoner', timed)).toEqual([
      ['autan', 'e1', 1],
      ['mistral', 'e1', 1],
    ]);
  });

  it('« Sans Faille » : chaque match sans mort, avec un kill ou un assist au moins', () => {
    const edition = inhouse('e1', [
      [win('zephyr', { kills: 1 }), loss('sirocco')],
      [loss('zephyr', { assists: 1 }), win('sirocco', { kills: 3, deaths: 1 })],
    ]);

    expect(winners('flawless', edition)).toEqual([['zephyr', 'e1', 2]]);
  });

  it('« Invaincu » et « Intraitable » : toutes ses parties, deux au moins', () => {
    const edition = inhouse('e1', [
      [win('zephyr', { deaths: 1 }), loss('sirocco')],
      [win('zephyr'), loss('sirocco'), win('mistral')],
    ]);

    expect(winners('unbeaten', edition)).toEqual([['zephyr', 'e1', 1]]);
    expect(winners('untouchable', edition)).toEqual([['sirocco', 'e1', 1]]);
  });

  it('« Série » : trois victoires de suite, une fois par soirée', () => {
    const results = (id: string, ...own: PerfSpec[]) =>
      inhouse(
        id,
        own.map((p) => [p]),
      );
    const [w, l] = [win('zephyr'), loss('zephyr')];

    expect(winners('streak', results('e1', w, w, w, l, w, w, w))).toEqual([['zephyr', 'e1', 1]]);
    expect(winners('streak', results('e1', w, w, l, w, w))).toEqual([]);
  });

  it('« Forçat » : le plus de parties jouées', () => {
    const edition = inhouse('e1', [[win('zephyr'), loss('sirocco')], [win('zephyr')]]);

    expect(winners('workhorse', edition)).toEqual([['zephyr', 'e1', 1]]);
  });

  it('« MVP soirée » : le MVP de soirée désigné, dans une In House ou un tournoi', () => {
    const mvp = { eventMvpPlayerId: 'sirocco' };
    const matches = [[win('zephyr'), loss('sirocco')]];

    expect(winners('eventMvp', inhouse('e1', matches, mvp))).toEqual([['sirocco', 'e1', 1]]);
    expect(winners('eventMvp', anEdition('e1', mvp, matches))).toEqual([]);
  });
});

describe('les badges du classement de soirée', () => {
  /** Une soirée d'un match où chacun, vainqueur, a ce nombre de kills. */
  const ranked = (id: string, date: string, kills: Readonly<Record<string, number>>) =>
    inhouse(id, [Object.entries(kills).map(([playerId, n]) => win(playerId, { kills: n }))], {
      date,
    });

  it('« Vainqueur IH » : le premier rang, « Podium » : les trois premiers, à égalité tous', () => {
    const edition = ranked('e1', day(1), { zephyr: 9, sirocco: 9, mistral: 5, autan: 5, brise: 1 });

    expect(winners('winner', edition).map(([id]) => id)).toEqual(['sirocco', 'zephyr']);
    expect(winners('podium', edition).map(([id]) => id)).toEqual([
      'autan',
      'mistral',
      'sirocco',
      'zephyr',
    ]);
  });

  it('suivent le barème de l’édition, et les kills ne départagent pas deux joueurs aux mêmes points', () => {
    const scoring = { win: 0, loss: 0, kill: 1, assist: 1, death: 0, mvpEvent: 0, mvpMatch: 0 };
    const edition = inhouse(
      'e1',
      [
        [
          win('zephyr', { kills: 2, assists: 3 }),
          win('sirocco', { kills: 5 }),
          win('mistral', { kills: 4 }),
          win('autan', { kills: 1, assists: 3 }),
          win('brise', { kills: 3 }),
        ],
      ],
      { scoring },
    );

    expect(winners('winner', edition).map(([id]) => id)).toEqual(['sirocco', 'zephyr']);
    expect(winners('podium', edition).map(([id]) => id)).toEqual([
      'autan',
      'mistral',
      'sirocco',
      'zephyr',
    ]);
  });

  it('« Back-to-Back » : à chaque In House gagnée juste après une autre', () => {
    const parts = [
      ranked('e1', day(1), { zephyr: 9, sirocco: 1 }),
      ranked('e2', day(2), { zephyr: 9, sirocco: 1 }),
      ranked('e3', day(3), { zephyr: 9, sirocco: 1 }),
      ranked('e4', day(4), { zephyr: 1, sirocco: 9 }),
      ranked('e5', day(5), { zephyr: 9, sirocco: 1 }),
    ];

    expect(winners('backToBack', ...parts)).toEqual([
      ['zephyr', 'e2', 1],
      ['zephyr', 'e3', 1],
    ]);
  });

  it('« Back-to-Back » ignore les autres éditions et les In House sans match', () => {
    const matches = [[win('zephyr', { kills: 9 }), loss('sirocco')]];
    const parts = [
      inhouse('e1', matches, { date: day(1) }),
      anEdition('e2', { type: 'tournament', date: day(2) }, [[win('sirocco'), loss('zephyr')]]),
      inhouse('e3', [], { date: day(3) }),
      inhouse('e4', matches, { date: day(4) }),
    ];

    expect(winners('backToBack', ...parts)).toEqual([['zephyr', 'e4', 1]]);
  });
});

it('les badges ne dépendent pas de l’ordre des faits', () => {
  const base = facts(
    inhouse('e1', [[win('zephyr', { kills: 3 }), loss('sirocco')], [win('zephyr')]]),
    external('e2', day(2), { participantIds: ['sirocco', 'zephyr'], arrakisWon: true }),
    inhouse('e3', [[win('zephyr', { kills: 3 }), loss('sirocco')]], { date: day(3) }),
  );
  const reversed = {
    ...base,
    editions: base.editions
      .map((e) => ({ ...e, participantIds: (e.participantIds ?? []).toReversed() }))
      .toReversed(),
    matches: base.matches.toReversed(),
    performances: base.performances.toReversed(),
  };

  expect(project(reversed, V1_RATING_RULES).badges).toEqual(project(base, V1_RATING_RULES).badges);
});
