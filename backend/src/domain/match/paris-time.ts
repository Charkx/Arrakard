const PARIS = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Paris',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const HOUR = 60 * 60 * 1000;

/** Le jour (AAAA-MM-JJ) et l'heure (HH:MM) qu'il est à Paris à cet instant ISO. */
export function parisTime(instant: string): { readonly date: string; readonly time: string } {
  const parts = new Map(
    PARIS.formatToParts(new Date(instant)).map(({ type, value }) => [type, value]),
  );
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.get(type) ?? '';
  return {
    date: `${part('year')}-${part('month')}-${part('day')}`,
    time: `${part('hour')}:${part('minute')}`,
  };
}

/**
 * L'instant ISO où il est cette heure (HH:MM) à Paris, ce jour-là (AAAA-MM-JJ). Au passage à
 * l'heure d'été, une heure qui n'existe pas avance d'une heure ; au retour à l'heure d'hiver,
 * une heure qui existe deux fois est la première.
 */
export function parisInstant(date: string, time: string): string {
  const asUtc = Date.parse(`${date}T${time}:00Z`);
  // Paris a au plus deux heures d'avance : cet instant ne dépasse jamais celui qu'on cherche,
  // donc il a le décalage d'avant un changement d'heure tout proche.
  const before = new Date(asUtc - 2 * HOUR).toISOString();
  const shown = parisTime(before);
  const offset = Date.parse(`${shown.date}T${shown.time}:00Z`) - Date.parse(before);
  return new Date(asUtc - offset).toISOString();
}
