/** Une variation de note, signée et colorée ; à ne pas montrer quand elle est nulle. */
export function Delta({ value }: { readonly value: number }) {
  return (
    <strong className={value > 0 ? 'pp-up' : 'pp-down'}>
      {value > 0 ? '+' : ''}
      {value}
    </strong>
  );
}
