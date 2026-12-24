/** Ce que la note a gagné ou perdu à la dernière édition ; un tiret si elle n'a pas bougé. */
export function Delta({ delta }: { readonly delta: number }) {
  const direction = delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat';
  return (
    <span className={`lb-delta ${direction}`}>
      {delta === 0 ? '–' : `${delta > 0 ? '+' : ''}${String(delta)}`}
    </span>
  );
}
