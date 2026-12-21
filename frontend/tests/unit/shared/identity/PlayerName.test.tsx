import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PlayerName } from '#src/shared/identity/PlayerName.tsx';

afterEach(cleanup);

const LONG = 'Lanterne des dunes d’hiver et des sables chauds';

describe('le pseudo d’un joueur', () => {
  it('reste écrit en entier, même coupé à l’écran', () => {
    render(<PlayerName nickname={LONG} />);

    expect(screen.getByText(LONG)).toBeDefined();
  });

  it('se lit en entier au survol', () => {
    render(<PlayerName nickname={LONG} />);

    expect(screen.getByText(LONG).getAttribute('title')).toBe(LONG);
  });

  it('peut porter le lien vers le joueur', () => {
    render(
      <PlayerName nickname="Lanterne">
        <a href="/player/p-lanterne">Lanterne</a>
      </PlayerName>,
    );

    expect(screen.getByRole('link', { name: 'Lanterne' })).toBeDefined();
  });
});
