import { describe, expect, it } from 'vitest';
import { otherTeam, project, scheduledMatchResults, V1_RATING_RULES } from '#domain/index.ts';
import type { Facts, MatchFact, ScheduledMatchFact, SeriesFact, TeamFact } from '#domain/index.ts';
import { anEdition, facts } from '#support/domain/facts.ts';
import { aTeam } from '#support/domain/team-texts.ts';

const TEAMS: readonly TeamFact[] = [
  aTeam({ id: 't-ark', tag: 'ARK', name: 'Arrakeen' }),
  aTeam({ id: 't-sal', tag: 'SAL', name: 'Salusa' }),
  aTeam({ id: 't-cal', tag: 'CAL', name: 'Caladan Crew' }),
];

/** Le calendrier saisi avant le premier match : ARK reçoit SAL le 4, puis se déplace le 18. */
const FIRST_LEG: ScheduledMatchFact = {
  id: 'aller',
  editionId: 'ligue',
  matchday: 1,
  teamIds: ['t-ark', 't-sal'],
  startsAt: '2026-12-04T20:00:00.000Z',
  enteredAt: '2026-12-01T10:00:00.000Z',
};
const RETURN_LEG: ScheduledMatchFact = {
  ...FIRST_LEG,
  id: 'retour',
  matchday: 4,
  teamIds: ['t-sal', 't-ark'],
  startsAt: '2026-12-18T20:00:00.000Z',
};

interface Played {
  readonly teams: readonly [string, string];
  /** Instant de sa publication ; absent, le match n'en a pas. */
  readonly publishedAt?: string;
  readonly isFinal?: boolean;
  readonly editionId?: string;
  /** La publication qui l'a rendu public ; absente, il a la sienne. */
  readonly publication?: string;
  readonly series?: SeriesFact;
}

const NIGHT_1 = '2026-12-04T22:00:00.000Z';
const NIGHT_2 = '2026-12-18T22:00:00.000Z';

/** Des matchs publiés, numérotés à partir de 1 (`m1`, `m2`…), et ces matchs à venir. */
function leagueFacts(played: readonly Played[], scheduled: readonly ScheduledMatchFact[]): Facts {
  const id = (i: number) => `m${String(i + 1)}`;
  return {
    ...facts(anEdition('ligue', {}, []), anEdition('tournoi', { type: 'tournament' }, [])),
    teams: TEAMS,
    scheduledMatches: scheduled,
    matches: played.map(({ teams, isFinal, series, editionId = 'ligue' }, i): MatchFact => ({
      id: id(i),
      editionId,
      matchNumber: i + 1,
      winnerTeam: teams[0],
      durationSeconds: 1800,
      ...(isFinal && { isFinal }),
      ...(series && { series }),
    })),
    performances: played.flatMap(({ teams }, i) =>
      (['A', 'B'] as const).map((side, s) => ({
        matchId: id(i),
        line: 0,
        side,
        playerId: `p-${side}`,
        team: teams[s] ?? '',
        role: 'TOP' as const,
        champion: 'Ornn',
        result: side === 'A' ? ('win' as const) : ('loss' as const),
        kills: 0,
        deaths: 0,
        assists: 0,
        gold: 0,
      })),
    ),
    publications: [
      ...Map.groupBy(
        played.map((match, i) => ({ ...match, i })),
        ({ publication, i }) => publication ?? `pub${String(i)}`,
      ),
    ].flatMap(([publicationId, matches]) => {
      const { publishedAt, editionId = 'ligue' } = matches[0] ?? {};
      const matchIds = matches.map(({ i }) => id(i));
      return publishedAt === undefined
        ? []
        : [{ id: publicationId, editionId, publishedAt, matchIds }];
    }),
  };
}

/** Quel match à venir chaque match publié a joué : « m1 → aller ». */
const results = (played: readonly Played[], scheduled: readonly ScheduledMatchFact[]) =>
  scheduledMatchResults(leagueFacts(played, scheduled)).map(
    ({ matchId, scheduledMatchId }) => `${matchId} → ${scheduledMatchId}`,
  );

