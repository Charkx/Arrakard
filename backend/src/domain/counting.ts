/** La clé la plus fréquente ; la première insérée en cas d'égalité. La map n'est jamais vide. */
export function mostFrequent<K>(counts: ReadonlyMap<K, number>): K {
  return [...counts].reduce((best, entry) => (entry[1] > best[1] ? entry : best))[0];
}

/** Combien de fois chaque valeur revient, dans l'ordre où on les rencontre. */
export function countBy<K>(values: readonly K[]): Map<K, number> {
  const counts = new Map<K, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;
}
