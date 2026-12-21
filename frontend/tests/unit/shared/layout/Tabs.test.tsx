import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { Tabs, type Tab } from '#src/shared/layout/Tabs.tsx';

afterEach(cleanup);

const playerTabs: Tab[] = [
  { id: 'note', label: 'Note' },
  { id: 'matchs', label: 'Matchs' },
  { id: 'trophees', label: 'Trophées' },
];

function PlayerTabs({ initial = 'note' }: { readonly initial?: string }) {
  const [selected, setSelected] = useState(initial);
  return (
    <Tabs label="Détails du joueur" tabs={playerTabs} selected={selected} onSelect={setSelected}>
      Contenu de {selected}
    </Tabs>
  );
}

const tab = (name: string) => screen.getByRole('tab', { name });

describe('les onglets', () => {
  it('annoncent l’onglet actif et montrent son contenu seul', () => {
    render(<PlayerTabs />);

    const list = screen.getByRole('tablist', { name: 'Détails du joueur' });
    expect(within(list).getAllByRole('tab')).toHaveLength(3);
    expect(tab('Note').getAttribute('aria-selected')).toBe('true');
    expect(tab('Matchs').getAttribute('aria-selected')).toBe('false');
    expect(screen.getByRole('tabpanel', { name: 'Note' }).textContent).toBe('Contenu de note');
  });

  it('changent de contenu au clic', () => {
    render(<PlayerTabs />);

    fireEvent.click(tab('Matchs'));

    expect(tab('Matchs').getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel', { name: 'Matchs' }).textContent).toBe('Contenu de matchs');
  });

  it('ne laissent que l’onglet actif dans l’ordre de Tab, puis son contenu', () => {
    render(<PlayerTabs initial="matchs" />);

    expect(playerTabs.map((t) => tab(t.label).tabIndex)).toEqual([-1, 0, -1]);
    expect(screen.getByRole('tabpanel').tabIndex).toBe(0);
  });

  it('passent à l’onglet suivant avec la flèche droite', () => {
    render(<PlayerTabs initial="matchs" />);

    fireEvent.keyDown(tab('Matchs'), { key: 'ArrowRight' });

    expect(tab('Trophées').getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tab('Trophées'));
  });

  it('reviennent au premier onglet après le dernier', () => {
    render(<PlayerTabs initial="trophees" />);

    fireEvent.keyDown(tab('Trophées'), { key: 'ArrowRight' });

    expect(document.activeElement).toBe(tab('Note'));
  });

  it('passent au précédent avec la flèche gauche, et du premier au dernier', () => {
    render(<PlayerTabs />);

    fireEvent.keyDown(tab('Note'), { key: 'ArrowLeft' });

    expect(tab('Trophées').getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tab('Trophées'));
  });

  it('vont au dernier onglet avec Fin', () => {
    render(<PlayerTabs initial="matchs" />);

    fireEvent.keyDown(tab('Matchs'), { key: 'End' });

    expect(document.activeElement).toBe(tab('Trophées'));
  });

  it('vont au premier onglet avec Début', () => {
    render(<PlayerTabs initial="matchs" />);

    fireEvent.keyDown(tab('Matchs'), { key: 'Home' });

    expect(document.activeElement).toBe(tab('Note'));
    expect(tab('Note').getAttribute('aria-selected')).toBe('true');
  });

  it('ignorent les autres touches', () => {
    render(<PlayerTabs />);

    fireEvent.keyDown(tab('Note'), { key: 'a' });

    expect(tab('Note').getAttribute('aria-selected')).toBe('true');
  });
});
