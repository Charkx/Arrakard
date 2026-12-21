import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { Block } from '#src/shared/layout/Block.tsx';
import { ModuleTitle, SectionTitle } from '#src/shared/layout/Titles.tsx';
import { KeyFigures } from '#src/shared/layout/KeyFigures.tsx';
import { Tabs, type Tab } from '#src/shared/layout/Tabs.tsx';

afterEach(cleanup);

describe('le bloc', () => {
  it('range son contenu dans un bloc', () => {
    render(<Block>Où se situe Lanterne</Block>);

    expect(screen.getByText('Où se situe Lanterne').classList.contains('ak-block')).toBe(true);
  });
});

describe('les titres', () => {
  it('un titre de section est un titre de niveau 2', () => {
    render(<SectionTitle>Titulaires</SectionTitle>);

    expect(screen.getByRole('heading', { level: 2, name: 'Titulaires' })).toBeDefined();
  });

  it('un titre de section peut porter un lien à sa droite', () => {
    render(<SectionTitle action={<a href="/events">Tout voir</a>}>Événements</SectionTitle>);

    expect(screen.getByRole('heading', { level: 2, name: 'Événements' })).toBeDefined();
    expect(screen.getByRole('link', { name: 'Tout voir' })).toBeDefined();
  });

  it('un titre de module est un titre de niveau 3', () => {
    render(<ModuleTitle>Duel à suivre</ModuleTitle>);

    expect(screen.getByRole('heading', { level: 3, name: 'Duel à suivre' })).toBeDefined();
  });
});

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

  it('passent à l’onglet suivant avec la flèche droite, et du dernier au premier', () => {
    render(<PlayerTabs initial="matchs" />);

    fireEvent.keyDown(tab('Matchs'), { key: 'ArrowRight' });
    expect(tab('Trophées').getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tab('Trophées'));

    fireEvent.keyDown(tab('Trophées'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(tab('Note'));
  });

  it('passent au précédent avec la flèche gauche, et du premier au dernier', () => {
    render(<PlayerTabs />);

    fireEvent.keyDown(tab('Note'), { key: 'ArrowLeft' });

    expect(tab('Trophées').getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tab('Trophées'));
  });

  it('vont au premier avec Début et au dernier avec Fin', () => {
    render(<PlayerTabs initial="matchs" />);

    fireEvent.keyDown(tab('Matchs'), { key: 'End' });
    expect(document.activeElement).toBe(tab('Trophées'));

    fireEvent.keyDown(tab('Trophées'), { key: 'Home' });
    expect(document.activeElement).toBe(tab('Note'));
    expect(tab('Note').getAttribute('aria-selected')).toBe('true');
  });

  it('ignorent les autres touches', () => {
    render(<PlayerTabs />);

    fireEvent.keyDown(tab('Note'), { key: 'a' });

    expect(tab('Note').getAttribute('aria-selected')).toBe('true');
  });
});
