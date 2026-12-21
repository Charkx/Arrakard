import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Block } from '#src/shared/layout/Block.tsx';

afterEach(cleanup);

describe('le bloc', () => {
  it('range son contenu dans un bloc', () => {
    render(<Block>Où se situe Lanterne</Block>);

    expect(screen.getByText('Où se situe Lanterne').classList.contains('ak-block')).toBe(true);
  });
});
