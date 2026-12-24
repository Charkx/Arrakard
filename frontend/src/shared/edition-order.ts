const byName = new Intl.Collator('fr', { numeric: true });

/** L'ordre des éditions : de la plus ancienne à la plus récente, puis par nom le même jour. */
export function compareEditions(
  a: { readonly date: string; readonly name: string },
  b: { readonly date: string; readonly name: string },
): number {
  // Les dates AAAA-MM-JJ se rangent comme du texte.
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  return byName.compare(a.name, b.name);
}

/** L'ordre des éditions déjà commencées : la plus récente d'abord, puis par nom le même jour. */
export function compareLatestFirst(
  a: { readonly date: string; readonly name: string },
  b: { readonly date: string; readonly name: string },
): number {
  return a.date === b.date ? compareEditions(a, b) : compareEditions(b, a);
}
