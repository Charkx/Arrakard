import { describe, expect, it } from 'vitest';
import { planMigration } from '#src/plan.ts';
import {
  aV1Dump,
  aV1Edition,
  aV1Match,
  aV1Player,
  aV1Row,
  aV1Season,
  aV1Split,
} from '#support/v1-builders.ts';

describe('planMigration', () => {
  describe('calendrier', () => {
    it('chaque saison reprend les dates et l’état de son split v1', () => {
      const { rows } = planMigration(
        aV1Dump({
          splits: [aV1Split({ start_date: '2026-01-01', end_date: null, is_active: true })],
        }),
      );

      expect(rows.seasons).toEqual([
        {
          id: 'season-1',
          name: 'Saison 1',
          year: 2026,
          start_date: '2026-01-01',
          end_date: null,
          status: 'open',
        },
      ]);
    });

    it('une saison dont le split v1 n’est plus actif est clôturée', () => {
      const { rows } = planMigration(
        aV1Dump({ splits: [aV1Split({ is_active: false, end_date: '2026-06-30' })] }),
      );

      expect(rows.seasons.map((s) => [s.id, s.status, s.end_date])).toEqual([
        ['season-1', 'closed', '2026-06-30'],
      ]);
    });

    it('s’arrête si une saison v1 contient plusieurs splits : la v2 n’a qu’un niveau de période', () => {
      const dump = aV1Dump({
        splits: [aV1Split({ id: 'old', is_active: false }), aV1Split({ id: 'current', number: 2 })],
      });

      expect(() => planMigration(dump)).toThrow(
        'Saison season-1 : 2 splits en v1 (old, current). La v2 n’a qu’un niveau de période (ADR 0014).',
      );
    });

    it('s’arrête si un split cite une saison absente de la sauvegarde', () => {
      const dump = aV1Dump({ splits: [aV1Split({ season_id: 'fantome' })] });

      expect(() => planMigration(dump)).toThrow('Split split-1 : saison fantome introuvable.');
    });

    it('reprend clôturée et sans dates une saison v1 sans split, et la signale', () => {
      const plan = planMigration(
        aV1Dump({
          seasons: [aV1Season(), aV1Season({ id: 'season-0', name: 'Saison 0', year: 2025 })],
        }),
      );

      expect(plan.rows.seasons).toContainEqual({
        id: 'season-0',
        name: 'Saison 0',
        year: 2025,
        start_date: null,
        end_date: null,
        status: 'closed',
      });
      expect(plan.report).toContainEqual({
        code: 'season-without-split',
        message: 'Saison season-0 (Saison 0) : aucun split en v1, reprise clôturée et sans dates.',
      });
    });
  });

  describe('matchs et performances', () => {
    it('lit la durée affichée, exacte à la seconde', () => {
      const { rows } = planMigration(
        aV1Dump({ matches: [aV1Match({ duration_display: '34:52' })] }),
      );

      expect(rows.matches).toEqual([
        {
          id: 'match-1',
          edition_id: 'edition-1',
          match_number: 1,
          winner_team: 'ARK',
          duration_seconds: 2092,
          matchday: null,
          is_final: false,
        },
      ]);
    });

    it('fait deux performances d’une ligne de match, une par côté', () => {
      const { rows } = planMigration(aV1Dump());

      expect(rows.performances).toEqual([
        {
          match_id: 'match-1',
          line: 0,
          side: 'A',
          player_id: 'player-zephyr',
          team: 'ARK',
          role: 'TOP',
          champion: 'Ornn',
          result: 'win',
          kills: 3,
          deaths: 1,
          assists: 7,
          gold: 12000,
        },
        {
          match_id: 'match-1',
          line: 0,
          side: 'B',
          player_id: 'player-sirocco',
          team: 'DUN',
          role: 'TOP',
          champion: 'Gnar',
          result: 'loss',
          kills: 1,
          deaths: 3,
          assists: 2,
          gold: 9000,
        },
      ]);
    });

    it('numérote les lignes dans l’ordre des rôles, quel que soit l’ordre de la sauvegarde', () => {
      const { rows } = planMigration(
        aV1Dump({
          match_rows: [
            aV1Row({ id: 'r-sup', role: 'SUP', a_player_name: 'A5', b_player_name: 'B5' }),
            aV1Row({ id: 'r-top', role: 'TOP', a_player_name: 'A1', b_player_name: 'B1' }),
            aV1Row({ id: 'r-mid', role: 'MID', a_player_name: 'A3', b_player_name: 'B3' }),
          ],
        }),
      );

      expect(rows.performances.filter((p) => p.side === 'A').map((p) => [p.role, p.line])).toEqual([
        ['TOP', 0],
        ['MID', 2],
        ['SUP', 4],
      ]);
    });

    it('complète un nom d’équipe vide avec l’équipe du match, côté par côté (M5)', () => {
      const { rows, report } = planMigration(
        aV1Dump({ match_rows: [aV1Row({ a_team: '', b_team: '' })] }),
      );

      expect(rows.performances.map((p) => p.team)).toEqual(['ARK', 'DUN']);
      expect(report).toContainEqual({
        code: 'missing-team',
        message: 'Match match-1, TOP : équipe vide des côtés A et B, complétée depuis le match.',
      });
    });

    it('signale une équipe vide d’un seul côté', () => {
      const { report } = planMigration(aV1Dump({ match_rows: [aV1Row({ b_team: '' })] }));

      expect(report).toEqual([
        {
          code: 'missing-team',
          message: 'Match match-1, TOP : équipe vide du côté B, complétée depuis le match.',
        },
      ]);
    });

    it('migre tel quel un match où les deux équipes ont perdu, et le signale (M3)', () => {
      const { rows, report } = planMigration(
        aV1Dump({
          matches: [aV1Match({ winner: 'XYZ' })],
          match_rows: [aV1Row({ a_result: 'LOSE' })],
        }),
      );

      expect(rows.performances.map((p) => p.result)).toEqual(['loss', 'loss']);
      expect(rows.matches[0]?.winner_team).toBe('XYZ');
      expect(report).toEqual([
        {
          code: 'contradictory-result',
          message:
            'Match match-1 (ARK contre DUN) : vainqueur enregistré « XYZ », résultats des lignes A loss / B loss. Migré tel quel, à corriger après la bascule.',
        },
      ]);
    });

    it('migre et signale un match sans aucune ligne', () => {
      const { rows, report } = planMigration(aV1Dump({ match_rows: [] }));

      expect(rows.matches).toHaveLength(1);
      expect(report).toEqual([
        { code: 'empty-match', message: 'Match match-1 (ARK contre DUN) : aucune ligne de match.' },
      ]);
    });

    it('signale un vainqueur absent du match même si les lignes sont cohérentes', () => {
      const { rows, report } = planMigration(
        aV1Dump({
          matches: [aV1Match({ winner: 'XYZ' })],
          match_rows: [aV1Row({ a_result: 'LOSE', b_result: 'WIN' })],
        }),
      );

      expect(rows.performances.map((p) => p.result)).toEqual(['loss', 'win']);
      expect(report.map((a) => a.code)).toEqual(['contradictory-result']);
    });

    it.each([
      [
        'une ligne dont le match n’existe pas',
        aV1Dump({ matches: [] }),
        'Ligne row-1 : match match-1 introuvable.',
      ],
      [
        'un match dont l’édition n’existe pas',
        aV1Dump({ editions: [aV1Edition({ id: 'other' })] }),
        'Match match-1 : édition edition-1 introuvable.',
      ],
      [
        'une durée illisible',
        aV1Dump({ matches: [aV1Match({ duration_display: '33.05' })] }),
        'Match match-1 : durée illisible « 33.05 ».',
      ],
    ])('refuse une sauvegarde incohérente : %s', (_label, dump, error) => {
      expect(() => planMigration(dump)).toThrow(error);
    });
  });

  describe('identité des joueurs', () => {
    const playerOf = (plan: ReturnType<typeof planMigration>, side: 'A' | 'B') =>
      plan.rows.performances.find((p) => p.side === side)?.player_id;

    it('rattache une graphie au joueur de même clé, à la casse et au tag près (M1)', () => {
      const plan = planMigration(
        aV1Dump({ match_rows: [aV1Row({ a_player_name: 'ARK zéPHYR' })] }),
      );

      expect(playerOf(plan, 'A')).toBe('player-zephyr');
      expect(plan.report).toEqual([]);
    });

    it('enregistre le pseudo et chaque graphie rencontrée comme alias normalisés', () => {
      const plan = planMigration(aV1Dump({ match_rows: [aV1Row({ a_player_name: 'ZEPHYR' })] }));

      expect(plan.rows.player_aliases.filter((a) => a.player_id === 'player-zephyr')).toEqual([
        { player_id: 'player-zephyr', alias: 'zephyr' },
      ]);
    });

    it('crée un joueur pour une clé sans joueur v1, avec un identifiant stable', () => {
      const dump = aV1Dump({ match_rows: [aV1Row({ b_player_name: 'Harmattan' })] });

      const first = planMigration(dump);
      const second = planMigration(dump);

      const id = playerOf(first, 'B');
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      expect(playerOf(second, 'B')).toBe(id);
      expect(first.rows.players).toContainEqual(
        expect.objectContaining({
          id,
          nickname: 'Harmattan',
          archived: false,
          created_at: '2026-02-01T00:00:00Z',
        }),
      );
      expect(first.report).toContainEqual({
        code: 'new-player',
        message: `« Harmattan » ne correspond à aucun joueur v1 : joueur créé (${String(id)}).`,
      });
    });

    it('nomme le nouveau joueur d’après sa graphie la plus fréquente', () => {
      const plan = planMigration(
        aV1Dump({
          matches: [aV1Match(), aV1Match({ id: 'match-2', match_number: 2 })],
          match_rows: [
            aV1Row({ b_player_name: 'harmattan' }),
            aV1Row({ id: 'row-2', match_id: 'match-2', b_player_name: 'Harmattan' }),
            aV1Row({ id: 'row-3', match_id: 'match-2', role: 'MID', b_player_name: 'Harmattan' }),
          ],
        }),
      );

      expect(plan.rows.players.map((p) => p.nickname)).toContain('Harmattan');
    });

    it('à fréquence égale, nomme le nouveau joueur d’après la graphie qui vient en premier', () => {
      const plan = planMigration(
        aV1Dump({
          matches: [aV1Match(), aV1Match({ id: 'match-2', match_number: 2 })],
          match_rows: [
            aV1Row({ b_player_name: 'harmattan' }),
            aV1Row({ id: 'row-2', match_id: 'match-2', b_player_name: 'Harmattan' }),
          ],
        }),
      );

      expect(plan.rows.players.map((p) => p.nickname)).toContain('Harmattan');
    });

    it('date un joueur créé du jour de sa première édition', () => {
      const plan = planMigration(
        aV1Dump({
          editions: [
            aV1Edition({ id: 'late', created_at: '2026-03-01T00:00:00Z' }),
            aV1Edition({ id: 'early', created_at: '2026-01-15T00:00:00Z' }),
          ],
          matches: [
            aV1Match({ edition_id: 'late' }),
            aV1Match({ id: 'match-2', edition_id: 'early' }),
          ],
          match_rows: [
            aV1Row({ b_player_name: 'Harmattan' }),
            aV1Row({ id: 'row-2', match_id: 'match-2', b_player_name: 'Harmattan' }),
          ],
        }),
      );

      expect(plan.rows.players.find((p) => p.nickname === 'Harmattan')?.created_at).toBe(
        '2026-01-15T00:00:00Z',
      );
    });

    it('départage des homonymes par l’équipe citée dans les lignes (M2)', () => {
      const plan = planMigration(
        aV1Dump({
          players: [
            aV1Player({ id: 'zephyr-ark', team_id: 'team-ark', team_tag: 'ARK' }),
            aV1Player({ id: 'zephyr-dun', team_id: 'team-dun', team_tag: 'DUN' }),
            aV1Player({ id: 'player-sirocco', name: 'Sirocco' }),
          ],
        }),
      );

      expect(playerOf(plan, 'A')).toBe('zephyr-ark');
      expect(plan.rows.players.map((p) => p.id)).toContain('zephyr-dun');
      expect(plan.report).toContainEqual({
        code: 'homonyms',
        message:
          '« zephyr » : 2 joueurs v1. Performances attribuées à zephyr-ark (équipe ARK) ; zephyr-dun migré sans performance.',
      });
    });

    it('refuse de deviner entre des homonymes qu’aucune équipe ne départage', () => {
      const dump = aV1Dump({
        players: [
          aV1Player({ id: 'zephyr-1' }),
          aV1Player({ id: 'zephyr-2' }),
          aV1Player({ id: 'player-sirocco', name: 'Sirocco' }),
        ],
      });

      expect(() => planMigration(dump)).toThrow(
        '« zephyr » : 2 joueurs v1 (zephyr-1, zephyr-2) qu’aucune équipe ne départage.',
      );
    });

    it('ne rattache aucune performance à un joueur fusionné, dont les alias passent au joueur conservé', () => {
      const plan = planMigration(
        aV1Dump({
          players: [
            aV1Player(),
            aV1Player({ id: 'old-zephyr', name: 'Zephyr Old', merged_into: 'player-zephyr' }),
            aV1Player({ id: 'player-sirocco', name: 'Sirocco' }),
          ],
        }),
      );

      expect(plan.rows.players).toContainEqual(
        expect.objectContaining({ id: 'old-zephyr', merged_into: 'player-zephyr' }),
      );
      expect(plan.rows.player_aliases.filter((a) => a.player_id === 'player-zephyr')).toEqual([
        { player_id: 'player-zephyr', alias: 'zephyr' },
        { player_id: 'player-zephyr', alias: 'zephyr old' },
      ]);
      expect(plan.rows.player_aliases.some((a) => a.player_id === 'old-zephyr')).toBe(false);
    });

    it('migre les joueurs sans performance, avec leur pseudo comme alias', () => {
      const plan = planMigration(
        aV1Dump({
          players: [
            aV1Player(),
            aV1Player({ id: 'player-sirocco', name: 'Sirocco' }),
            aV1Player({ id: 'bench', name: 'Simoun', archived: true, discord_user_id: '42' }),
          ],
        }),
      );

      expect(plan.rows.players).toContainEqual({
        id: 'bench',
        nickname: 'Simoun',
        archived: true,
        merged_into: null,
        discord_user_id: '42',
        created_at: '2026-01-01T00:00:00Z',
      });
      expect(plan.rows.player_aliases).toContainEqual({ player_id: 'bench', alias: 'simoun' });
    });
  });

  describe('éditions', () => {
    it('reprend l’édition en traduisant son type, et résout le MVP de soirée par son nom', () => {
      const plan = planMigration(
        aV1Dump({ editions: [aV1Edition({ type: 'ligue_div2', mvp_player_name: 'ARK Zephyr' })] }),
      );

      expect(plan.rows.editions).toEqual([
        {
          id: 'edition-1',
          name: 'Ligue #1 Div 1',
          type: 'league_div2',
          date: '2026-02-01',
          season_id: 'season-1',
          prestige: 'championship',
          event_mvp_player_id: 'player-zephyr',
          display_number: 1,
          location: null,
          url: null,
          description: null,
          arrakis_won: null,
          source_file_hash: null,
          created_at: '2026-02-01T00:00:00Z',
        },
      ]);
    });

    it.each([
      ['ligue_div1', 'league_div1'],
      ['inhouse', 'inhouse'],
      ['external_lan', 'external_lan'],
    ] as const)('type %s → %s', (v1, v2) => {
      const plan = planMigration(aV1Dump({ editions: [aV1Edition({ type: v1 })] }));

      expect(plan.rows.editions[0]?.type).toBe(v2);
    });

    it('laisse vide et signale un MVP de soirée introuvable', () => {
      const plan = planMigration(
        aV1Dump({ editions: [aV1Edition({ mvp_player_name: 'Inconnu' })] }),
      );

      expect(plan.rows.editions[0]?.event_mvp_player_id).toBeNull();
      expect(plan.report).toContainEqual({
        code: 'unknown-mvp',
        message: 'Édition edition-1 : MVP de soirée « Inconnu » introuvable, laissé vide.',
      });
    });

    it('migre hors saison, et signale, une édition qui n’avait pas de split en v1', () => {
      const plan = planMigration(aV1Dump({ editions: [aV1Edition({ split_id: null })] }));

      expect(plan.rows.editions[0]?.season_id).toBeNull();
      expect(plan.report).toContainEqual({
        code: 'edition-outside-season',
        message:
          'Édition edition-1 : sans split en v1 (saison v1 season-1), migrée hors saison : elle ne compte dans aucune note de saison.',
      });
    });

    it('retient la saison du split, et le signale, quand l’édition v1 en citait une autre', () => {
      const plan = planMigration(
        aV1Dump({
          seasons: [aV1Season(), aV1Season({ id: 'season-2', name: 'Saison 2', year: 2027 })],
          splits: [
            aV1Split(),
            aV1Split({ id: 'split-2', season_id: 'season-2', is_active: false }),
          ],
          editions: [aV1Edition({ season_id: 'season-2' })],
        }),
      );

      expect(plan.rows.editions[0]?.season_id).toBe('season-1');
      expect(plan.report).toContainEqual({
        code: 'season-mismatch',
        message:
          'Édition edition-1 : rattachée à la saison season-2, mais son split split-1 appartient à la saison season-1. Saison season-1 retenue.',
      });
    });

    it('s’arrête si une édition cite un split absent de la sauvegarde', () => {
      const dump = aV1Dump({ editions: [aV1Edition({ split_id: 'fantome' })] });

      expect(() => planMigration(dump)).toThrow('Édition edition-1 : split fantome introuvable.');
    });

    it('reprend les participants des événements externes et les inscriptions', () => {
      const registration = {
        id: 'reg-1',
        edition_id: 'edition-1',
        discord_user_id: '42',
        pseudo: 'Zéphyr',
        role: 'TOP',
        secondary_role: null,
        rank: 'Or',
        opgg: null,
        alt_riot_id: null,
        speaks_english: false,
        created_at: '2026-01-20T00:00:00Z',
      };
      const plan = planMigration(
        aV1Dump({
          edition_participants: [{ edition_id: 'edition-1', player_id: 'player-zephyr' }],
          registrations: [registration],
        }),
      );

      expect(plan.rows.edition_participants).toEqual([
        { edition_id: 'edition-1', player_id: 'player-zephyr' },
      ]);
      expect(plan.rows.registrations).toEqual([registration]);
    });

    it('ne reprend d’une inscription que les colonnes que la v2 connaît', () => {
      const registration = {
        id: 'reg-1',
        edition_id: 'edition-1',
        discord_user_id: '42',
        pseudo: 'Zéphyr',
        role: 'TOP',
        secondary_role: null,
        rank: null,
        opgg: null,
        alt_riot_id: null,
        speaks_english: false,
        created_at: '2026-01-20T00:00:00Z',
      };

      const plan = planMigration(
        aV1Dump({ registrations: [{ ...registration, updated_at: '2026-01-21T00:00:00Z' }] }),
      );

      expect(plan.rows.registrations).toEqual([registration]);
    });

    it('signale, sans les migrer, les résultats d’un événement rattachés à une édition d’un autre type (M4)', () => {
      const entry = (id: string, eventType: string) => ({
        id,
        player_id: 'player-zephyr',
        edition_id: 'edition-1',
        event_type: eventType,
        event_name: 'Tournoi de printemps',
        date: '2026-01-18',
        result: 'W' as const,
        kills: 5,
        deaths: 2,
        assists: 8,
      });
      const plan = planMigration(
        aV1Dump({
          player_event_entries: [
            entry('e1', 'tournament'),
            entry('e2', 'tournament'),
            entry('e3', 'ligue_div1'),
          ],
        }),
      );

      expect(plan.report).toEqual([
        {
          code: 'orphan-event-results',
          message:
            '2 résultats « Tournoi de printemps » (tournament, 2026-01-18) rattachés à l’édition edition-1 (ligue_div1), sans match : abandonnés (Q10).',
        },
      ]);
    });
  });

  describe('publications (ADR 0012)', () => {
    /** Les matchs de chaque publication, de la première à la dernière. */
    const publishedMatches = (dump: ReturnType<typeof aV1Dump>) =>
      planMigration(dump)
        .rows.publications.toSorted((a, b) => (a.published_at < b.published_at ? -1 : 1))
        .map((p) => p.match_ids);

    it('publie d’un coup, à sa date, une édition sans journées', () => {
      const { rows } = planMigration(
        aV1Dump({
          editions: [aV1Edition({ date: '2026-02-01' })],
          matches: [aV1Match(), aV1Match({ id: 'match-2', match_number: 2 })],
        }),
      );

      expect(rows.publications).toHaveLength(1);
      expect(rows.publications[0]).toMatchObject({
        edition_id: 'edition-1',
        match_ids: ['match-1', 'match-2'],
      });
      expect(rows.publications[0]?.published_at.slice(0, 10)).toBe('2026-02-01');
    });

    it('publie une ligue journée par journée, dans l’ordre de leur numéro et non du texte', () => {
      const dump = aV1Dump({
        match_rows: [],
        matches: [
          aV1Match({ id: 'j10', match_number: 3, journee: 10 }),
          aV1Match({ id: 'j2', match_number: 2, journee: 2 }),
          aV1Match({ id: 'j1', match_number: 1, journee: 1 }),
        ],
      });

      expect(publishedMatches(dump)).toEqual([['j1'], ['j2'], ['j10']]);
    });

    it('publie en dernier les matchs d’une ligue dont la journée n’est pas connue', () => {
      const dump = aV1Dump({
        match_rows: [],
        matches: [
          aV1Match({ id: 'sans-journee', match_number: 1 }),
          aV1Match({ id: 'j1', match_number: 2, journee: 1 }),
        ],
      });

      expect(publishedMatches(dump)).toEqual([['j1'], ['sans-journee']]);
    });

    it('publie l’une après l’autre deux éditions du même jour, sans mêler leurs journées', () => {
      const dump = aV1Dump({
        match_rows: [],
        editions: [
          aV1Edition({ id: 'edition-b', display_number: 2 }),
          aV1Edition({ id: 'edition-a' }),
        ],
        matches: [
          aV1Match({ id: 'b1', edition_id: 'edition-b', journee: 1 }),
          aV1Match({ id: 'a1', edition_id: 'edition-a', journee: 1 }),
          aV1Match({ id: 'b2', edition_id: 'edition-b', journee: 2 }),
          aV1Match({ id: 'a2', edition_id: 'edition-a', journee: 2 }),
        ],
      });

      expect(publishedMatches(dump)).toEqual([['a1'], ['a2'], ['b1'], ['b2']]);
    });

    it('le MVP d’une ligue est désigné par sa dernière journée (ADR 0048)', () => {
      const { rows } = planMigration(
        aV1Dump({
          editions: [
            aV1Edition({ mvp_player_name: 'Zéphyr' }),
            aV1Edition({ id: 'edition-2', display_number: 2 }),
          ],
          matches: [
            aV1Match({ journee: 1 }),
            aV1Match({ id: 'match-2', journee: 2 }),
            aV1Match({ id: 'match-3', edition_id: 'edition-2' }),
          ],
        }),
      );

      expect(rows.publications.map((p) => [p.match_ids, p.designates_event_mvp])).toEqual([
        [['match-1'], false],
        [['match-2'], true],
        [['match-3'], false],
      ]);
    });

    it('un MVP introuvable n’est désigné par aucune publication', () => {
      const { rows } = planMigration(
        aV1Dump({ editions: [aV1Edition({ mvp_player_name: 'Inconnu' })] }),
      );

      expect(rows.publications.map((p) => p.designates_event_mvp)).toEqual([false]);
    });

    it('ne publie rien pour une édition sans match', () => {
      const { rows } = planMigration(aV1Dump({ matches: [], match_rows: [] }));

      expect(rows.publications).toEqual([]);
    });

    it('garde l’identifiant de chaque publication d’une migration à l’autre, pour que les liens tiennent', () => {
      const matches = [aV1Match({ journee: 1 }), aV1Match({ id: 'match-2', journee: 2 })];
      const idsOf = (dump: ReturnType<typeof aV1Dump>) =>
        planMigration(dump).rows.publications.map((p) => p.id);

      const ids = idsOf(aV1Dump({ matches }));

      expect(new Set(ids).size).toBe(2);
      expect(new Set(idsOf(aV1Dump({ matches: matches.toReversed() })))).toEqual(new Set(ids));
    });
  });

  describe('équipes et cartes', () => {
    it('reprend les équipes telles quelles', () => {
      const plan = planMigration(aV1Dump());

      expect(plan.rows.teams).toEqual([
        {
          id: 'team-ark',
          tag: 'ARK',
          name: 'Arrakis',
          divisions: ['div1'],
          logo_url: null,
          archived_at: null,
        },
        {
          id: 'team-dun',
          tag: 'DUN',
          name: 'Dune',
          divisions: ['div1'],
          logo_url: null,
          archived_at: null,
        },
      ]);
    });

    it('ouvre un passage en équipe, daté de la première édition jouée sous ce tag', () => {
      const plan = planMigration(
        aV1Dump({
          editions: [
            aV1Edition({ id: 'late', date: '2026-03-01' }),
            aV1Edition({ id: 'early', date: '2026-01-10' }),
          ],
          matches: [
            aV1Match({ edition_id: 'late' }),
            aV1Match({ id: 'match-2', edition_id: 'early' }),
          ],
          match_rows: [aV1Row(), aV1Row({ id: 'row-2', match_id: 'match-2' })],
        }),
      );

      expect(plan.rows.team_memberships).toContainEqual({
        player_id: 'player-zephyr',
        team_id: 'team-ark',
        status: 'starter',
        joined_on: '2026-01-10',
        left_on: null,
      });
    });

    it('date du début de la saison active le passage d’un joueur qui n’a jamais joué sous ce tag', () => {
      const plan = planMigration(
        aV1Dump({
          players: [
            aV1Player(),
            aV1Player({ id: 'player-sirocco', name: 'Sirocco' }),
            aV1Player({
              id: 'bench',
              name: 'Simoun',
              team_id: 'team-dun',
              team_tag: 'DUN',
              status: 'sub',
            }),
          ],
        }),
      );

      expect(plan.rows.team_memberships).toEqual([
        {
          player_id: 'bench',
          team_id: 'team-dun',
          status: 'sub',
          joined_on: '2026-01-01',
          left_on: null,
        },
      ]);
    });

    it('refuse un passage en équipe impossible à dater (aucune partie, aucune saison active)', () => {
      const dump = aV1Dump({
        splits: [aV1Split({ is_active: false })],
        players: [
          aV1Player(),
          aV1Player({ id: 'player-sirocco', name: 'Sirocco' }),
          aV1Player({ id: 'bench', name: 'Simoun', team_id: 'team-dun', team_tag: 'DUN' }),
        ],
      });

      expect(() => planMigration(dump)).toThrow(
        'Joueur bench : aucune date d’arrivée dans l’équipe DUN.',
      );
    });

    it('ne donne pas d’équipe à un joueur fusionné', () => {
      const plan = planMigration(
        aV1Dump({
          players: [
            aV1Player(),
            aV1Player({ id: 'player-sirocco', name: 'Sirocco' }),
            aV1Player({
              id: 'old',
              name: 'Old',
              merged_into: 'player-zephyr',
              team_id: 'team-ark',
              team_tag: 'ARK',
            }),
          ],
        }),
      );

      expect(plan.rows.team_memberships).toEqual([]);
    });

    it('reprend la personnalisation de carte', () => {
      const plan = planMigration(
        aV1Dump({
          players: [
            aV1Player({
              customization: {
                title: 'champion',
                selectedBadges: ['mvp', 'veteran'],
                background: 'spice_storm',
                accounts: [{ riotId: 'Zephyr#EUW', main: true }],
              },
            }),
            aV1Player({ id: 'player-sirocco', name: 'Sirocco' }),
          ],
        }),
      );

      expect(plan.rows.card_customizations).toEqual([
        {
          player_id: 'player-zephyr',
          title: 'champion',
          selected_badges: ['mvp', 'veteran'],
          background: 'spice_storm',
          riot_accounts: [{ riotId: 'Zephyr#EUW', main: true }],
        },
      ]);
    });

    it.each([
      ['sans compte, devient le compte principal', [], [{ riotId: 'Z#EUW', main: true }]],
      [
        'absent des comptes, s’ajoute en secondaire',
        [{ riotId: 'Autre#EUW', main: true }],
        [
          { riotId: 'Autre#EUW', main: true },
          { riotId: 'Z#EUW', main: false },
        ],
      ],
      [
        'déjà présent, n’est pas dupliqué',
        [{ riotId: 'Z#EUW', main: false }],
        [{ riotId: 'Z#EUW', main: false }],
      ],
    ])('riot_id %s', (_label, accounts, expected) => {
      const plan = planMigration(
        aV1Dump({
          players: [
            aV1Player({
              riot_id: 'Z#EUW',
              customization: accounts.length > 0 ? { accounts } : null,
            }),
            aV1Player({ id: 'player-sirocco', name: 'Sirocco' }),
          ],
        }),
      );

      expect(plan.rows.card_customizations[0]?.riot_accounts).toEqual(expected);
    });

    it('signale une bio, que la v2 ne sait pas encore garder (Q11)', () => {
      const plan = planMigration(
        aV1Dump({
          players: [
            aV1Player({ customization: { bio: 'Main Ornn' } }),
            aV1Player({ id: 'player-sirocco', name: 'Sirocco' }),
          ],
        }),
      );

      expect(plan.rows.card_customizations).toEqual([
        {
          player_id: 'player-zephyr',
          title: null,
          selected_badges: [],
          background: null,
          riot_accounts: [],
        },
      ]);
      expect(plan.report).toContainEqual({
        code: 'dropped-bio',
        message: 'Joueur player-zephyr : bio non migrée (Q11).',
      });
    });
  });
});
