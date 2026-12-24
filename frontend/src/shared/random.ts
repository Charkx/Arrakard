/**
 * Un tirage qui paraît aléatoire mais se rejoue à l'identique : la même graine
 * donne toujours la même suite de nombres, entre 0 (compris) et 1 (exclu).
 * `Math.random` changerait le dessin à chaque visite. Algorithmes connus :
 * FNV-1a pour lire la graine, mulberry32 pour la suite, comme dans la maquette.
 */
export function seededRandom(seed: string): () => number {
  let state = 2166136261;
  for (const character of seed) {
    state = Math.imul(state ^ character.charCodeAt(0), 16777619);
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
