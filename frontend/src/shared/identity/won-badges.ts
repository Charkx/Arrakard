/**
 * Les badges gagnés d'un joueur ; undefined s'ils ne se lisent pas. Qui a joué a au moins « Présent » :
 * sans aucun badge, le recalcul reste à faire (ADR 0061).
 */
export const wonBadgesOf = <Badge>({
  badges,
  matches,
}: {
  readonly badges?: readonly Badge[] | undefined;
  readonly matches: readonly unknown[];
}): readonly Badge[] | undefined =>
  badges?.length === 0 && matches.length > 0 ? undefined : badges;
