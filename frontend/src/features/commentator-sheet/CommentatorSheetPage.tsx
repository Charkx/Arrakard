import { commentatorSheet } from '@arrakis/backend/domain';
import { useParams } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import type { TeamWithColor } from '../../shared/identity/team-colors.ts';
import { TeamCrest } from '../../shared/identity/TeamCrest.tsx';
import { TeamLink } from '../../shared/identity/TeamLink.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { NotFound } from '../../shared/layout/NotFound.tsx';
import { Trail } from '../../shared/layout/Trail.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import { withChampionNames, type CommentatorSheetData } from './commentator-sheet.ts';
import { Duels } from './Duels.tsx';
import { PastSeriesList } from './PastSeriesList.tsx';
import { TalkingPoints } from './TalkingPoints.tsx';
import './commentator-sheet.css';

/** L'adresse de la fiche tient en un seul texte : `useLoaded` relit quand il change. */
const loadSheet = (source: DataSource, address: string): Promise<CommentatorSheetData | null> => {
  const [editionId = '', teamA = '', teamB = ''] = address.split('/');
  return source.loadCommentatorSheet(editionId, teamA, teamB);
};

/** La fiche de match (cas d'usage V13), au design de la maquette V2. */
export function CommentatorSheetPage() {
  const { t } = useI18n();
  const { id = '', teamA = '', teamB = '' } = useParams();
  const loaded = useLoaded(loadSheet, [id, teamA, teamB].join('/'));
  const names = loaded.status === 'ready' && loaded.data?.teams.map(({ team }) => team.name);
  usePageTitle(
    names
      ? t('sheet.documentTitle', { teamA: names[0] ?? '', teamB: names[1] ?? '' })
      : t(loaded.status === 'ready' ? 'sheet.notFound' : 'sheet.title'),
  );

  return (
    <LoadArea
      className="lb-page cs-page"
      status={loaded.status}
      error={t('sheet.error')}
      onRetry={loaded.retry}
      header={
        loaded.status !== 'ready' && (
          <header>
            <Trail
              parent={{ to: '/events', label: t('nav.editions') }}
              current={t('sheet.title')}
            />
            <h1 className="page-title">{t('sheet.title')}</h1>
          </header>
        )
      }
      loading={<EmptyBlock size="large" />}
    >
      {loaded.status === 'ready' &&
        (loaded.data === null ? (
          <NotFound
            title={t('sheet.notFound')}
            message={t('sheet.notFound.message')}
            back={t('edition.toLeaderboard')}
          />
        ) : (
          <Sheet data={loaded.data} />
        ))}
    </LoadArea>
  );
}

function Sheet({ data }: { readonly data: CommentatorSheetData }) {
  const [a, b] = data.teams;
  const teams = [a.team, b.team] as const;
  const sheet = commentatorSheet(withChampionNames(a), withChampionNames(b));
  return (
    <>
      <Header data={data} />
      <div className="cs-columns">
        <Block>
          <Duels sheet={sheet} teams={teams} cardsUnread={data.cardsUnread} />
        </Block>
        <Block>
          <TalkingPoints anecdotes={sheet.anecdotes} teams={teams} cardsUnread={data.cardsUnread} />
          <PastSeriesList headToHead={sheet.headToHead} teams={teams} unread={data.matchesUnread} />
        </Block>
      </div>
    </>
  );
}

function Header({ data: { edition, matchday, teams } }: { readonly data: CommentatorSheetData }) {
  const { t } = useI18n();
  const about = [matchday !== null && t('edition.matchday.short', { n: matchday }), edition.name];
  return (
    <header>
      <Trail
        grandparent={{ to: '/events', label: t('nav.editions') }}
        parent={{ to: `/event/${edition.editionId}`, label: edition.name }}
        current={t('sheet.title')}
      />
      {/* Dans un bloc, contrairement aux autres en-têtes : c'est ce que montre la capture. */}
      <Block>
        <p className="cs-about">{t('sheet.about', { match: about.filter(Boolean).join(' · ') })}</p>
        <h1 className="cs-teams">
          <Team team={teams[0].team} /> <span className="cs-versus">{t('sheet.versus')}</span>{' '}
          <Team team={teams[1].team} />
        </h1>
      </Block>
    </header>
  );
}

function Team({ team: { id, tag, name, color, archived } }: { readonly team: TeamWithColor }) {
  const { t } = useI18n();
  return (
    <span className="cs-team">
      {/* L'écu répète le nom : un lecteur d'écran l'ignore. */}
      <span aria-hidden="true">
        <TeamCrest teamTag={tag} color={color ?? undefined} teamId={id} />
      </span>
      <span className="cs-team-name">
        <TeamLink teamId={id}>{name}</TeamLink>
        {archived && <span className="cs-archived">{t('team.archived')}</span>}
      </span>
    </span>
  );
}
