import { describe, expect, it } from 'vitest';
import { playerTitles, type TitleMatch } from '#domain/player-story/titles.ts';
import { aGame, MAREES, PHARES } from '#support/domain/player-story.ts';

const TEAMS = [PHARES, MAREES];

/** La finale de la ligue, gagnée par Les Phares. */
const aFinal = (overrides: Partial<TitleMatch> = {}): TitleMatch => ({
  editionId: 'ligue',
  matchNumber: 9,
  winnerTeam: 'PHA',
  isFinal: true,
  ...overrides,
});

const editionsOf = (...args: Parameters<typeof playerTitles>) =>
  playerTitles(...args).map(({ editionId }) => editionId);

describe('les titres gagnés d’un joueur', () => {
  it('viennent d’une finale gagnée par son équipe', () => {
    const titles = playerTitles({ games: [aGame()], matches: [aFinal()] }, TEAMS);

    expect(titles).toEqual([
      {
        editionId: 'ligue',
        editionType: 'league_div1',
        editionDate: '2026-01-10',
        seasonId: 's1',
        teamTag: 'PHA',
      },
    ]);
  });

  it('demandent de gagner la finale, pas seulement de la jouer', () => {
    const lost = { games: [aGame({ result: 'loss' })], matches: [aFinal({ winnerTeam: 'MAR' })] };

    expect(editionsOf(lost, TEAMS)).toEqual([]);
  });

  it('ne comptent qu’une fois par édition, même avec plusieurs matchs joués', () => {
    const games = [aGame({ matchNumber: 1 }), aGame({ matchNumber: 9 })];

    expect(editionsOf({ games, matches: [aFinal()] }, TEAMS)).toEqual(['ligue']);
  });

  it('comptent aussi pour un remplaçant absent de la finale', () => {
    const games = [aGame({ matchNumber: 2, result: 'loss' })];

    expect(editionsOf({ games, matches: [aFinal({ matchNumber: 9 })] }, TEAMS)).toEqual(['ligue']);
  });

  it('reconnaissent une équipe permanente par son tag comme par son nom', () => {
    const won = {
      games: [aGame({ team: 'PHA' })],
      matches: [aFinal({ winnerTeam: 'Les Phares' })],
    };

    expect(editionsOf(won, TEAMS)).toEqual(['ligue']);
  });

  it('ne confondent pas une équipe d’un soir avec l’équipe permanente du même nom', () => {
    const lan = {
      games: [aGame({ editionType: 'lan', team: 'PHA' })],
      matches: [aFinal({ winnerTeam: 'Les Phares' })],
    };

    expect(editionsOf(lan, TEAMS)).toEqual([]);
  });

  it('viennent aussi d’une In House, si sa finale est marquée', () => {
    const inhouse = (isFinal: boolean) => ({
      games: [aGame({ editionType: 'inhouse', team: 'Demacia' })],
      matches: [aFinal({ winnerTeam: 'Demacia', isFinal })],
    });

    expect(editionsOf(inhouse(true), TEAMS)).toEqual(['ligue']);
    expect(editionsOf(inhouse(false), TEAMS)).toEqual([]);
  });

  it('ne reviennent à aucune équipe permanente quand il gagne avec celle d’un soir', () => {
    const lan = {
      games: [aGame({ editionType: 'lan', team: 'Les Phares' })],
      matches: [aFinal({ winnerTeam: 'Les Phares' })],
    };

    expect(playerTitles(lan, TEAMS)).toMatchObject([{ editionId: 'ligue', teamTag: null }]);
  });

  it('comptent un événement externe où il était, si l’admin le déclare gagné', () => {
    const external = (editionId: string, arrakisWon: boolean) => ({
      editionId,
      editionType: 'external_lan' as const,
      editionDate: '2026-03-01',
      seasonId: null,
      arrakisWon,
    });
    const attended = [external('gagnee', true), external('perdue', false)];

    expect(playerTitles({ games: [], matches: [], attended }, TEAMS)).toEqual([
      {
        editionId: 'gagnee',
        editionType: 'external_lan',
        editionDate: '2026-03-01',
        seasonId: null,
        teamTag: null,
      },
    ]);
  });

  it('se suivent du plus récent au premier', () => {
    const won = (editionId: string, editionDate: string) => aGame({ editionId, editionDate });
    const games = [won('a', '2026-01-10'), won('c', '2026-03-01'), won('b', '2026-03-01')];
    const matches = games.map(({ editionId }) => aFinal({ editionId }));

    expect(editionsOf({ games, matches }, TEAMS)).toEqual(['c', 'b', 'a']);
  });
});
