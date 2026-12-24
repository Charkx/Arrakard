import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it } from 'vitest';
import { NotFound } from '#src/shared/layout/NotFound.tsx';

afterEach(cleanup);

it('dit ce qui est introuvable, et mène au classement', () => {
  render(
    <MemoryRouter>
      <NotFound title="Joueur introuvable" message="Ce lien ne mène à rien." back="Retour" />
    </MemoryRouter>,
  );

  expect(screen.getByRole('heading', { level: 1, name: 'Joueur introuvable' })).toBeDefined();
  expect(screen.getByText('Ce lien ne mène à rien.')).toBeDefined();
  expect(screen.getByRole('link', { name: 'Retour' }).getAttribute('href')).toBe('/leaderboard');
});
