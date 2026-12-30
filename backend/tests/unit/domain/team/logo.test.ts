import { describe, expect, it } from 'vitest';
import { MAX_LOGO_BYTES, readLogo } from '#domain/index.ts';
import { anImage } from '#support/images.ts';

const text = (value: string) => new TextEncoder().encode(value);

describe('lire le logo d’une équipe', () => {
  it.each(['png', 'jpeg', 'webp'] as const)('reconnaît une image %s à ses octets', (type) => {
    expect(readLogo(anImage(type))).toEqual({ type });
  });

  it.each([
    ['un SVG, qui peut contenir du code', text('<svg xmlns="http://www.w3.org/2000/svg"/>')],
    ['une page web', text('<!doctype html><script>alert(1)</script>')],
    ['un GIF', text('GIF89a……')],
    ['un son, qui commence comme un WebP', text('RIFF0000WAVE')],
    ['un fichier vide', new Uint8Array()],
  ])('refuse %s', (_case, image) => {
    expect(readLogo(image)).toEqual({ problem: 'notAnImage' });
  });

  it('accepte 512 Kio, et pas un octet de plus', () => {
    expect(MAX_LOGO_BYTES).toBe(524_288);
    expect(readLogo(anImage('png', 524_288))).toEqual({ type: 'png' });
    expect(readLogo(anImage('png', 524_289))).toEqual({ problem: 'tooHeavy' });
  });
});
