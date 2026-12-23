import { describe, expect, it } from 'vitest';
import { losesWinner, sheetOf, teamsOf } from '#src/features/admin/edition-matches.ts';
import { anEditionMatch } from '#support/edition-matches.ts';

describe('sheetOf', () => {
  it('reprend la feuille d’un match enregistré', () => {
    const { match, clock, winner } = sheetOf(anEditionMatch({ isFinal: true }));

    expect(clock).toBe('32:10');
    expect(winner).toBe('B');
    expect(match).toMatchObject({ teams: ['Noxus', 'Ionia'], isFinal: true });
    expect(match.lines.map((l) => l.role)).toEqual(['TOP', 'JGL', 'MID', 'ADC', 'SUP']);
    expect(match.lines[1]?.sides[1]).toEqual({
      playerId: 'p-6',
      champion: 'Ornn',
      kills: 1,
      deaths: 2,
      assists: 5,
      gold: 9500,
    });
  });

  it('un match de la v1 où les deux équipes ont perdu n’a pas de vainqueur : l’admin le choisit', () => {
    const match = anEditionMatch();
    const contradictory = {
      ...match,
      winnerTeam: 'Demacia',
      performances: match.performances.map((p) => ({ ...p, result: 'loss' as const })),
    };

    expect(sheetOf(contradictory).winner).toBeNull();
  });

  it('une ligne absente reste vide, une durée inconnue aussi', () => {
    const match = anEditionMatch({ durationSeconds: 0 });
    const { clock, match: sheet } = sheetOf({
      ...match,
      performances: match.performances.filter((p) => p.role !== 'SUP'),
    });

    expect(clock).toBe('');
    expect(sheet.lines[4]).toMatchObject({ role: 'SUP', sides: [{ playerId: '' }, { gold: 0 }] });
  });
});

describe('teamsOf', () => {
  it('nomme les équipes des côtés A et B', () => {
    expect(teamsOf(anEditionMatch())).toEqual(['Noxus', 'Ionia']);
  });
});

describe('losesWinner', () => {
  const final = anEditionMatch({ matchId: 'm-final', isFinal: true });

  it('retirer la seule finale publiée retire le vainqueur', () => {
    expect(losesWinner([anEditionMatch(), final], final)).toBe(true);
  });

  it('une autre manche publiée le garde ; une manche en brouillon, non', () => {
    const other = anEditionMatch({ matchId: 'm-2', isFinal: true });

    expect(losesWinner([other, final], final)).toBe(false);
    expect(losesWinner([{ ...other, draft: true }, final], final)).toBe(true);
  });

  it('un match hors finale, ou une finale en brouillon, n’a donné aucun vainqueur', () => {
    expect(losesWinner([anEditionMatch(), final], anEditionMatch())).toBe(false);
    expect(losesWinner([{ ...final, draft: true }], { ...final, draft: true })).toBe(false);
  });
});
