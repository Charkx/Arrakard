import type { ImageType } from '#domain/index.ts';

const SIGNATURES: Readonly<Record<ImageType, readonly number[]>> = {
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  jpeg: [0xff, 0xd8, 0xff, 0xe0],
  // « RIFF », une taille, « WEBP ».
  webp: [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50],
};

/** Les octets d'une image de ce type et de ce poids. `fill` en fait une autre image. */
export function anImage(type: ImageType, size = 32, fill = 0): Uint8Array<ArrayBuffer> {
  const image = new Uint8Array(size).fill(fill);
  image.set(SIGNATURES[type]);
  return image;
}
