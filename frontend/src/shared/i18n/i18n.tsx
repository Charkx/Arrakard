import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { DICTIONARY, LANGUAGES, type Language, type TextKey } from './dictionary.ts';

const STORAGE_KEY = 'arrakis_lang';

interface I18n {
  readonly language: Language;
  /** L'autre langue : celle que propose le bouton. */
  readonly otherLanguage: Language;
  readonly setLanguage: (language: Language) => void;
  /** Le texte d'une clé, dans la langue affichée ; `{nom}` est remplacé par sa valeur. */
  readonly t: (key: TextKey, values?: Readonly<Record<string, string | number>>) => string;
}

/** Traduit une clé du dictionnaire. */
export type Translate = I18n['t'];

const I18nContext = createContext<I18n | null>(null);

function isLanguage(value: string | null): value is Language {
  return (LANGUAGES as readonly (string | null)[]).includes(value);
}

// Un navigateur peut refuser le stockage local (navigation privée, réglage
// strict). Le site doit alors marcher quand même, sans mémoire du choix.
function readSavedLanguage(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveLanguage(language: Language): void {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Choix non gardé : il vaudra jusqu'au prochain rechargement.
  }
}

/** Le choix déjà fait par le visiteur, sinon la langue de son navigateur. */
function initialLanguage(): Language {
  const saved = readSavedLanguage();
  if (isLanguage(saved)) return saved;
  return navigator.language.toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

export function I18nProvider({ children }: { readonly children: ReactNode }) {
  const [language, setLanguage] = useState(initialLanguage);

  // La page annonce sa langue aux lecteurs d'écran et aux moteurs de recherche.
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const i18n: I18n = {
    language,
    otherLanguage: language === 'fr' ? 'en' : 'fr',
    setLanguage: (next) => {
      saveLanguage(next);
      setLanguage(next);
    },
    t: (key, values = {}) =>
      DICTIONARY[language][key].replace(/\{(\w+)\}/g, (match, name: string) =>
        name in values ? String(values[name]) : match,
      ),
  };

  return <I18nContext value={i18n}>{children}</I18nContext>;
}

export function useI18n(): I18n {
  const i18n = use(I18nContext);
  if (!i18n) throw new Error('useI18n s’utilise sous <I18nProvider>.');
  return i18n;
}

/** Un nombre avec une décimale, dans la langue affichée : « 4,0 », « 4.0 ». */
export function useOneDecimal(): (value: number) => string {
  const { language } = useI18n();
  const format = new Intl.NumberFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  return (value) => format.format(value);
}

/** La forme d'un texte compté, dans la langue affichée : `one` ou `other`. */
export function usePluralForm(): (count: number) => 'one' | 'other' {
  const { language } = useI18n();
  const plural = new Intl.PluralRules(language);
  return (count) => (plural.select(count) === 'one' ? 'one' : 'other');
}
