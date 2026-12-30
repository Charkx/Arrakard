/** Les types d'image qu'un logo peut avoir. Pas de SVG : il peut contenir du code. */
export type ImageType = 'png' | 'jpeg' | 'webp';

/** Très au-dessus d'un logo cadré par le site : plus lourd, chaque page le paierait. */
export const MAX_LOGO_BYTES = 512 * 1024;

/** Le type d'une image, ou pourquoi elle ne peut pas servir de logo. */
export type LogoReading =
  { readonly type: ImageType } | { readonly problem: 'tooHeavy' | 'notAnImage' };

/** Juge un logo sur ses octets : un nom de fichier ou un type annoncé ne prouvent rien (ADR 0079). */
export function readLogo(image: Uint8Array): LogoReading {
  if (image.length > MAX_LOGO_BYTES) return { problem: 'tooHeavy' };
  const type = imageTypeOf(image);
  return type === null ? { problem: 'notAnImage' } : { type };
}

/** Le type d'une image d'après ses premiers octets ; null si on ne l'accepte pas. */
export function imageTypeOf(image: Uint8Array): ImageType | null {
  const start = String.fromCharCode(...image.subarray(0, 12));
  if (start.startsWith('\x89PNG\r\n\x1a\n')) return 'png';
  if (start.startsWith('\xff\xd8\xff')) return 'jpeg';
  if (start.startsWith('RIFF') && start.endsWith('WEBP')) return 'webp';
  return null;
}
