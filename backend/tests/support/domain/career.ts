import type { Career } from '#domain/index.ts';

/** Le parcours d'un joueur qui n'a encore rien joué, sauf ce qui est donné. */
export const aCareer = (overrides: Partial<Career> = {}): Career => ({
  games: 0,
  wins: 0,
  kills: 0,
  deaths: 0,
  assists: 0,
  roles: [],
  teams: [],
  eventMvps: 0,
  seasonRating: null,
  ...overrides,
});
