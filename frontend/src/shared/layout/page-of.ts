/** Combien de séries par page (maquette). */
const PER_PAGE = 8;

/** La page que demande l'adresse, ramenée à une qui existe, et ce qu'elle montre. */
export function pageOf<T>(items: readonly T[], asked: string | null) {
  const count = Math.max(1, Math.ceil(items.length / PER_PAGE));
  const page = Math.min(Math.max(1, Math.trunc(Number(asked)) || 1), count);
  return { page, count, shown: items.slice((page - 1) * PER_PAGE, page * PER_PAGE) };
}
