import { describe, expect, it } from 'vitest';
import { winnerLabel, type WinnerFacts } from '#src/shared/winner-label.ts';

const inhouse: WinnerFacts = { type: 'inhouse', arrakisWon: null, finalGames: [] };

describe('le nom du vainqueur à afficher', () => {
  it('est l’équipe qui gagne la dernière manche de la finale, quel que soit l’ordre des manches', () => {
    const finalGames = [
      { matchNumber: 10, winnerTeam: 'Targon', isFinal: true },
      { matchNumber: 8, winnerTeam: 'Noxus', isFinal: true },
      { matchNumber: 9, winnerTeam: 'Noxus', isFinal: true },
    ];

    expect(winnerLabel({ ...inhouse, finalGames }, 'Arrakis')).toBe('Targon');
  });

  it('manque sans finale publiée', () => {
    expect(winnerLabel(inhouse, 'Arrakis')).toBeNull();
  });

  it('est Arrakis pour un événement externe déclaré gagné, et personne sinon', () => {
    const external = (arrakisWon: boolean | null) =>
      winnerLabel({ type: 'external_lan', arrakisWon, finalGames: [] }, 'Arrakis');

    expect(external(true)).toBe('Arrakis');
    expect(external(false)).toBeNull();
    expect(external(null)).toBeNull();
  });
});
