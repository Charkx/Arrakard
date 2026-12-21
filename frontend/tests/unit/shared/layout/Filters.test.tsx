import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { Filters } from '#src/shared/layout/Filters.tsx';

afterEach(cleanup);

function EventFilters() {
  const [selected, setSelected] = useState('all');
  return (
    <Filters
      label="Type d’événement"
      filters={[
        { id: 'all', label: 'Tous' },
        { id: 'league', label: 'Ligue' },
      ]}
      selected={selected}
      onSelect={setSelected}
    />
  );
}

describe('les filtres', () => {
  it('annoncent le filtre choisi, et en changent au clic', () => {
    render(<EventFilters />);

    const group = screen.getByRole('group', { name: 'Type d’événement' });
    const filter = (name: string) => within(group).getByRole('button', { name });
    expect(filter('Tous').getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(filter('Ligue'));

    expect(filter('Ligue').getAttribute('aria-pressed')).toBe('true');
    expect(filter('Tous').getAttribute('aria-pressed')).toBe('false');
  });
});
