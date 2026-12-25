import { describe, expect, it } from 'vitest';
import { firstLive } from '#domain/stream/live.ts';

describe('la chaîne que montre l’accueil', () => {
  it('est la première en direct dans l’ordre de la liste, pas dans celui de Twitch', () => {
    const live = [
      { channel: 'trois', title: 'Troisième' },
      { channel: 'deux', title: 'Deuxième' },
    ];

    expect(firstLive(['un', 'deux', 'trois'], live)).toEqual({
      channel: 'deux',
      title: 'Deuxième',
    });
  });

  it('n’existe pas quand personne ne diffuse', () => {
    expect(firstLive(['un', 'deux'], [])).toBeNull();
  });

  it('n’est jamais une chaîne que l’organisation ne suit pas', () => {
    expect(firstLive(['un'], [{ channel: 'inconnue', title: 'Autre' }])).toBeNull();
  });
});
