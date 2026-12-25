import {
  E1_E2_RATING_RULES,
  OFFICIAL_SCORING,
  project,
  type Facts,
  type RatingRules,
} from '#domain/index.ts';
import { describe, expect, it } from 'vitest';
import { toFacts, type FactRows } from '#application/facts.ts';
import { recomputeProjections, type RecomputePorts } from '#application/recompute.ts';
import { FIXTURE_ROWS, OFF_SEASON_ID, SIROCCO_ID, ZEPHYR_ID } from './fixture.ts';

/** Ce qu'une implémentation des ports fournit à la suite de contrat. */
export interface ContractHarness {
  readonly ports: RecomputePorts;
  /** Crée une organisation avec ces règles et ces faits, et rend son identifiant. */
  readonly seed: (rules: RatingRules, rows: FactRows) => Promise<string>;
  /** Le nombre de lignes de chaque projection écrite pour l'organisation. */
  readonly countProjections: (organizationId: string) => Promise<ProjectionCounts>;
}

export interface ProjectionCounts {
  readonly seasonRatings: number;
  readonly editionHistory: number;
  readonly editionStandings: number;
}

/** Un identifiant qu'aucune organisation ne porte. */
const UNKNOWN_ORGANIZATION = '00000000-0000-4000-8000-0000000000ff';

/**
 * Les mêmes tests, contre chaque implémentation des ports du recalcul (en
 * mémoire et Postgres), pour qu'elles ne divergent pas (ADR 0023).
 */
export function describeRecomputePortsContract(name: string, harness: () => ContractHarness): void {
  describe(`ports du recalcul : ${name}`, () => {
    it('rend les faits de l’organisation, tels qu’écrits', async () => {
      const { ports, seed } = harness();
      const organizationId = await seed(E1_E2_RATING_RULES, FIXTURE_ROWS);

      const facts = await ports.facts.readFacts(organizationId);

      expect(sorted(facts)).toEqual(sorted(toFacts(FIXTURE_ROWS)));
    });

    it('rend le barème propre à une édition et le MVP d’un match', async () => {
      const { ports, seed } = harness();
      const scoring = { ...OFFICIAL_SCORING, win: 7 };
      const organizationId = await seed(E1_E2_RATING_RULES, {
        ...FIXTURE_ROWS,
        editions: FIXTURE_ROWS.editions.map((e) => ({ ...e, scoring })),
        matches: FIXTURE_ROWS.matches.map((m) => ({ ...m, mvp_player_id: ZEPHYR_ID })),
      });

      const { editions, matches } = await ports.facts.readFacts(organizationId);

      expect(editions.map((e) => e.scoring)).toEqual(editions.map(() => scoring));
      expect(matches.map((m) => m.mvpPlayerId)).toEqual([ZEPHYR_ID]);
    });

    it('rend les participants et la victoire déclarée d’un événement externe', async () => {
      const { ports, seed } = harness();
      const organizationId = await seed(E1_E2_RATING_RULES, {
        ...FIXTURE_ROWS,
        editions: FIXTURE_ROWS.editions.map((e) =>
          e.id === OFF_SEASON_ID ? { ...e, type: 'external_lan' as const, arrakis_won: true } : e,
        ),
        edition_participants: [SIROCCO_ID, ZEPHYR_ID].map((player_id) => ({
          edition_id: OFF_SEASON_ID,
          player_id,
        })),
      });

      const { editions } = await ports.facts.readFacts(organizationId);

      const external = editions.find((e) => e.id === OFF_SEASON_ID);
      expect(external?.arrakisWon).toBe(true);
      expect(external?.participantIds?.toSorted()).toEqual([ZEPHYR_ID, SIROCCO_ID]);
    });

    it('ne rend aucun fait pour une organisation qui n’en a pas', async () => {
      const facts = await harness().ports.facts.readFacts(UNKNOWN_ORGANIZATION);

      expect(facts).toEqual({
        seasons: [],
        editions: [],
        matches: [],
        performances: [],
        players: [],
        publications: [],
        patchNotes: [],
        teams: [],
        scheduledMatches: [],
      });
    });

    it('rend la formule d’origine de l’organisation, et refuse une organisation inconnue', async () => {
      const { ports, seed } = harness();
      const organizationId = await seed(E1_E2_RATING_RULES, FIXTURE_ROWS);

      expect(await ports.organizations.originRules(organizationId)).toBe(E1_E2_RATING_RULES);
      await expect(ports.organizations.originRules(UNKNOWN_ORGANIZATION)).rejects.toThrow(
        'introuvable',
      );
    });

    it('le recalcul remplace les projections au lieu de les ajouter', async () => {
      const { ports, seed, countProjections } = harness();
      const organizationId = await seed(E1_E2_RATING_RULES, FIXTURE_ROWS);
      const expected = project(toFacts(FIXTURE_ROWS), E1_E2_RATING_RULES);

      await recomputeProjections(ports, organizationId);
      await recomputeProjections(ports, organizationId);

      expect(await countProjections(organizationId)).toEqual({
        seasonRatings: expected.seasonRatings.length,
        editionHistory: expected.editionHistory.length,
        editionStandings: expected.editionStandings.flatMap((s) => s.rows).length,
      });
    });
  });
}

/** Les faits rangés dans un ordre fixe : une base ne garantit pas l'ordre des lignes. */
function sorted(facts: Facts): Facts {
  const byJson = <T>(list: readonly T[]) =>
    list.toSorted((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return {
    seasons: byJson(facts.seasons),
    editions: byJson(facts.editions),
    matches: byJson(facts.matches),
    performances: byJson(facts.performances),
    players: byJson(facts.players),
    publications: byJson(facts.publications),
    patchNotes: byJson(facts.patchNotes),
    teams: byJson(facts.teams),
    scheduledMatches: byJson(facts.scheduledMatches),
  };
}
