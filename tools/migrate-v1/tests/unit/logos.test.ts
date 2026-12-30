import { describe, expect, it } from 'vitest';
import { formatLogos, planLogo, storageUrlOf } from '#src/logos.ts';

/** Des images inventées : leurs premiers octets suffisent à dire leur type. */
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAAA';
const TEAM = { id: 't-1', tag: 'PHA', name: 'Les Phares', logo_url: PNG, logo_file: null };

describe('ce que la reprise fait d’un logo de la v1', () => {
  it('reprend une image, d’après ses octets', () => {
    const plan = planLogo(TEAM);

    expect(plan).toMatchObject({ kind: 'move', type: 'png' });
    expect(plan.kind === 'move' && [...plan.image.subarray(0, 4)]).toEqual([
      0x89, 0x50, 0x4e, 0x47,
    ]);
  });

  it('ne croit pas le type annoncé', () => {
    expect(planLogo({ ...TEAM, logo_url: PNG.replace('png', 'webp') })).toMatchObject({
      type: 'png',
    });
  });

  it('laisse une équipe sans logo', () => {
    expect(planLogo({ ...TEAM, logo_url: null })).toEqual({ kind: 'none' });
    expect(planLogo({ ...TEAM, logo_url: '' })).toEqual({ kind: 'none' });
  });

  it('garde le logo que l’équipe porte déjà, repris ou envoyé par un admin', () => {
    const logo_file = 't-1/a.webp';
    expect(planLogo({ ...TEAM, logo_file })).toEqual({ kind: 'kept' });
    expect(planLogo({ ...TEAM, logo_file, logo_url: null })).toEqual({ kind: 'kept' });
  });

  it.each([
    ['un SVG', `data:image/svg+xml;base64,${btoa('<svg/>')}`, 'notAnImage'],
    ['un SVG écrit en clair', 'data:image/svg+xml;utf8,<svg/>', 'notAnImage'],
    ['une adresse extérieure', 'https://exemple.test/logo.png', 'notAnImage'],
    ['du base64 abîmé', 'data:image/png;base64,***', 'notAnImage'],
    ['une image trop lourde', PNG + 'A'.repeat(800_000), 'tooHeavy'],
  ])('ne reprend pas %s', (_case, logo_url, problem) => {
    expect(planLogo({ ...TEAM, logo_url })).toEqual({ kind: 'refused', problem });
  });
});

describe('le stockage où déposer les logos', () => {
  it('est celui du projet dont on donne la base', () => {
    expect(
      storageUrlOf('postgresql://postgres.abcdefghijklmnopqrst:secret@aws-0.pooler.supabase.com/x'),
    ).toBe('https://abcdefghijklmnopqrst.supabase.co');
  });

  it.each(['postgresql://postgres:postgres@127.0.0.1:54322/postgres', 'pas une adresse'])(
    'est inconnu pour %s',
    (url) => {
      expect(storageUrlOf(url)).toBeNull();
    },
  );
});

describe('le résultat de la reprise', () => {
  const result = (tag: string, kind: 'move' | 'kept' | 'none') => ({ tag, name: tag, kind });

  it('nomme les équipes reprises et celles à refaire à la main', () => {
    const text = formatLogos(
      [
        result('PHA', 'move'),
        result('MAR', 'kept'),
        result('GGL', 'none'),
        { tag: 'VNT', name: 'Vent du Sud', kind: 'refused', problem: 'notAnImage' },
      ],
      { written: false },
    );

    expect(text).toContain('1 logo(s) à reprendre : PHA');
    expect(text).toContain('1 équipe(s) ont déjà leur logo : MAR');
    expect(text).toContain('1 équipe(s) sans logo.');
    expect(text).toContain('VNT · Vent du Sud : ce n’est pas une image PNG, JPEG ou WebP');
  });

  it('dit « repris » une fois l’écriture faite', () => {
    const text = formatLogos([result('PHA', 'move')], { written: true });

    expect(text).toContain('1 logo(s) repris : PHA');
    expect(text).not.toContain('à reprendre');
  });

  it('dit qu’il n’y a rien à faire quand tout est repris', () => {
    expect(formatLogos([result('GGL', 'none')], { written: true })).toContain('Rien à reprendre.');
  });
});
