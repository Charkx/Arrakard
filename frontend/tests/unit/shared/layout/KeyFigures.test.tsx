import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { KeyFigures } from '#src/shared/layout/KeyFigures.tsx';

afterEach(cleanup);

describe('les chiffres clés', () => {
  it('lient chaque libellé à sa valeur, dans l’ordre', () => {
    render(
      <KeyFigures
        figures={[
          { label: 'Note', value: '83' },
          { label: 'Winrate', value: '65 %' },
        ]}
      />,
    );

    expect(screen.getAllByRole('term').map((t) => t.textContent)).toEqual(['Note', 'Winrate']);
    expect(screen.getAllByRole('definition').map((d) => d.textContent)).toEqual(['83', '65 %']);
  });

  it('montrent la précision sous la valeur', () => {
    render(<KeyFigures figures={[{ label: 'Winrate', value: '65 %', detail: '18 V · 9 D' }]} />);

    expect(screen.getByRole('definition').textContent).toBe('65 %18 V · 9 D');
  });
});
