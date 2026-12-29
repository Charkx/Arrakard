import { avatarHashOf } from '#application/index.ts';
import { describe, expect, it } from 'vitest';

const ACCOUNT = '900000000000000021';
const HASH = '0123456789abcdef0123456789abcdef';

describe('l’empreinte de la photo d’un compte Discord', () => {
  it.each([HASH, `a_${HASH}`])('se lit dans l’adresse donnée par la connexion (%s)', (hash) => {
    const url = `https://cdn.discordapp.com/avatars/${ACCOUNT}/${hash}.png`;

    expect(avatarHashOf(url, ACCOUNT)).toBe(hash);
  });

  it.each([
    ['aucune adresse', null],
    ['l’image par défaut de Discord', 'https://cdn.discordapp.com/embed/avatars/3.png'],
    ['la photo d’un autre compte', `https://cdn.discordapp.com/avatars/1/${HASH}.png`],
    ['un autre site', `https://exemple.test/avatars/${ACCOUNT}/${HASH}.png`],
    [
      'un site au nom trompeur',
      `https://cdn.discordapp.com.exemple.test/avatars/${ACCOUNT}/${HASH}.png`,
    ],
    ['une adresse sans chiffrement', `http://cdn.discordapp.com/avatars/${ACCOUNT}/${HASH}.png`],
    ['un chemin détourné', `https://cdn.discordapp.com/avatars/${ACCOUNT}/../../${HASH}.png`],
  ])('n’existe pas pour %s', (_case, url) => {
    expect(avatarHashOf(url, ACCOUNT)).toBeNull();
  });
});
