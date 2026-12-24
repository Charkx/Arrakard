/** Le jour qu'il est à Arrakis (AAAA-MM-JJ), pour déduire le statut d'une édition (ADR 0027). */
export function todayInParis(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(now);
}

const DAY = 24 * 60 * 60 * 1000;

/**
 * Le nombre de jours de `today` à `date` (AAAA-MM-JJ). Les deux se comptent à
 * minuit UTC, où chaque jour dure 24 h : un changement d'heure n'y change rien.
 */
export function daysUntil(date: string, today: string): number {
  return (Date.parse(date) - Date.parse(today)) / DAY;
}
