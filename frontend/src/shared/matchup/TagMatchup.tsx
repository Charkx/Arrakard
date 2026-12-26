import { useI18n } from '../i18n/i18n.tsx';
import { TeamLink } from '../identity/TeamLink.tsx';
import type { ScheduledMatch } from '../scheduled-matches.ts';

/** L'affiche d'un match à venir en court, « PHA vs MAR » : chaque tag mène à son équipe. */
export function TagMatchup({ teams: [a, b] }: Pick<ScheduledMatch, 'teams'>) {
  const { t } = useI18n();
  return (
    <>
      <TeamLink teamId={a.id}>{a.tag}</TeamLink>
      {/* Le texte entre les deux tags, qui sont des liens. */}
      {t('edition.tags.versus', { a: '', b: '' })}
      <TeamLink teamId={b.id}>{b.tag}</TeamLink>
    </>
  );
}
