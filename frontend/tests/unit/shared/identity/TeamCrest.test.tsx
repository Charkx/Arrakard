import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TeamCrest } from '#src/shared/identity/TeamCrest.tsx';

afterEach(cleanup);

describe('l’écu d’une équipe', () => {
  it('montre le sigle de l’équipe', () => {
    render(<TeamCrest tag="SPI" />);

    expect(screen.getByText('SPI')).toBeDefined();
  });

  it('prend la couleur de l’équipe', () => {
    render(<TeamCrest tag="SPI" color="#3fb8c9" />);

    expect(screen.getByText('SPI').style.getPropertyValue('--team')).toBe('#3fb8c9');
  });

  it('reste neutre pour une équipe sans couleur', () => {
    render(<TeamCrest tag="SAL" />);

    expect(screen.getByText('SAL').style.getPropertyValue('--team')).toBe('');
  });

  it('donne le nom complet de l’équipe au survol', () => {
    render(<TeamCrest tag="SPI" name="Spice Runners" />);

    expect(screen.getByText('SPI').getAttribute('title')).toBe('Spice Runners');
  });
});
