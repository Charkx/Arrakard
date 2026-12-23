import {
  project,
  type Drafts,
  type Facts,
  type Projections,
  type RatingRules,
} from '../domain/index.ts';
import type { DiscordConfig } from './memberships.ts';

/** Lit les faits d'une organisation : les publiés pour le recalcul, les brouillons pour l'aperçu. */
export interface FactsReader {
  /** Les faits publiés : les brouillons n'y sont pas (ADR 0012). */
  readFacts(organizationId: string): Promise<Facts>;
  /** Les brouillons d'une édition, pour l'aperçu seul ; aucun pour une édition inconnue. */
  readDrafts(organizationId: string, editionId: string): Promise<Drafts>;
}

/** Lit la configuration d'une organisation (ADR 0008). */
export interface OrganizationRepository {
  /** Son nom court, dans les adresses et la configuration. Refuse une organisation inconnue. */
  slug(organizationId: string): Promise<string>;
  /** Ses règles de note. Refuse une organisation inconnue. */
  ratingRules(organizationId: string): Promise<RatingRules>;
  /** Son serveur Discord et son rôle admin, ou `undefined` s'ils ne sont pas configurés. */
  discordConfig(organizationId: string): Promise<DiscordConfig | undefined>;
}

/** Remplace toutes les projections d'une organisation. Seul le recalcul s'en sert (ADR 0003). */
export interface ProjectionStore {
  replaceAll(organizationId: string, projections: Projections): Promise<void>;
}

/** Les ports dont le recalcul a besoin, pris dans la même transaction. */
export interface RecomputePorts {
  readonly facts: FactsReader;
  readonly organizations: OrganizationRepository;
  readonly projections: ProjectionStore;
}

/**
 * Recalcule toutes les projections d'une organisation à partir de ses faits,
 * avec ses règles de note, et les remplace (ADR 0003).
 */
export async function recomputeProjections(
  { facts, organizations, projections }: RecomputePorts,
  organizationId: string,
): Promise<void> {
  const rules = await organizations.ratingRules(organizationId);
  const currentFacts = await facts.readFacts(organizationId);
  await projections.replaceAll(organizationId, project(currentFacts, rules));
}
