import { readLogo, type ImageType, type LogoProblem } from '@arrakis/backend/domain';

/** Une équipe de la v2, avec le logo recopié de la v1 (`logo_url`) et le sien (`logo_file`). */
export interface TeamWithV1Logo {
  readonly id: string;
  readonly tag: string;
  readonly name: string;
  readonly logo_url: string | null;
  readonly logo_file: string | null;
}

/** Ce que la reprise fait du logo d'une équipe. */
export type LogoPlan =
  | {
      readonly kind: 'move';
      readonly image: Uint8Array<ArrayBuffer>;
      readonly type: ImageType;
    }
  /** Elle en porte déjà un, repris ou envoyé par un admin. */
  | { readonly kind: 'kept' }
  | { readonly kind: 'none' }
  | { readonly kind: 'refused'; readonly problem: LogoProblem };

/** Décide du logo d'une équipe, avec la même règle que l'envoi par un admin (ADR 0079). */
export function planLogo({ logo_url, logo_file }: Omit<TeamWithV1Logo, 'id'>): LogoPlan {
  if (logo_file !== null) return { kind: 'kept' };
  if (!logo_url) return { kind: 'none' };
  const image = imageIn(logo_url);
  if (image === null) return { kind: 'refused', problem: 'notAnImage' };
  const reading = readLogo(image);
  return 'problem' in reading
    ? { kind: 'refused', problem: reading.problem }
    : { kind: 'move', image, type: reading.type };
}

/** Les octets d'une image encodée dans son adresse ; null si ce n'en est pas une. */
function imageIn(url: string): Uint8Array<ArrayBuffer> | null {
  const encoded = /^data:image\/[\w.+-]+;base64,([A-Za-z0-9+/]+=*)$/.exec(url)?.[1];
  return encoded === undefined ? null : Uint8Array.from(Buffer.from(encoded, 'base64'));
}

/**
 * L'adresse du projet Supabase de cette base, lue dans l'adresse « Session pooler » : les images
 * vont ainsi toujours dans le projet dont on change les équipes. Null pour une autre adresse.
 */
export function storageUrlOf(databaseUrl: string): string | null {
  const project = /^postgres(?:ql)?:\/\/postgres\.([a-z]{20}):/.exec(databaseUrl)?.[1];
  return project === undefined ? null : `https://${project}.supabase.co`;
}

/** Ce qu'est devenu le logo d'une équipe. */
export type LogoResult = Pick<TeamWithV1Logo, 'tag' | 'name'> &
  (
    | { readonly kind: 'move' | 'kept' | 'none' }
    | { readonly kind: 'refused'; readonly problem: LogoProblem }
  );

const REFUSALS: Readonly<Record<LogoProblem, string>> = {
  tooHeavy: 'plus de 512 Kio',
  notAnImage: 'ce n’est pas une image PNG, JPEG ou WebP',
};

/** Le résultat de la commande, en texte. */
export function formatLogos(
  results: readonly LogoResult[],
  { written }: { readonly written: boolean },
): string {
  const tags = (kind: LogoResult['kind']) =>
    results.filter((result) => result.kind === kind).map(({ tag }) => tag);
  const moved = tags('move');
  const kept = tags('kept');
  const refused = results.filter((result) => result.kind === 'refused');
  return [
    moved.length === 0
      ? 'Rien à reprendre.'
      : `${String(moved.length)} logo(s) ${written ? 'repris' : 'à reprendre'} : ${moved.join(', ')}`,
    ...(kept.length === 0
      ? []
      : [`${String(kept.length)} équipe(s) ont déjà leur logo : ${kept.join(', ')}`]),
    `${String(tags('none').length)} équipe(s) sans logo.`,
    ...(refused.length === 0
      ? []
      : [
          `${String(refused.length)} logo(s) à envoyer à la main, depuis l’espace admin :`,
          ...refused.map(({ tag, name, problem }) => `  - ${tag} · ${name} : ${REFUSALS[problem]}`),
        ]),
  ].join('\n');
}
