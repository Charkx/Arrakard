import { useI18n } from '../i18n/i18n.tsx';
import './matchup.css';

/** Sous une affiche : sa place dans l'édition (« Finale »), puis ses MVP. */
export function MatchupNote({
  about,
  games,
}: {
  readonly about: string | null;
  readonly games: readonly { readonly mvp: string | null }[];
}) {
  const { t } = useI18n();
  // Chaque manche de la finale a son MVP : le même joueur n'est nommé qu'une fois.
  const mvps = [...new Set(games.flatMap((game) => game.mvp ?? []))];
  return (
    <span className="ak-matchup-note">
      {about}
      {about !== null && mvps.length > 0 && <span className="ak-note-separator"> · </span>}
      {mvps.length > 0 && (
        <span>
          {t('edition.mvp')} <strong>{mvps.join(', ')}</strong>
        </span>
      )}
    </span>
  );
}
