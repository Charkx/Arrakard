import { describe, expect, it } from 'vitest';
import { analyzeImport, type ImportContext, type ImportPlayer } from '#domain/import/analyze.ts';
import { importNames, NO_DECISION, transfersToDecide } from '#domain/import/plan.ts';
import type { SheetMatch, SheetSide, StatsSheet } from '#domain/import/stats-sheet.ts';
import { aTeam } from '#support/domain/team-texts.ts';

const side = (team: string, rawName: string): SheetSide => ({
  team,
  result: 'win',
  rawName,
  champion: 'Ahri',
  kills: 0,
  deaths: 0,
  assists: 0,
  gold: 0,
});

/** Un match dont chaque paire [équipe A, nom A, équipe B, nom B] forme une ligne. */
const aMatch = (matchNumber: number, pairs: [string, string, string, string][]): SheetMatch => ({
  matchNumber,
  winnerTeam: 'ARK',
  durationSeconds: 1800,
  lines: pairs.map(([teamA, nameA, teamB, nameB]) => ({
    role: 'MID',
    sides: [side(teamA, nameA), side(teamB, nameB)],
  })),
});

const sheet = (...matches: SheetMatch[]): StatsSheet => ({ matches, warnings: [] });

const aPlayer = (overrides: Partial<ImportPlayer> & { playerId: string }): ImportPlayer => ({
  aliases: [overrides.playerId],
  teamTag: null,
  archived: false,
  status: 'starter',
  ...overrides,
});

/** L'analyse, avec les pseudos et les transferts tant que rien n'est décidé. */
function analyze(theSheet: StatsSheet, ctx: ImportContext) {
  const analysis = analyzeImport(theSheet, ctx);
  return {
    unknownTeams: analysis.unknownTeams,
    names: importNames(analysis, NO_DECISION, ctx),
    transfers: transfersToDecide(analysis, NO_DECISION, ctx),
  };
}

