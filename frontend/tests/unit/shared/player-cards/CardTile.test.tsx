import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { I18nProvider } from '#src/shared/i18n/i18n.tsx';
import { CardTile } from '#src/shared/player-cards/CardTile.tsx';
import { aSeasonCard } from '#support/render.tsx';

afterEach(cleanup);

describe('la carte d’un joueur dans une rangée', () => {
  it('est figée', () => {
    const player = { playerId: 'p-1', nickname: 'Amarre', role: 'TOP' as const };

    render(
      <I18nProvider>
        <MemoryRouter>
          <CardTile player={player} card={aSeasonCard(player)} team={null} season="Saison 3" />
        </MemoryRouter>
      </I18nProvider>,
    );

    expect(screen.getByRole('link').querySelector('.pch-static')).not.toBeNull();
  });
});
