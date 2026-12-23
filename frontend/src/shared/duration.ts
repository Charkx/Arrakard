/** Durée d'un match, comme dans les feuilles de résultats : 31:05. */
export function formatDuration(seconds: number): string {
  return `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`;
}
