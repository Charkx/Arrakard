/** La clé la plus fréquente ; la première insérée en cas d'égalité. La map n'est jamais vide. */
export function mostFrequent<K>(counts: ReadonlyMap<K, number>): K {
  return [...counts].reduce((best, entry) => (entry[1] > best[1] ? entry : best))[0];
}
