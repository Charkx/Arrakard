import { describe, expect, it } from 'vitest';
import { liveInOrder } from '#domain/stream/live.ts';

describe('les chaînes suivies en direct', () => {
  it('sont dans l’ordre de la liste, pas dans celui de Twitch', () => {
    const live = [
      { channel: 'trois', title: 'Troisième' },
      { channel: 'deux', title: 'Deuxième' },
    ];

    expect(liveInOrder(['un', 'deux', 'trois'], live)).toEqual([
      { channel: 'deux', title: 'Deuxième' },
      { channel: 'trois', title: 'Troisième' },
    ]);
  });

  it('manquent quand personne ne diffuse', () => {
    expect(liveInOrder(['un', 'deux'], [])).toEqual([]);
  });

  it('ne comptent jamais une chaîne que l’organisation ne suit pas', () => {
    expect(liveInOrder(['un'], [{ channel: 'inconnue', title: 'Autre' }])).toEqual([]);
  });
});
