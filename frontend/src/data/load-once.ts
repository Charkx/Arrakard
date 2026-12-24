/**
 * Charge au premier appel, puis redonne le même résultat. Un échec (réseau
 * coupé) n'est pas gardé : l'appel suivant recharge.
 */
export function loadOnce<T>(load: () => Promise<T>): () => Promise<T> {
  let loaded: Promise<T> | undefined;
  return () =>
    (loaded ??= load().catch((error: unknown) => {
      loaded = undefined;
      throw error;
    }));
}
