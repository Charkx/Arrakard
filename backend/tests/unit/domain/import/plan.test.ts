import { describe, expect, it } from 'vitest';
import { analyzeImport, type ImportContext, type ImportPlayer } from '#domain/import/analyze.ts';
import { planImport, transfersToDecide, type ImportDecisions } from '#domain/import/plan.ts';
import type { SheetSide, StatsSheet } from '#domain/import/stats-sheet.ts';
import { aTeam } from '#support/domain/team-texts.ts';

const side = (team: string, rawName: string, result: 'win' | 'loss'): SheetSide => ({
  team,
  result,
  rawName,
  champion: 'Ahri',
  kills: 1,
  deaths: 2,
  assists: 3,
  gold: 9000,
});

/** Une feuille d'un match d'une ligne : [équipe A, nom A] contre [équipe B, nom B]. */
const oneLineSheet = (a: [string, string], b: [string, string]): StatsSheet => ({
  warnings: [],
  matches: [
    {
      matchNumber: 1,
      winnerTeam: a[0],
      durationSeconds: 1800,
      lines: [{ role: 'MID', sides: [side(a[0], a[1], 'win'), side(b[0], b[1], 'loss')] }],
    },
  ],
});

const aPlayer = (overrides: Partial<ImportPlayer> & { playerId: string }): ImportPlayer => ({
  aliases: [overrides.playerId],
  teamTag: null,
  archived: false,
  status: 'starter',
  ...overrides,
});

const ARK = aTeam({ id: 't-ark', tag: 'ARK', name: 'Arrakeen', formerTags: ['OLD'] });
const BLB = aTeam({ id: 't-blb', tag: 'BLB', name: 'Bilbo' });

const context: ImportContext = {
  players: [
    aPlayer({ playerId: 'meta', aliases: ['meta'], teamTag: 'ARK' }),
    aPlayer({ playerId: 'zed', aliases: ['zed'], teamTag: 'BLB' }),
  ],
  teams: [ARK, BLB],
  teamsAreRosters: true,
};

const noDecision: ImportDecisions = { names: {}, unknownTeams: {}, transfers: {} };

function plan(sheet: StatsSheet, decisions: ImportDecisions = noDecision, ctx = context) {
  return planImport(sheet, analyzeImport(sheet, ctx), decisions, ctx);
}

