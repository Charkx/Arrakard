import { normalizeAlias, tidyName } from './names.ts';
import { playersKnownAs, type DirectoryPlayer } from './resolve.ts';

/** La longueur maximale d'un pseudo, celle de la base. */
const NICKNAME_MAX_LENGTH = 80;

/** Ce que l'admin demande : le nouveau pseudo, et s'il accepte un homonyme. */
export interface RenameRequest {
  readonly nickname: string;
  readonly homonymAccepted: boolean;
}

/** Pourquoi un renommage est refusé. `homonym` : un autre joueur est déjà connu sous ce pseudo. */
export type RenameRefusal = 'empty' | 'too_long' | 'unchanged' | 'homonym';

export type RenamePlanResult =
  | {
      readonly ok: true;
      readonly nickname: string;
      /** L'ancien pseudo, normalisé : il devient un alias du joueur (ADR 0004). */
      readonly alias: string;
    }
  | { readonly ok: false; readonly reason: RenameRefusal };

/**
 * Renomme un joueur (ADR 0004) : le nouveau pseudo s'enregistre, l'ancien devient un alias.
 * Un homonyme est permis si l'admin l'accepte : un import peut ensuite hésiter entre les deux.
 */
export function planRename(
  player: { readonly playerId: string; readonly nickname: string },
  request: RenameRequest,
  directory: readonly DirectoryPlayer[],
): RenamePlanResult {
  const nickname = tidyName(request.nickname);
  // « ^^ » n'est fait que d'accents : il ne donnerait aucun alias reconnaissable.
  if (normalizeAlias(nickname) === '') return { ok: false, reason: 'empty' };
  if (nickname.length > NICKNAME_MAX_LENGTH) return { ok: false, reason: 'too_long' };
  if (nickname === player.nickname) return { ok: false, reason: 'unchanged' };
  const homonyms = playersKnownAs(nickname, directory).filter(
    (p) => p.playerId !== player.playerId,
  );
  if (homonyms.length > 0 && !request.homonymAccepted) return { ok: false, reason: 'homonym' };
  return { ok: true, nickname, alias: normalizeAlias(player.nickname) };
}