describe('analyzeImport', () => {
  const players = [
    aPlayer({ playerId: 'meta', aliases: ['meta'], teamTag: 'ARK' }),
    aPlayer({ playerId: 'zed', aliases: ['zed'], teamTag: 'BLB' }),
  ];
  const context = {
    players,
    teams: [
      aTeam({
        id: 't-ark',
        tag: 'ARK',
        name: 'Arrakeen',
        formerTags: ['OLD'],
        formerNames: ['Dune'],
      }),
      aTeam({ id: 't-blb', tag: 'BLB', name: 'Bilbo' }),
    ],
    teamsAreRosters: true,
  };

  it.each(['OLD', 'old', 'Dune', 'Arrakeen'])(
    'reconnaît une équipe à son ancien tag, à son ancien nom ou à son nom : %s',
    (written) => {
      const { names, unknownTeams, transfers } = analyze(
        sheet(aMatch(1, [[written, `${written} Meta`, 'BLB', 'BLB Zed']])),
        context,
      );

      expect(unknownTeams).toEqual([]);
      expect(names[0]).toMatchObject({
        nickname: 'Meta',
        teamTag: 'ARK',
        resolution: { kind: 'matched', playerId: 'meta' },
      });
      expect(transfers).toEqual([]);
    },
  );

  it('retire l’ancien tag d’un pseudo, même si le joueur joue pour une autre équipe', () => {
    const { names } = analyze(sheet(aMatch(1, [['BLB', 'OLD Meta', 'ARK', 'Zed']])), context);

    expect(names[0]?.nickname).toBe('Meta');
  });

  it('ne reconnaît aucune équipe permanente dans une soirée', () => {
    const { names } = analyze(sheet(aMatch(1, [['Dune', 'Meta', 'BLB', 'Zed']])), {
      ...context,
      teamsAreRosters: false,
    });

    expect(names[0]?.teamTag).toBeNull();
  });

  it('rattache chaque nom au joueur connu, tag d’équipe retiré', () => {
    const analysis = analyze(sheet(aMatch(1, [['ARK', 'ARK Meta', 'BLB', 'BLB Zed']])), context);

    expect(analysis.names).toEqual([
      {
        nickname: 'Meta',
        teamTag: 'ARK',
        appearances: 1,
        resolution: { kind: 'matched', playerId: 'meta' },
      },
      {
        nickname: 'Zed',
        teamTag: 'BLB',
        appearances: 1,
        resolution: { kind: 'matched', playerId: 'zed' },
      },
    ]);
    expect(analysis.unknownTeams).toEqual([]);
    expect(analysis.transfers).toEqual([]);
  });

  it('regroupe les graphies d’un même pseudo et retient l’équipe la plus fréquente', () => {
    const analysis = analyze(
      sheet(
        aMatch(1, [['ARK', 'ARK Méta', 'BLB', 'BLB Zed']]),
        aMatch(2, [['ARK', 'meta', 'BLB', 'BLB Zed']]),
        aMatch(3, [['BLB', 'BLB Meta', 'ARK', 'ARK Zed']]),
      ),
      context,
    );

    expect(analysis.names.find((n) => n.nickname === 'Méta')).toMatchObject({
      teamTag: 'ARK',
      appearances: 3,
    });
  });

  it('signale un pseudo inconnu', () => {
    const analysis = analyze(sheet(aMatch(1, [['ARK', 'ARK Newbie', 'BLB', 'BLB Zed']])), context);

    expect(analysis.names[0]).toMatchObject({
      nickname: 'Newbie',
      resolution: { kind: 'unknown', suggestions: [] },
    });
  });

  it('liste les équipes inconnues avec leurs joueurs', () => {
    const analysis = analyze(
      sheet(
        aMatch(1, [
          ['ARK', 'ARK Meta', 'NKR', 'Baited'],
          ['ARK', 'ARK Meta', 'NKR', 'Cyblow'],
        ]),
      ),
      context,
    );

    expect(analysis.unknownTeams).toEqual([{ teamTag: 'NKR', nicknames: ['Baited', 'Cyblow'] }]);
  });

  it('liste une équipe inconnue écrite dans un seul match, sans toucher à l’équipe du joueur', () => {
    const analysis = analyze(
      sheet(
        aMatch(1, [['ARK', 'Meta', 'BLB', 'Zed']]),
        aMatch(2, [['ARK', 'Meta', 'BLB', 'Zed']]),
        aMatch(3, [['ARKK', 'Meta', 'BLB', 'Zed']]),
      ),
      context,
    );

    expect(analysis.unknownTeams).toEqual([{ teamTag: 'ARKK', nicknames: ['Meta'] }]);
    expect(analysis.names.map((n) => n.teamTag)).toEqual(['ARK', 'BLB']);
    expect(analysis.transfers).toEqual([]);
  });

  it('ne demande pas deux fois une équipe dont un match change seulement la casse', () => {
    const analysis = analyze(
      sheet(
        aMatch(1, [['ION', 'Meta', 'BLB', 'Zed']]),
        aMatch(2, [['ION', 'Meta', 'BLB', 'Zed']]),
        aMatch(3, [['Ion', 'Meta', 'blb', 'Zed']]),
      ),
      context,
    );

    expect(analysis.unknownTeams.map((t) => t.teamTag)).toEqual(['ION']);
  });

  it('ne demande qu’une fois une équipe écrite dans deux casses, même par des joueurs différents', () => {
    const analysis = analyze(
      sheet(
        aMatch(1, [['Ion', 'Sol', 'BLB', 'Zed']]),
        aMatch(2, [['ION', 'Lys', 'BLB', 'Zed']]),
        aMatch(3, [['ION', 'Lys', 'BLB', 'Zed']]),
      ),
      context,
    );

    // La graphie la plus fréquente du fichier l'emporte, pour l'équipe comme pour ses joueurs.
    expect(analysis.unknownTeams).toEqual([{ teamTag: 'ION', nicknames: ['Lys', 'Sol'] }]);
    expect(analysis.names.map((n) => [n.nickname, n.teamTag])).toEqual([
      ['Sol', 'ION'],
      ['Zed', 'BLB'],
      ['Lys', 'ION'],
    ]);
  });

  it('reconnaît une équipe connue dans une autre casse : ni équipe inconnue, ni transfert', () => {
    const analysis = analyze(sheet(aMatch(1, [['ark', 'Meta', 'blb', 'Zed']])), context);

    expect(analysis.unknownTeams).toEqual([]);
    expect(analysis.names.map((n) => n.teamTag)).toEqual(['ARK', 'BLB']);
    expect(analysis.transfers).toEqual([]);
  });

  it('cite tous les joueurs d’une équipe, quelle que soit la casse de leurs matchs', () => {
    const analysis = analyze(
      sheet(
        aMatch(1, [['ARK', 'Meta', 'BLB', 'Zed']]),
        aMatch(2, [['ARK', 'Meta', 'BLB', 'Zed']]),
        aMatch(3, [['IONN', 'Meta', 'Ionn', 'Zed']]),
      ),
      context,
    );

    expect(analysis.unknownTeams).toEqual([{ teamTag: 'IONN', nicknames: ['Meta', 'Zed'] }]);
  });

  it('retire du pseudo une équipe du fichier, même écrite autrement que celle de la ligne', () => {
    const analysis = analyze(
      sheet(
        aMatch(1, [['ION', 'ION Nova', 'BLB', 'Zed']]),
        aMatch(2, [['Ion', 'ION Nova', 'BLB', 'Zed']]),
        aMatch(3, [['IONN', 'ION Nova', 'BLB', 'Zed']]),
      ),
      context,
    );

    expect(analysis.names.map((n) => [n.nickname, n.appearances])).toEqual([
      ['Nova', 3],
      ['Zed', 3],
    ]);
  });

  it('garde un préfixe qui n’est pas une équipe, ou qui n’a pas la casse d’une autre équipe', () => {
    const analysis = analyze(sheet(aMatch(1, [['ION', 'KGB Fan', 'BLB', 'Ark Angel']])), context);

    expect(analysis.names.map((n) => n.nickname)).toEqual(['KGB Fan', 'Ark Angel']);
  });

  it('garde entier un pseudo déjà connu, dont le début ressemble à son équipe', () => {
    const angel = aPlayer({ playerId: 'angel', aliases: ['Ark Angel'], teamTag: 'ARK' });
    const analysis = analyze(sheet(aMatch(1, [['ARK', 'Ark Angel', 'BLB', 'Zed']])), {
      ...context,
      players: [angel],
    });

    expect(analysis.names[0]).toMatchObject({
      nickname: 'Ark Angel',
      resolution: { kind: 'matched', playerId: 'angel' },
    });
  });

  it('ne propose pas de créer une équipe sans nom : l’enregistrement refusera le match', () => {
    const analysis = analyze(sheet(aMatch(1, [['', 'Meta', 'BLB', 'Zed']])), context);

    expect(analysis.unknownTeams).toEqual([]);
  });

  it('détecte un transfert : joueur connu sous une autre équipe que la sienne', () => {
    const analysis = analyze(sheet(aMatch(1, [['BLB', 'BLB Meta', 'ARK', 'ARK Zed']])), context);

    expect(analysis.transfers).toEqual([
      { playerId: 'meta', fromTeamTag: 'ARK', toTeamTag: 'BLB' },
      { playerId: 'zed', fromTeamTag: 'BLB', toTeamTag: 'ARK' },
    ]);
  });

  it('un joueur sans équipe n’est jamais un transfert', () => {
    const freeAgent = { ...context, players: [aPlayer({ playerId: 'meta', aliases: ['meta'] })] };

    const analysis = analyze(sheet(aMatch(1, [['ARK', 'ARK Meta', 'BLB', 'BLB Zed']])), freeAgent);

    expect(analysis.transfers).toEqual([]);
  });

  it('en In House, les équipes sont éphémères : ni équipe inconnue ni transfert', () => {
    const inhouse = { ...context, teamsAreRosters: false };

    const analysis = analyze(sheet(aMatch(1, [['Demacia', 'Meta', 'Noxus', 'Zed']])), inhouse);

    expect(analysis.names.map((n) => [n.nickname, n.teamTag, n.resolution.kind])).toEqual([
      ['Meta', null, 'matched'],
      ['Zed', null, 'matched'],
    ]);
    expect(analysis.unknownTeams).toEqual([]);
    expect(analysis.transfers).toEqual([]);
  });
});
