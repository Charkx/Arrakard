import { useDateText } from '../../shared/i18n/date-text.ts';
import { todayInParis } from '../../shared/today.ts';
import type { AdminEdition } from './admin.ts';

/** « Ligue D1 #4 · 04/12/2026 » : la date distingue deux éditions du même nom. */
export function useEditionLabel(): (edition: AdminEdition) => string {
  const dateText = useDateText(todayInParis());
  return ({ name, date }) =>
    `${name} · ${dateText(date, { day: '2-digit', month: '2-digit', year: 'numeric' })}`;
}
