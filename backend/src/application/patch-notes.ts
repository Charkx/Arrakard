import type { RatingRulesName } from '../domain/index.ts';

/** Ce qu'une note de patch dit à la communauté, en un seul texte, non traduit (ADR 0018). */
export interface PatchNoteText {
  readonly title: string;
  /** Pourquoi la formule change. */
  readonly reason: string;
  /** Ce qui change : la règle d'avant, puis celle d'après. */
  readonly changeBefore: string;
  readonly changeAfter: string;
}

/** Une note de patch à écrire (ADR 0060). */
export interface NewPatchNote extends PatchNoteText {
  /** La formule qui entre en vigueur. */
  readonly rules: RatingRulesName;
  /** La saison active à cet instant ; null entre deux saisons. */
  readonly seasonId: string | null;
  /** Instant ISO. */
  readonly publishedAt: string;
  readonly publishedBy: string;
}

/** Lit la dernière formule (glossaire) et écrit les notes de patch d'une organisation. */
export interface PatchNoteRepository {
  /** La formule de la dernière note de patch, sinon celle d'origine. */
  latestRules(organizationId: string): Promise<RatingRulesName>;
  /** Écrit la note de patch et rend son identifiant. Rien ne la modifie ensuite. */
  publish(organizationId: string, patchNote: NewPatchNote): Promise<string>;
}
