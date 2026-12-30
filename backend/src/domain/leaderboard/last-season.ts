/**
 * Range chaque joueur sous sa dernière saison (glossaire), la seule où il reste. Les saisons vont
 * de la plus récente à la plus ancienne ; celles qui ne gardent personne disparaissent.
 */
export function groupByLastSeason<
  Player extends { readonly playerId: string },
  Season extends { readonly players: readonly Player[] },
>(seasons: readonly (Season & { readonly players: readonly Player[] })[]) {
  const seen = new Set<string>();
  return seasons
    .map((season) => {
      const players = season.players.filter(({ playerId }) => !seen.has(playerId));
      for (const { playerId } of players) seen.add(playerId);
      return { ...season, players };
    })
    .filter(({ players }) => players.length > 0);
}
