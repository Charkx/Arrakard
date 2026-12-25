import { describe, expect, it } from 'vitest';
import { channelLogin } from '#domain/index.ts';

describe('le nom d’une chaîne Twitch', () => {
  it.each([
    'arrakis_esport',
    '  Arrakis_Esport ',
    'https://www.twitch.tv/arrakis_esport',
    'http://twitch.tv/Arrakis_Esport/',
    'm.twitch.tv/arrakis_esport?referrer=raid',
  ])('se lit dans « %s », toujours en minuscules', (text) => {
    expect(channelLogin(text)).toBe('arrakis_esport');
  });

  it.each([
    ['un texte vide', ''],
    ['un nom avec un espace', 'arrakis esport'],
    ['un nom accentué', 'éclipse'],
    ['un nom de plus de 25 caractères', 'a'.repeat(26)],
    ['l’adresse d’un autre site', 'https://www.youtube.com/arrakis_esport'],
    ['un site qui se fait passer pour Twitch', 'https://twitch.tv.exemple.fr/arrakis_esport'],
    ['l’accueil de Twitch', 'https://www.twitch.tv/'],
    ['l’adresse d’une vidéo', 'https://www.twitch.tv/videos/123456'],
  ])('n’existe pas dans %s', (_case, text) => {
    expect(channelLogin(text)).toBeNull();
  });
});
