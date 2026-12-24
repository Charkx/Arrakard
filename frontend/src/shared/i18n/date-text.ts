import { useI18n } from './i18n.tsx';

/**
 * Écrit une date (AAAA-MM-JJ) dans la langue affichée. À côté d'un mois,
 * l'année s'ajoute quand ce n'est pas celle de `today`.
 */
export function useDateText(
  today: string,
): (date: string, options: Intl.DateTimeFormatOptions) => string {
  const { language } = useI18n();
  const locale = language === 'fr' ? 'fr-FR' : 'en-GB';
  return (date, options) => {
    const needsYear = options.month !== undefined && date.slice(0, 4) !== today.slice(0, 4);
    return new Intl.DateTimeFormat(locale, {
      ...options,
      ...(needsYear && { year: 'numeric' }),
      timeZone: 'UTC',
    }).format(new Date(`${date}T00:00:00Z`));
  };
}
