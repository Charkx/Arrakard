import { describe, expect, it } from 'vitest';
import type { DirectoryPlayer } from '#domain/identity/resolve.ts';
import { planRename } from '#domain/identity/rename.ts';

const aPlayer = (playerId: string, ...aliases: string[]): DirectoryPlayer => ({
  playerId,
  aliases,
  teamTag: null,
  archived: false,
});

const ZEPHYR = { playerId: 'zephyr', nickname: 'Zéphyr' };
const DIRECTORY = [aPlayer('zephyr', 'Zéphyr', 'zef'), aPlayer('brise', 'Brise', 'petite brise')];

const rename = (nickname: string, homonymAccepted = false) =>
  planRename(ZEPHYR, { nickname, homonymAccepted }, DIRECTORY);

describe('planRename', () => {
  it('donne le nouveau pseudo, et garde l’ancien comme alias', () => {
    expect(rename('Mistral')).toEqual({ ok: true, nickname: 'Mistral', alias: 'zephyr' });
  });

  it('retire les espaces superflus du nouveau pseudo', () => {
    expect(rename('  Grand   Mistral ')).toMatchObject({ ok: true, nickname: 'Grand Mistral' });
  });

  it('refuse un pseudo vide', () => {
    expect(rename('   ')).toEqual({ ok: false, reason: 'empty' });
  });

  it('refuse un pseudo fait seulement d’accents, qu’aucun import ne reconnaîtrait', () => {
    expect(rename('^^')).toEqual({ ok: false, reason: 'empty' });
  });

  it('accepte 80 caractères, pas un de plus', () => {
    expect(rename('a'.repeat(80)).ok).toBe(true);
    expect(rename('a'.repeat(81))).toEqual({ ok: false, reason: 'too_long' });
  });

  it('refuse le pseudo que le joueur porte déjà', () => {
    expect(rename(' Zéphyr ')).toEqual({ ok: false, reason: 'unchanged' });
  });

  it('signale un autre joueur qui porte ce pseudo, quelle que soit la graphie', () => {
    expect(rename('BRISÉ')).toEqual({ ok: false, reason: 'homonym' });
  });

  it('signale un autre joueur connu sous ce pseudo par un alias', () => {
    expect(rename('Petite Brise')).toEqual({ ok: false, reason: 'homonym' });
  });

  it('laisse passer un homonyme que l’admin accepte', () => {
    expect(rename('Brise', true)).toMatchObject({ ok: true, nickname: 'Brise' });
  });

  it('revient sans confirmation à un ancien pseudo du joueur', () => {
    expect(rename('Zef')).toEqual({ ok: true, nickname: 'Zef', alias: 'zephyr' });
  });
});
