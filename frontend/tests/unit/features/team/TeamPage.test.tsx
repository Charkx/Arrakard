import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TeamMember, TeamPageData } from '#src/features/team/team.ts';
import { aSeasonCard, aTeam, aTeamMatch, openSite } from '#support/render.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const openTeam = (team: Partial<TeamPageData> = {}) =>
  openSite('/team/t-1', { teams: { 't-1': aTeam(team) } });

const aMember = (nickname: string, overrides: Partial<TeamMember> = {}): TeamMember => ({
  playerId: `p-${nickname}`,
  nickname,
  status: 'starter',
  card: null,
  ...overrides,
});

const rated = (rating: number, role: 'TOP' | 'SUP') => ({ ...aSeasonCard({ rating }), role });

const figures = () =>
  [...document.querySelectorAll('.ak-key-figure')].map((figure) => figure.textContent);

describe('la page d’une équipe', () => {
  it('montre son nom, sa division, sa saison et la note moyenne de ses titulaires', async () => {
    openTeam({
      roster: [
        aMember('Vigie', { card: rated(70, 'SUP') }),
        aMember('Hauban', { card: rated(90, 'TOP') }),
        aMember('Banc', { status: 'sub', card: rated(60, 'TOP') }),
      ],
    });

    expect(await screen.findByRole('heading', { level: 1, name: 'Les Phares' })).toBeDefined();
    expect(screen.getByText('Div 1 · Saison 3')).toBeDefined();
    expect(screen.getByText('Note moyenne 80')).toBeDefined();
  });

  it('range les titulaires par rôle, et les autres à part, coach en dernier', async () => {
    openTeam({
      roster: [
        aMember('Cap', { status: 'coach' }),
        aMember('Neuf'),
        aMember('Vigie', { card: rated(70, 'SUP') }),
        aMember('Banc', { status: 'sub' }),
        aMember('Hauban', { card: rated(90, 'TOP') }),
      ],
    });
    const names = (region: string) =>
      within(screen.getByRole('region', { name: region }))
        .getAllByRole('link')
        .map((link) => link.getAttribute('href'));
    await screen.findByRole('heading', { level: 1, name: 'Les Phares' });

    expect(names('Titulaires')).toEqual(['/player/p-Hauban', '/player/p-Vigie', '/player/p-Neuf']);
    expect(names('Remplaçants et coach')).toEqual(['/player/p-Banc', '/player/p-Cap']);
  });

  it('compte une finale en plusieurs manches une seule fois, et comme un titre', async () => {
    const final = (n: number, winnerTeam: string) =>
      aTeamMatch({
        matchId: `f-${String(n)}`,
        matchNumber: n,
        isFinal: true,
        winnerTeam,
        won: winnerTeam === 'PHA',
      });
    openTeam({
      matches: [
        aTeamMatch({ winnerTeam: 'MAR', won: false }),
        final(2, 'PHA'),
        final(3, 'MAR'),
        final(4, 'PHA'),
      ],
    });
    await screen.findByRole('heading', { level: 1, name: 'Les Phares' });

    expect(figures()).toEqual(['Victoires1', 'Défaites1', 'Titres1']);
    expect(document.querySelectorAll('.tm-matches > li')).toHaveLength(2);
  });

  it('compte un seul titre quand la finale écrit l’équipe de deux façons', async () => {
    const final = { isFinal: true, editionName: 'Coupe' };
    openTeam({
      teamColors: [
        { id: 't-1', tag: 'PHA', name: 'Les Phares', color: null, divisions: [], archived: false },
        { id: 't-2', tag: 'MAR', name: 'Marées', color: null, divisions: [], archived: false },
      ],
      matches: [
        aTeamMatch({ ...final, matchId: 'f-1', matchNumber: 1 }),
        aTeamMatch({
          ...final,
          matchId: 'f-2',
          matchNumber: 2,
          teamA: 'marées',
          teamB: 'Les Phares',
          winnerTeam: 'Les Phares',
        }),
      ],
    });
    await screen.findByRole('heading', { level: 1, name: 'Les Phares' });

    expect(figures()).toEqual(['Victoires1', 'Défaites0', 'Titres1']);
    expect(document.querySelector('.ak-score')?.textContent).toBe('2–0');
  });

  it('met l’équipe à gauche, sous son nom et avec le tag de chacune', async () => {
    openTeam({
      teamColors: [
        { id: 't-2', tag: 'MAR', name: 'Marées', color: null, divisions: [], archived: false },
      ],
      matches: [aTeamMatch({ teamA: 'MAR', teamB: 'PHA', winnerTeam: 'MAR', won: false })],
    });
    await screen.findByRole('heading', { level: 1, name: 'Les Phares' });

    const sides = [...document.querySelectorAll('.ak-side-name')].map((side) => side.textContent);
    expect(sides).toEqual(['Les Phares', 'Marées (vainqueur)']);
  });

  it('dit que les notes manquent quand elles n’ont pas pu être lues', async () => {
    openTeam({ cardsUnread: true, roster: [aMember('Vigie')] });

    expect(await screen.findByRole('link', { name: 'Vigie' })).toBeDefined();
    expect(document.querySelector('.tm-note')).not.toBeNull();
  });

  it('garde la page d’une équipe archivée, marquée comme telle, avec ses matchs', async () => {
    openTeam({ archived: true, matches: [aTeamMatch()] });

    expect(await screen.findByText('Équipe archivée')).toBeDefined();
    expect(screen.queryByRole('region', { name: 'Titulaires' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Ligue des Phares' })).toBeDefined();
  });

  it('dit qu’une équipe neuve n’a ni titulaire ni match', async () => {
    openTeam();

    expect(await screen.findByText('Aucun titulaire pour l’instant.')).toBeDefined();
    expect(screen.getByText('Aucun match de ligue ou de tournoi.')).toBeDefined();
  });

  it('dit qu’un lien ne mène à aucune équipe', async () => {
    openSite('/team/inconnue');

    expect(await screen.findByRole('heading', { name: 'Équipe introuvable' })).toBeDefined();
  });
});
