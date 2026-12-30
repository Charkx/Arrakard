import { describe, expect, it } from 'vitest';
import { permanentTeam, tagOrText } from '#domain/team/permanent.ts';

const team = (id: string, tag: string, name: string, archived = false) => ({
  id,
  tag,
  name,
  archived,
});

const ARK = team('ark', 'ARK', 'Arrakeen');

describe('l’équipe permanente qu’un match nomme', () => {
  it.each(['ARK', 'Arrakeen'])('se reconnaît à son tag ou à son nom : %s', (named) => {
    expect(permanentTeam([team('sal', 'SAL', 'Salusa'), ARK], named)).toBe(ARK);
  });

  it('se reconnaît sans tenir compte de la casse ni des espaces autour', () => {
    expect(permanentTeam([ARK], ' ark ')).toBe(ARK);
    expect(permanentTeam([ARK], ' ARRAKEEN ')).toBe(ARK);
  });

  it('est celle qui porte ce tag, avant celle qui porte ce nom', () => {
    const namedArk = team('autre', 'AUT', 'Ark');

    expect(permanentTeam([namedArk, ARK], 'ARK')).toBe(ARK);
  });

  it('entre deux équipes du même nom, est celle qui n’est pas archivée', () => {
    const archived = team('ancienne', 'OLD', 'Arrakeen', true);

    expect(permanentTeam([archived, ARK], 'Arrakeen')).toBe(ARK);
  });

  it('est l’équipe archivée, si elle est seule à porter ce nom', () => {
    const archived = team('ancienne', 'OLD', 'Arrakeen', true);

    expect(permanentTeam([archived], 'Arrakeen')).toBe(archived);
  });

  it('n’existe pas si aucune équipe ne porte ce nom', () => {
    expect(permanentTeam([ARK], 'Mystère')).toBeUndefined();
  });
});

describe('le texte d’une équipe dans une série', () => {
  it('est le tag d’une équipe permanente, écrite par son tag ou par son nom', () => {
    expect(['ark ', 'Arrakeen'].map((text) => tagOrText([ARK], text))).toEqual(['ARK', 'ARK']);
  });

  it('reste tel quel pour une autre équipe', () => {
    expect(tagOrText([ARK], 'Invités')).toBe('Invités');
  });
});
