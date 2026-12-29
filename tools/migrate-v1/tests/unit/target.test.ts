import { inspect } from 'node:util';
import { LOCAL_DATABASE_URL } from '@arrakis/backend/infrastructure';
import { describe, expect, it } from 'vitest';
import { assertTargetAllowed, openDatabase } from '#src/target.ts';

describe('assertTargetAllowed', () => {
  it.each([
    LOCAL_DATABASE_URL,
    'postgresql://postgres:postgres@localhost:54322/postgres',
    'postgresql://postgres:postgres@[::1]:54322/postgres',
  ])('accepte la base locale %s', (url) => {
    expect(() => {
      assertTargetAllowed(url, false);
    }).not.toThrow();
  });

  it('refuse une base hébergée sans confirmation, en nommant son hôte', () => {
    const hosted = 'postgresql://postgres:secret@db.exemple.supabase.co:5432/postgres';

    expect(() => {
      assertTargetAllowed(hosted, false);
    }).toThrow('db.exemple.supabase.co');
  });

  it('ne recopie jamais le mot de passe dans le message de refus', () => {
    const hosted = 'postgresql://postgres:secret@db.exemple.supabase.co:5432/postgres';

    let message = '';
    try {
      assertTargetAllowed(hosted, false);
    } catch (refusal) {
      message = String(refusal);
    }

    expect(message).toContain('db.exemple.supabase.co');
    expect(message).not.toContain('secret');
  });

  it('accepte une base hébergée avec la confirmation explicite', () => {
    const hosted = 'postgresql://postgres:secret@db.exemple.supabase.co:5432/postgres';

    expect(() => {
      assertTargetAllowed(hosted, true);
    }).not.toThrow();
  });
});

describe('openDatabase', () => {
  it('nomme l’hôte de la base ouverte', () => {
    expect(openDatabase(LOCAL_DATABASE_URL).host).toBe('127.0.0.1');
  });

  it.each(['fauxpa#ss', 'faux%zz', 'faux/pass'])(
    'refuse une adresse au mot de passe mal encodé (%s), sans le citer',
    (password) => {
      const hosted = `postgresql://postgres:${password}@db.exemple.supabase.co:5432/postgres`;

      let failure: unknown;
      try {
        openDatabase(hosted);
      } catch (refusal) {
        failure = refusal;
      }

      expect(failure).toBeInstanceOf(Error);
      expect(inspect(failure)).toContain('mal écrite');
      expect(inspect(failure)).not.toContain('faux');
    },
  );
});