describe('les matchs à venir joués', () => {
  it('sans match publié, aucun n’est joué', () => {
    expect(results([], [FIRST_LEG])).toEqual([]);
  });

  it('un match publié entre les deux mêmes équipes joue le match à venir', () => {
    expect(results([{ teams: ['ARK', 'SAL'], publishedAt: NIGHT_1 }], [FIRST_LEG])).toEqual([
      'm1 → aller',
    ]);
  });

  it.each([
    ['camps inversés', ['SAL', 'ARK']],
    ['équipe écrite par son nom', ['arrakeen ', 'SAL']],
  ] as const)('%s : c’est la même affiche', (_case, teams) => {
    expect(results([{ teams, publishedAt: NIGHT_1 }], [FIRST_LEG])).toEqual(['m1 → aller']);
  });

  it('une autre affiche, une autre édition ou une équipe inconnue ne le jouent pas', () => {
    expect(
      results(
        [
          { teams: ['ARK', 'CAL'], publishedAt: NIGHT_1 },
          { teams: ['ARK', 'SAL'], publishedAt: NIGHT_1, editionId: 'tournoi' },
          { teams: ['ARK', 'Mystère'], publishedAt: NIGHT_1 },
        ],
        [FIRST_LEG],
      ),
    ).toEqual([]);
  });

  it('un match n’en joue qu’un : le premier par la date, quel que soit l’ordre de saisie', () => {
    expect(
      results([{ teams: ['ARK', 'SAL'], publishedAt: NIGHT_1 }], [RETURN_LEG, FIRST_LEG]),
    ).toEqual(['m1 → aller']);
  });

  it('l’aller puis le retour jouent chacun le leur', () => {
    const played = [
      { teams: ['ARK', 'SAL'], publishedAt: NIGHT_1 },
      { teams: ['SAL', 'ARK'], publishedAt: NIGHT_2 },
    ] as const;

    expect(results(played, [FIRST_LEG, RETURN_LEG])).toEqual(['m1 → aller', 'm2 → retour']);
  });

  it('deux matchs publiés ensemble suivent l’ordre de leurs numéros', () => {
    const played = [
      { teams: ['SAL', 'ARK'], publishedAt: NIGHT_2 },
      { teams: ['ARK', 'SAL'], publishedAt: NIGHT_2 },
    ] as const;

    expect(results(played, [FIRST_LEG, RETURN_LEG])).toEqual(['m1 → aller', 'm2 → retour']);
  });

  it('un retour programmé après la publication de l’aller reste à jouer', () => {
    const enteredLater = { ...RETURN_LEG, enteredAt: '2026-12-06T10:00:00.000Z' };

    expect(results([{ teams: ['ARK', 'SAL'], publishedAt: NIGHT_1 }], [enteredLater])).toEqual([]);
  });

  it('un match sans publication n’en joue aucun', () => {
    expect(results([{ teams: ['ARK', 'SAL'] }], [FIRST_LEG])).toEqual([]);
  });

  it('un match à venir saisi en retard, à une date déjà passée, donne sa journée au match publié', () => {
    const enteredLater = { ...FIRST_LEG, enteredAt: '2026-12-06T10:00:00.000Z' };

    expect(results([{ teams: ['ARK', 'SAL'], publishedAt: NIGHT_1 }], [enteredLater])).toEqual([
      'm1 → aller',
    ]);
  });

  it('un aller jamais annoncé joue le retour déjà saisi, jusqu’à ce qu’on saisisse l’aller', () => {
    const played = [{ teams: ['ARK', 'SAL'], publishedAt: NIGHT_1 }] as const;
    const enteredLater = { ...FIRST_LEG, enteredAt: '2026-12-06T10:00:00.000Z' };

    expect(results(played, [RETURN_LEG])).toEqual(['m1 → retour']);
    expect(results(played, [RETURN_LEG, enteredLater])).toEqual(['m1 → aller']);
  });

  it('un match repris de la v1, publié au jour de l’édition, ne joue pas une annonce plus tardive', () => {
    const editionDay = '2026-11-01T12:00:00.000Z';

    expect(results([{ teams: ['ARK', 'SAL'], publishedAt: editionDay }], [FIRST_LEG])).toEqual([]);
  });

  it('un match joué en avance sur sa date le joue quand même', () => {
    expect(
      results([{ teams: ['ARK', 'SAL'], publishedAt: '2026-12-03T22:00:00.000Z' }], [FIRST_LEG]),
    ).toEqual(['m1 → aller']);
  });

  it('une finale en trois manches n’en joue qu’un', () => {
    const game = { teams: ['ARK', 'SAL'], publishedAt: NIGHT_1, isFinal: true } as const;

    expect(results([game, game, game], [FIRST_LEG, RETURN_LEG])).toEqual([
      'm1 → aller',
      'm2 → aller',
      'm3 → aller',
    ]);
  });

  it('les manches d’une série saisie n’en jouent qu’un, même publiées en deux fois', () => {
    const series: SeriesFact = { id: 'serie', round: null, matchday: null, bestOf: 3 };
    const game = { teams: ['ARK', 'SAL'], series } as const;
    const played = [
      { ...game, publishedAt: NIGHT_1 },
      { ...game, publishedAt: NIGHT_2 },
    ];

    expect(results(played, [FIRST_LEG, RETURN_LEG])).toEqual(['m1 → aller', 'm2 → aller']);
  });

  it('une série dont la journée est saisie joue le match à venir de cette journée', () => {
    const series: SeriesFact = { id: 'serie', round: null, matchday: 4, bestOf: 3 };
    const played = [{ teams: ['ARK', 'SAL'], publishedAt: NIGHT_2, series }] as const;

    expect(results(played, [FIRST_LEG, RETURN_LEG])).toEqual(['m1 → retour']);
    expect(results(played, [FIRST_LEG])).toEqual([]);
  });

  it('sans série saisie, les manches publiées ensemble n’en jouent qu’un, jusqu’à la victoire', () => {
    const game = { teams: ['ARK', 'SAL'], publishedAt: NIGHT_2, publication: 'pub' } as const;

    expect(results([game, game, game, game], [FIRST_LEG, RETURN_LEG])).toEqual([
      'm1 → aller',
      'm2 → aller',
      'm3 → retour',
      'm4 → retour',
    ]);
  });

  it.each([
    ['annulé', { kind: 'cancelled' }],
    ['perdu par forfait', { kind: 'forfeit', teamId: 't-sal' }],
  ] as const)('un match à venir %s n’est joué par aucun match publié', (_case, ruling) => {
    expect(
      results([{ teams: ['ARK', 'SAL'], publishedAt: NIGHT_1 }], [{ ...FIRST_LEG, ruling }]),
    ).toEqual([]);
  });

  it('l’aller annulé, le match publié joue le retour ; en revenant en arrière, de nouveau l’aller', () => {
    const played = [{ teams: ['SAL', 'ARK'], publishedAt: NIGHT_2 }] as const;
    const cancelled = { ...FIRST_LEG, ruling: { kind: 'cancelled' } } as const;

    expect(results(played, [cancelled, RETURN_LEG])).toEqual(['m1 → retour']);
    expect(results(played, [FIRST_LEG, RETURN_LEG])).toEqual(['m1 → aller']);
  });

  it.each([
    ['annulé', { kind: 'cancelled' }],
    ['perdu par forfait', { kind: 'forfeit', teamId: 't-sal' }],
  ] as const)(
    'un match %s ne change ni note, ni statistique, ni badge, ni classement de soirée',
    (_case, ruling) => {
      const played = [{ teams: ['ARK', 'CAL'], publishedAt: NIGHT_1 }] as const;

      const ruled = project(leagueFacts(played, [{ ...FIRST_LEG, ruling }]), V1_RATING_RULES);

      expect(ruled.seasonRatings.length).toBeGreaterThan(0);
      expect(ruled).toEqual(project(leagueFacts(played, []), V1_RATING_RULES));
    },
  );

  it('le recalcul les écrit avec les autres projections, sans toucher aux notes', () => {
    const played = [{ teams: ['ARK', 'SAL'], publishedAt: NIGHT_1 }] as const;

    const without = project(leagueFacts(played, []), V1_RATING_RULES);
    const { scheduledMatchResults: written, ...others } = project(
      leagueFacts(played, [FIRST_LEG]),
      V1_RATING_RULES,
    );

    expect(written).toEqual([{ matchId: 'm1', scheduledMatchId: 'aller' }]);
    expect({ ...others, scheduledMatchResults: [] }).toEqual(without);
  });
});

describe('l’adversaire d’une équipe', () => {
  const [ark, sal] = [{ id: 't-ark' }, { id: 't-sal' }];

  it('est l’autre équipe, quel que soit son côté', () => {
    expect(otherTeam([ark, sal], 't-sal')).toBe(ark);
    expect(otherTeam([ark, sal], 't-ark')).toBe(sal);
  });
});
