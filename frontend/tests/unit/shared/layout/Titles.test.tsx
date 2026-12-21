import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ModuleTitle, SectionTitle } from '#src/shared/layout/Titles.tsx';

afterEach(cleanup);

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
