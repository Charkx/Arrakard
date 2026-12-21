import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TeamCrest } from '#src/shared/identity/TeamCrest.tsx';

afterEach(cleanup);

// La couleur de l'écu ne s'observe que par la variable qui la porte : jsdom
// ne calcule aucun style. C'est la trace publique de la brique.
describe('l’écu d’une équipe', () => {
  it('montre le tag de l’équipe', () => {
    render(<TeamCrest teamTag="SPI" />);

    expect(screen.getByText('SPI')).toBeDefined();
  });

  it('prend la couleur de l’équipe', () => {
    render(<TeamCrest teamTag="SPI" color="#3fb8c9" />);

    expect(screen.getByText('SPI').style.getPropertyValue('--crest-team')).toBe('#3fb8c9');
  });

  it('reste neutre pour une équipe sans couleur', () => {
    render(<TeamCrest teamTag="SAL" />);

    expect(screen.getByText('SAL').style.getPropertyValue('--crest-team')).toBe('');
  });
});
