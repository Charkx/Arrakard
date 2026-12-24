import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ChampionIcon } from '#src/shared/components/ChampionIcon.tsx';

afterEach(cleanup);

describe('l’image d’un champion', () => {
  it('porte le nom du champion', () => {
    render(<ChampionIcon champion="Ornn" />);

    expect(screen.getByRole('img', { name: 'Ornn' })).toBeDefined();
  });

  it('se tait pour un lecteur d’écran quand le nom est écrit à côté', () => {
    render(<ChampionIcon champion="Ornn" decorative />);

    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByRole('presentation')).toBeDefined();
  });

  it('se masque en gardant sa place quand elle ne charge pas', () => {
    render(<ChampionIcon champion="Ornn" />);
    const icon = screen.getByRole('img', { name: 'Ornn' });

    fireEvent.error(icon);

    expect(icon.style.visibility).toBe('hidden');
  });
});
