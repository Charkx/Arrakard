import { describe, expect, it } from 'vitest';
import {
  eventMvpCandidates,
  losesWinner,
  sheetOf,
  teamsOf,
} from '#src/features/admin/edition-matches.ts';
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

describe('eventMvpCandidates', () => {
  const player = (id: string) => ({ id, nickname: `Joueur ${id}` });
  /** Un match où seuls ces joueurs ont joué. */
  const playedBy = (ids: readonly string[], draft = false) => {
    const match = anEditionMatch({ draft });
    return { ...match, performances: match.performances.filter((p) => ids.includes(p.playerId)) };
  };
  const idsOf = (candidates: readonly { id: string }[]) => candidates.map((c) => c.id);

  it('propose les joueurs des matchs publiés, une fois chacun, dans l’ordre de la liste', () => {
    const matches = [playedBy(['p-1', 'p-2']), playedBy(['p-2', 'p-3'])];
    const players = ['p-3', 'p-1', 'p-2', 'p-4'].map(player);

    expect(idsOf(eventMvpCandidates(matches, players, null))).toEqual(['p-3', 'p-1', 'p-2']);
  });

  it('ne propose pas un joueur des seuls brouillons', () => {
    const matches = [playedBy(['p-1']), playedBy(['p-2'], true)];

    expect(idsOf(eventMvpCandidates(matches, [player('p-1'), player('p-2')], null))).toEqual([
      'p-1',
    ]);
  });

  it('propose le MVP actuel même sans match publié', () => {
    const players = [player('p-1'), player('p-9')];

    expect(idsOf(eventMvpCandidates([playedBy(['p-1'])], players, 'p-9'))).toEqual(['p-1', 'p-9']);
  });

  it('ne propose pas un joueur fusionné : la liste des joueurs ne le contient plus', () => {
    expect(idsOf(eventMvpCandidates([playedBy(['p-1', 'p-2'])], [player('p-2')], null))).toEqual([
      'p-2',
    ]);
  });

  it('propose un joueur archivé qui a joué : la liste des joueurs le contient encore', () => {
    const archived = { ...player('p-1'), archived: true };

    expect(eventMvpCandidates([playedBy(['p-1'])], [archived], null)).toEqual([archived]);
  });

  it('ne propose personne tant que rien n’est publié, pas même le MVP actuel', () => {
    expect(eventMvpCandidates([playedBy(['p-1'], true)], [player('p-1')], 'p-1')).toEqual([]);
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
