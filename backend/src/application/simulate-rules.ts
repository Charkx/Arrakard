import {
  compareRules,
  RATING_RULES,
  type RatingRulesName,
  type RatingShift,
} from '../domain/index.ts';
import { CommandRejected, type Actor, type CommandServices } from './command.ts';

export interface ReadRulesSimulationInput {
  /** La formule proposée. */
  readonly rules: RatingRulesName;
}

/** La simulation (glossaire), avec les mots de la note de patch qui la publierait. */
export interface RulesSimulation {
  readonly rules: RatingRulesName;
  /** La dernière formule, celle que la formule proposée remplacerait. */
  readonly previousRules: RatingRulesName;
  /** La saison active, la seule comparée ; null entre deux saisons. */
  readonly seasonId: string | null;
  /** L'avant/après de chaque joueur que l'une des deux formules note ; vide sans saison active. */
  readonly players: readonly RatingShift[];
}

/**
 * Lit ce que mettre cette formule en vigueur changerait aux notes de la saison active.
 * Réservé aux admins ; une lecture, donc ni journal ni recalcul (ADR 0042). Simuler la
 * dernière formule n'est pas une erreur : aucune note ne bouge.
 */
export function readRulesSimulation(
  { unitOfWork }: Pick<CommandServices, 'unitOfWork'>,
  { organizationId, userId }: Actor,
  { rules }: ReadRulesSimulationInput,
): Promise<RulesSimulation> {
  return unitOfWork.run(organizationId, async (ports) => {
    if (!(await ports.memberships.isAdmin(organizationId, userId))) {
      throw new CommandRejected('forbidden', 'Seul un admin de l’organisation peut le faire.');
    }
    const previousRules = await ports.patchNotes.latestRules(organizationId);
    const seasonId = (await ports.seasons.activeSeasonId(organizationId)) ?? null;
    if (seasonId === null) return { rules, previousRules, seasonId, players: [] };

    const facts = await ports.facts.readFacts(organizationId);
    const players = compareRules(facts, seasonId, RATING_RULES[previousRules], RATING_RULES[rules]);
    return { rules, previousRules, seasonId, players };
  });
}
