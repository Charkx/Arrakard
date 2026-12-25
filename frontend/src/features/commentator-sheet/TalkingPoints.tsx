import type { Anecdote } from '@arrakis/backend/domain';
import { useEffect, useRef } from 'react';
import { useCopy } from '../../shared/copy.ts';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { kdaText } from './kda-text.ts';
import { Sentence, withoutMarks } from './Sentence.tsx';

/** Les anecdotes en phrases, à lire telles quelles ou à copier. */
export function TalkingPoints({
  anecdotes,
  teams,
  cardsUnread,
}: {
  readonly anecdotes: readonly Anecdote[];
  readonly teams: readonly [TeamWithColor, TeamWithColor];
  readonly cardsUnread: boolean;
}) {
  const { t } = useI18n();
  const write = useAnecdoteText(teams);
  const sentences = anecdotes.map(write);
  const { result, copy } = useCopy(sentences.map(withoutMarks).join('\n'));
  const list = useRef<HTMLOListElement>(null);

  // À chaque refus, les phrases sont sélectionnées : il ne reste qu'à les copier à la main.
  useEffect(() => {
    if (result?.copied === false && list.current) getSelection()?.selectAllChildren(list.current);
  }, [result]);

  return (
    <section aria-label={t('sheet.talk')}>
      <SectionTitle
        action={
          sentences.length > 0 && (
            <button type="button" className="cs-copy" onClick={copy}>
              {t('sheet.copy')}
            </button>
          )
        }
      >
        {t('sheet.talk')}
      </SectionTitle>
      <p className="cs-copy-news" aria-live="polite">
        {result && (
          // Un texte neuf à chaque essai : un lecteur d'écran le relit.
          <span key={result.attempt}>
            {t(result.copied ? 'sheet.copy.done' : 'sheet.copy.failed')}
          </span>
        )}
      </p>
      {sentences.length === 0 ? (
        <p className="cs-note">{t(cardsUnread ? 'sheet.talk.unread' : 'sheet.talk.none')}</p>
      ) : (
        <ol className="cs-talk" ref={list}>
          {sentences.map((sentence) => (
            <li key={sentence}>
              <Sentence text={sentence} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** La phrase de chaque sorte d'anecdote, dans la langue affichée. */
function useAnecdoteText([teamA, teamB]: readonly [TeamWithColor, TeamWithColor]) {
  const { t, language } = useI18n();
  const pluralForm = usePluralForm();
  return (anecdote: Anecdote): string => {
    switch (anecdote.kind) {
      case 'eventMvps':
        return t(`sheet.talk.eventMvps.${pluralForm(anecdote.titles)}`, {
          name: anecdote.nickname,
          n: anecdote.titles,
        });
      case 'rise':
        return t('sheet.talk.rise', { name: anecdote.nickname, n: anecdote.points });
      case 'closestDuel': {
        const [a, b] = anecdote.sides;
        return t('sheet.talk.closestDuel', {
          role: t(`lb.role.${anecdote.role}`),
          nameA: a.nickname,
          ratingA: a.rating,
          nameB: b.nickname,
          ratingB: b.rating,
        });
      }
      case 'kda':
        return t('sheet.talk.kda', {
          name: anecdote.nickname,
          kda: kdaText(anecdote.kda, language),
        });
      case 'averageRatings':
        return t('sheet.talk.averageRatings', {
          teamA: teamA.name,
          ratingA: anecdote.ratings[0],
          teamB: teamB.name,
          ratingB: anecdote.ratings[1],
        });
    }
  };
}
