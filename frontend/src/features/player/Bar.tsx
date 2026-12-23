/** Une barre remplie à ce pourcentage. Décorative : la valeur est toujours écrite à côté. */
export function Bar({ percent }: { readonly percent: number }) {
  return (
    <span className="pp-bar" aria-hidden="true">
      <span style={{ width: `${String(Math.min(100, percent))}%` }} />
    </span>
  );
}
