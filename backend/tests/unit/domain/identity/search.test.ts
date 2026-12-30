import { describe, expect, it } from 'vitest';
import { matchesSearch } from '#domain/identity/search.ts';

describe('chercher un nom', () => {
  it('trouve un nom par un bout, sans tenir compte des accents ni de la casse', () => {
    expect(matchesSearch('EPA', ['Épave'])).toBe(true);
    expect(matchesSearch('épa', ['Hauban'])).toBe(false);
  });

  it('regarde tous les noms donnés', () => {
    expect(matchesSearch('bouee', ['Amarre', 'pha bouée'])).toBe(true);
  });

  it('trouve tout avec un texte vide', () => {
    expect(matchesSearch(' ', ['Amarre'])).toBe(true);
  });

  it('rapproche les apostrophes droites et courbes', () => {
    expect(matchesSearch("L'Epee", ['L’Épée'])).toBe(true);
    expect(matchesSearch('L’Épée', ["L'Epee"])).toBe(true);
  });

  it('rapproche les tirets et les espaces', () => {
    expect(matchesSearch('jean luc', ['Jean-Luc'])).toBe(true);
    expect(matchesSearch('Jean-Luc', ['jean  luc'])).toBe(true);
    expect(matchesSearch('jean–luc', ['Jean-Luc'])).toBe(true);
  });

  it('rapproche « œ » de « oe », et « æ » de « ae »', () => {
    expect(matchesSearch('coeur', ['Cœur'])).toBe(true);
    expect(matchesSearch('Œil', ['oeil'])).toBe(true);
    expect(matchesSearch('aether', ['Æther'])).toBe(true);
  });
});