describe('planImport', () => {
  it('un match écrit avec l’ancien tag d’une équipe s’enregistre sous l’actuel', () => {
    const result = plan(oneLineSheet(['OLD', 'OLD Meta'], ['BLB', 'BLB Zed']));

    if (!result.ok) throw new Error(result.errors.join());
    expect(result.plan.newTeams).toEqual([]);
    expect(result.plan.matches[0]?.performances.map((p) => p.team)).toEqual(['ARK', 'BLB']);
  });

  it('tout est reconnu : chaque performance référence un joueur existant', () => {
    const result = plan(oneLineSheet(['ARK', 'ARK Meta'], ['BLB', 'BLB Zed']));

    expect(result).toEqual({
      ok: true,
      plan: {
        newPlayers: [],
        newAliases: [],
        newTeams: [],
        series: [],
        transfers: [],
        matches: [
          {
            matchNumber: 1,
            winnerTeam: 'ARK',
            durationSeconds: 1800,
            isFinal: false,
            performances: [
              {
                player: { kind: 'existing', playerId: 'meta' },
                team: 'ARK',
                role: 'MID',
                champion: 'Ahri',
                result: 'win',
                kills: 1,
                deaths: 2,
                assists: 3,
                gold: 9000,
              },
              expect.objectContaining({
                player: { kind: 'existing', playerId: 'zed' },
                result: 'loss',
              }),
            ],
          },
        ],
      },
    });
  });

  describe('pseudos non reconnus', () => {
    const sheet = oneLineSheet(['ARK', 'ARK Newbie'], ['BLB', 'BLB Zed']);

    it('exigent une décision, qui dit pourquoi le pseudo n’est pas reconnu', () => {
      expect(plan(sheet)).toEqual({
        ok: false,
        errors: [
          'Décision manquante pour le joueur « Newbie » : aucun joueur connu ne porte ce pseudo.',
        ],
      });
    });

    it('« nouveau joueur » crée un joueur, rattaché à l’équipe de la feuille', () => {
      const result = plan(sheet, { ...noDecision, names: { newbie: { kind: 'new' } } });

      if (!result.ok) throw new Error(result.errors.join());
      expect(result.plan.newPlayers).toEqual([
        { key: 'newbie', nickname: 'Newbie', teamTag: 'ARK' },
      ]);
      expect(result.plan.matches[0]?.performances[0]?.player).toEqual({
        kind: 'new',
        key: 'newbie',
      });
    });

    it('« joueur existant » rattache les performances et enregistre la nouvelle graphie', () => {
      const result = plan(sheet, {
        ...noDecision,
        names: { newbie: { kind: 'existing', playerId: 'meta' } },
      });

      if (!result.ok) throw new Error(result.errors.join());
      expect(result.plan.matches[0]?.performances[0]?.player).toEqual({
        kind: 'existing',
        playerId: 'meta',
      });
      expect(result.plan.newAliases).toEqual([{ playerId: 'meta', alias: 'newbie' }]);
    });

    it('refusent un joueur existant introuvable', () => {
      const result = plan(sheet, {
        ...noDecision,
        names: { newbie: { kind: 'existing', playerId: 'ghost' } },
      });

      expect(result).toEqual({
        ok: false,
        errors: ['Le joueur « ghost » n’existe pas (pour « Newbie »).'],
      });
    });
  });

  it('un homonyme ambigu exige aussi une décision', () => {
    const ctx = {
      ...context,
      players: [
        aPlayer({ playerId: 'meta-1', aliases: ['meta'], teamTag: 'BLB' }),
        aPlayer({ playerId: 'meta-2', aliases: ['meta'], teamTag: 'BLB' }),
        aPlayer({ playerId: 'zed', aliases: ['zed'], teamTag: 'BLB' }),
      ],
    };
    const sheet = oneLineSheet(['ARK', 'ARK Meta'], ['BLB', 'BLB Zed']);

    expect(plan(sheet, noDecision, ctx)).toEqual({
      ok: false,
      errors: ['Décision manquante pour le joueur « Meta » : plusieurs joueurs portent ce pseudo.'],
    });
    expect(
      plan(
        sheet,
        { ...noDecision, names: { meta: { kind: 'existing', playerId: 'meta-2' } } },
        ctx,
      ),
    ).toMatchObject({
      ok: true,
    });
  });

  describe('équipes inconnues', () => {
    const sheet = oneLineSheet(['ARK', 'ARK Meta'], ['NKR', 'NKR Baited']);
    const names = { baited: { kind: 'new' } } as const;

    it('exigent une décision, qui dit que le tag est inconnu', () => {
      expect(plan(sheet, { ...noDecision, names })).toEqual({
        ok: false,
        errors: [
          'Décision manquante pour l’équipe « NKR » : aucune équipe connue ne porte ce tag.',
        ],
      });
    });

    it('« créer » ajoute l’équipe et y rattache ses nouveaux joueurs', () => {
      const result = plan(sheet, { ...noDecision, names, unknownTeams: { NKR: 'create' } });

      if (!result.ok) throw new Error(result.errors.join());
      expect(result.plan.newTeams).toEqual(['NKR']);
      expect(result.plan.newPlayers).toEqual([
        { key: 'baited', nickname: 'Baited', teamTag: 'NKR' },
      ]);
    });

    it('« ignorer » ne crée pas l’équipe ; ses nouveaux joueurs restent sans équipe', () => {
      const result = plan(sheet, { ...noDecision, names, unknownTeams: { NKR: 'ignore' } });

      if (!result.ok) throw new Error(result.errors.join());
      expect(result.plan.newTeams).toEqual([]);
      expect(result.plan.newPlayers).toEqual([
        { key: 'baited', nickname: 'Baited', teamTag: null },
      ]);
    });

    it('« relier » rattache ses nouveaux joueurs à une équipe connue, sans en créer', () => {
      const result = plan(sheet, {
        ...noDecision,
        names,
        unknownTeams: { NKR: { linkTo: 'BLB' } },
      });

      if (!result.ok) throw new Error(result.errors.join());
      expect(result.plan.newTeams).toEqual([]);
      expect(result.plan.newPlayers).toEqual([
        { key: 'baited', nickname: 'Baited', teamTag: 'BLB' },
      ]);
    });

    const teamsOf = (
      theSheet: StatsSheet,
      unknownTeams: ImportDecisions['unknownTeams'],
      ctx = context,
    ) => {
      const result = plan(theSheet, { ...noDecision, names, unknownTeams }, ctx);
      if (!result.ok) throw new Error(result.errors.join());
      return result.plan.matches.map(({ winnerTeam, performances }) => ({
        winnerTeam,
        teams: performances.map(({ team }) => team),
      }));
    };

    it('« relier » donne aux matchs le tag de l’équipe connue, vainqueur compris', () => {
      const won = oneLineSheet(['NKR', 'NKR Baited'], ['ARK', 'ARK Meta']);

      expect(teamsOf(won, { NKR: { linkTo: 'BLB' } })).toEqual([
        { winnerTeam: 'BLB', teams: ['BLB', 'ARK'] },
      ]);
    });

    it('« relier » vaut quelle que soit la casse, d’une ligne ou d’un match à l’autre', () => {
      const [first] = oneLineSheet(['NKR', 'NKR Baited'], ['ARK', 'ARK Meta']).matches;
      const [second] = oneLineSheet(['nkr', 'nkr Baited'], ['ARK', 'ARK Meta']).matches;
      if (first === undefined || second === undefined) throw new Error('Deux matchs attendus.');
      const typed: StatsSheet = {
        warnings: [],
        matches: [
          { ...first, winnerTeam: 'Nkr' },
          { ...first, matchNumber: 2 },
          { ...second, matchNumber: 3 },
        ],
      };

      expect(teamsOf(typed, { NKR: { linkTo: 'BLB' } })).toEqual(
        [1, 2, 3].map(() => ({ winnerTeam: 'BLB', teams: ['BLB', 'ARK'] })),
      );
    });

    it('ne relie ni une équipe connue, ni celles d’une édition sans rosters', () => {
      const played = [{ winnerTeam: 'ARK', teams: ['ARK', 'NKR'] }];

      expect(teamsOf(sheet, { NKR: 'ignore', ARK: { linkTo: 'XYZ' } })).toEqual(played);
      expect(
        teamsOf(sheet, { NKR: { linkTo: 'BLB' } }, { ...context, teamsAreRosters: false }),
      ).toEqual(played);
    });

    it.each(['create', 'ignore'] as const)(
      '« %s » laisse aux matchs le tag du fichier',
      (choice) => {
        expect(teamsOf(sheet, { NKR: choice })).toEqual([
          { winnerTeam: 'ARK', teams: ['ARK', 'NKR'] },
        ]);
      },
    );

    /** ION contre ARK, puis IONN, le même tag mal écrit, contre ARK. */
    const misspelled: StatsSheet = {
      warnings: [],
      matches: [
        ...oneLineSheet(['ION', 'Baited'], ['ARK', 'Meta']).matches,
        ...oneLineSheet(['IONN', 'Baited'], ['ARK', 'Meta']).matches.map((m) => ({
          ...m,
          matchNumber: 2,
        })),
      ],
    };

    it('« relier » accepte une équipe créée par le même import', () => {
      const unknownTeams = { ION: 'create', IONN: { linkTo: 'ION' } } as const;
      const result = plan(misspelled, { ...noDecision, names, unknownTeams });

      if (!result.ok) throw new Error(result.errors.join());
      expect(result.plan.newTeams).toEqual(['ION']);
      expect(teamsOf(misspelled, unknownTeams)).toEqual(
        [1, 2].map(() => ({ winnerTeam: 'ION', teams: ['ION', 'ARK'] })),
      );
    });

    it.each<[string, ImportDecisions['unknownTeams']]>([
      ['ignorée', { ION: 'ignore', IONN: { linkTo: 'ION' } }],
      ['elle-même reliée', { ION: { linkTo: 'ARK' }, IONN: { linkTo: 'ION' } }],
      ['absente du fichier', { ION: 'ignore', IONN: { linkTo: 'XYZ' }, XYZ: 'create' }],
    ])('« relier » à une équipe %s est refusé', (_, unknownTeams) => {
      const result = plan(misspelled, { ...noDecision, names, unknownTeams });

      expect(result).toMatchObject({
        ok: false,
        errors: [expect.stringMatching(/^L’équipe « (ION|XYZ) » n’existe pas/)],
      });
    });

    it('une équipe écrite dans deux casses n’est créée qu’une fois, et ses matchs portent son tag', () => {
      const [first] = oneLineSheet(['NKR', 'Baited'], ['ark', 'Meta']).matches;
      const [second] = oneLineSheet(['Nkr', 'Nova'], ['ARK', 'Meta']).matches;
      if (first === undefined || second === undefined) throw new Error('Deux matchs attendus.');
      const twoCases = { warnings: [], matches: [first, { ...second, matchNumber: 2 }] };

      const result = plan(twoCases, {
        ...noDecision,
        names: { ...names, nova: { kind: 'new' } },
        unknownTeams: { NKR: 'create' },
      });

      if (!result.ok) throw new Error(result.errors.join());
      expect(result.plan.newTeams).toEqual(['NKR']);
      expect(result.plan.newPlayers.map((p) => p.teamTag)).toEqual(['NKR', 'NKR']);
      expect(
        result.plan.matches.map((m) => [m.winnerTeam, ...m.performances.map((p) => p.team)]),
      ).toEqual([1, 2].map(() => ['NKR', 'NKR', 'ARK']));
    });

    it('« relier » à une équipe inconnue est refusé', () => {
      expect(
        plan(sheet, { ...noDecision, names, unknownTeams: { NKR: { linkTo: 'XYZ' } } }),
      ).toEqual({
        ok: false,
        errors: ['L’équipe « XYZ » n’existe pas (pour « NKR »).'],
      });
    });
  });

  describe('transferts vers une équipe inconnue', () => {
    // Meta est à ARK et joue pour NKR, une équipe inconnue.
    const sheet = oneLineSheet(['NKR', 'NKR Meta'], ['BLB', 'BLB Zed']);
    const decide = (unknownTeams: ImportDecisions['unknownTeams']) =>
      transfersToDecide(analyzeImport(sheet, context), { ...noDecision, unknownTeams }, context);

    it('ne sont pas proposés tant que l’équipe n’est pas décidée, ni si elle est ignorée', () => {
      expect(decide({})).toEqual([]);
      expect(decide({ NKR: 'ignore' })).toEqual([]);
      expect(plan(sheet, { ...noDecision, unknownTeams: { NKR: 'ignore' } })).toMatchObject({
        ok: true,
        plan: { transfers: [] },
      });
    });

    it('vont vers l’équipe créée, ou vers celle à laquelle elle est reliée', () => {
      expect(decide({ NKR: 'create' })).toEqual([
        { playerId: 'meta', fromTeamTag: 'ARK', toTeamTag: 'NKR' },
      ]);
      expect(decide({ NKR: { linkTo: 'BLB' } })).toEqual([
        { playerId: 'meta', fromTeamTag: 'ARK', toTeamTag: 'BLB' },
      ]);
    });

    it('ne sont pas proposés si elle est reliée à une équipe que l’import ne crée pas', () => {
      expect(decide({ NKR: { linkTo: 'XYZ' } })).toEqual([]);
    });

    it('ne sont plus des transferts si l’équipe est reliée à celle du joueur', () => {
      expect(decide({ NKR: { linkTo: 'ARK' } })).toEqual([]);
    });
  });

  describe('équipe principale, une fois les équipes reliées', () => {
    /** Ce joueur joue un match pour chaque équipe citée, contre Zed, d'ARK. */
    const matchesFor = (nickname: string, teams: readonly string[]): StatsSheet => ({
      warnings: [],
      matches: teams.flatMap((team, i) =>
        oneLineSheet([team, nickname], ['ARK', 'Zed']).matches.map((m) => ({
          ...m,
          matchNumber: i + 1,
        })),
      ),
    });
    const ctx = {
      ...context,
      players: [
        aPlayer({ playerId: 'meta', teamTag: 'BLB' }),
        aPlayer({ playerId: 'zed', teamTag: 'ARK' }),
      ],
    };
    // BLB et ION sont à égalité tant qu'IONN n'est pas reliée à ION.
    const teams = ['BLB', 'BLB', 'ION', 'ION', 'IONN'];
    const unknownTeams = { ION: 'create', IONN: { linkTo: 'ION' } } as const;

    it('un nouveau joueur rejoint l’équipe de la plupart de ses matchs, tags reliés compris', () => {
      const result = plan(
        matchesFor('Nova', teams),
        { ...noDecision, names: { nova: { kind: 'new' } }, unknownTeams },
        ctx,
      );

      if (!result.ok) throw new Error(result.errors.join());
      expect(result.plan.newPlayers).toEqual([{ key: 'nova', nickname: 'Nova', teamTag: 'ION' }]);
    });

    it('un transfert est à trancher quand les tags reliés changent l’équipe principale', () => {
      const analysis = analyzeImport(matchesFor('Meta', teams), ctx);

      expect(transfersToDecide(analysis, noDecision, ctx)).toEqual([]);
      expect(transfersToDecide(analysis, { ...noDecision, unknownTeams }, ctx)).toEqual([
        { playerId: 'meta', fromTeamTag: 'BLB', toTeamTag: 'ION' },
      ]);
    });

    it('deux homonymes sont départagés par l’équipe principale, une fois les équipes reliées', () => {
      const known = {
        ...ctx,
        teams: [ARK, BLB, aTeam({ id: 't-ion', tag: 'ION', name: 'Ionia' })],
      };
      const homonyms = {
        ...known,
        players: [
          aPlayer({ playerId: 'nova-blb', aliases: ['nova'], teamTag: 'BLB' }),
          aPlayer({ playerId: 'nova-ion', aliases: ['nova'], teamTag: 'ION' }),
          aPlayer({ playerId: 'zed', teamTag: 'ARK' }),
        ],
      };

      const result = plan(
        matchesFor('Nova', teams),
        { ...noDecision, unknownTeams: { IONN: { linkTo: 'ION' } } },
        homonyms,
      );

      if (!result.ok) throw new Error(result.errors.join());
      expect(result.plan.transfers).toEqual([]);
      expect(result.plan.matches[0]?.performances[0]?.player).toEqual({
        kind: 'existing',
        playerId: 'nova-ion',
      });
    });

    it('un joueur surtout vu dans une équipe ignorée n’en rejoint aucune autre', () => {
      const result = plan(
        matchesFor('Nova', ['ION', 'ION', 'BLB']),
        { ...noDecision, names: { nova: { kind: 'new' } }, unknownTeams: { ION: 'ignore' } },
        ctx,
      );

      if (!result.ok) throw new Error(result.errors.join());
      expect(result.plan.newPlayers.map((p) => p.teamTag)).toEqual([null]);
    });
  });

  describe('transferts', () => {
    const sheet = oneLineSheet(['BLB', 'BLB Meta'], ['ARK', 'ARK Zed']);

    it('exigent une décision, qui nomme le joueur et ses deux équipes', () => {
      expect(plan(sheet)).toEqual({
        ok: false,
        errors: [
          'Décision manquante pour le transfert de « Meta » (ARK → BLB).',
          'Décision manquante pour le transfert de « Zed » (BLB → ARK).',
        ],
      });
    });

    it('seuls les transferts acceptés sont appliqués', () => {
      const result = plan(sheet, { ...noDecision, transfers: { meta: 'apply', zed: 'ignore' } });

      if (!result.ok) throw new Error(result.errors.join());
      expect(result.plan.transfers).toEqual([
        { playerId: 'meta', fromTeamTag: 'ARK', toTeamTag: 'BLB' },
      ]);
    });
  });

  it('une décision peut corriger un rattachement automatique', () => {
    const sheet = oneLineSheet(['ARK', 'ARK Meta'], ['BLB', 'BLB Zed']);

    const result = plan(sheet, { ...noDecision, names: { meta: { kind: 'new' } } });

    if (!result.ok) throw new Error(result.errors.join());
    expect(result.plan.newPlayers.map((p) => p.key)).toEqual(['meta']);
  });

  describe('finale', () => {
    const sheet = oneLineSheet(['ARK', 'ARK Meta'], ['BLB', 'BLB Zed']);

    it('marque les matchs que l’admin a désignés', () => {
      const result = plan(sheet, { ...noDecision, finalMatches: [1] });

      if (!result.ok) throw new Error(result.errors.join());
      expect(result.plan.matches.map((m) => m.isFinal)).toEqual([true]);
    });

    it('sans match désigné, aucun n’est marqué : rien n’est deviné', () => {
      const result = plan(sheet);

      if (!result.ok) throw new Error(result.errors.join());
      expect(result.plan.matches.map((m) => m.isFinal)).toEqual([false]);
    });

    it('refuse un match absent du fichier', () => {
      expect(plan(sheet, { ...noDecision, finalMatches: [4] })).toEqual({
        ok: false,
        errors: ['Le match 4, désigné comme finale, n’est pas dans le fichier.'],
      });
    });
  });

  describe('séries', () => {
    const sheet = oneLineSheet(['ARK', 'ARK Meta'], ['BLB', 'BLB Zed']);
    const semifinal = { matches: [1], round: 'winnerSemifinal', matchday: null } as const;

    it('rend les séries composées par l’admin', () => {
      const result = plan(sheet, { ...noDecision, series: [semifinal] });

      if (!result.ok) throw new Error(result.errors.join());
      expect(result.plan.series).toEqual([semifinal]);
      expect(result.plan.matches.map((m) => m.isFinal)).toEqual([false]);
    });

    it('la série de la grande finale marque ses matchs comme finale', () => {
      const result = plan(sheet, {
        ...noDecision,
        series: [{ ...semifinal, round: 'grandFinal' }],
      });

      if (!result.ok) throw new Error(result.errors.join());
      expect(result.plan.matches.map((m) => m.isFinal)).toEqual([true]);
    });

    it('refuse deux grandes finales', () => {
      const final = { ...semifinal, round: 'grandFinal' } as const;

      expect(plan(sheet, { ...noDecision, series: [final, { ...final, matches: [] }] })).toEqual({
        ok: false,
        errors: ['Une édition n’a qu’une grande finale.'],
      });
    });

    it.each([
      [
        'un match absent du fichier',
        { series: [{ ...semifinal, matches: [4] }] },
        'Le match 4, mis dans une série, n’est pas dans le fichier.',
      ],
      [
        'un match mis dans deux séries',
        { series: [semifinal, semifinal] },
        'Le match 1 est dans deux séries.',
      ],
      [
        'une finale mise dans la série d’un autre tour',
        { series: [semifinal], finalMatches: [1] },
        'Le match 1 est désigné comme finale, mais sa série n’est pas la grande finale.',
      ],
    ])('refuse %s', (_case, decisions, error) => {
      expect(plan(sheet, { ...noDecision, ...decisions })).toEqual({ ok: false, errors: [error] });
    });
  });
});
