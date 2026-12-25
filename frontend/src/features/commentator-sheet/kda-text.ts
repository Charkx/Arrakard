import type { Language } from '../../shared/i18n/dictionary.ts';

/** Un KDA à deux décimales : « 3,82 » en français, « 3.82 » en anglais. */
export const kdaText = (kda: number, language: Language): string =>
  new Intl.NumberFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(kda);
