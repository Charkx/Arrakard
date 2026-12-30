import type { EditionType, Round } from '@arrakis/backend/domain';
import type { Translate } from '../i18n/i18n.tsx';

/** La place d'une série dans son édition : son tour, sinon sa journée ; null sans l'un ni l'autre. */
export function seriesPlace(
  t: Translate,
  type: EditionType,
  { round, matchday }: { readonly round: Round | null; readonly matchday: number | null },
): string | null {
  // Une In House n'a pas de tableau : sa finale est « la finale ».
  if (round !== null) return t(type === 'inhouse' ? 'edition.final' : `series.round.${round}`);
  return matchday === null ? null : t('edition.matchday', { n: matchday });
}
