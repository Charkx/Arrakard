import { useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { formulaName } from '../../shared/formula.ts';
import { useDateText } from '../../shared/i18n/date-text.ts';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { PlayerAvatar } from '../../shared/identity/PlayerAvatar.tsx';
import { PlayerName } from '../../shared/identity/PlayerName.tsx';
import { TierLabel } from '../../shared/identity/TierLabel.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { EmptyState } from '../../shared/layout/EmptyState.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { Trail } from '../../shared/layout/Trail.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import { todayInParis } from '../../shared/today.ts';
import {
  byImpact,
  findPlayers,
  gapOf,
  mostAffected,
  type PlayerShift,
  type PublishedPatchNote,
} from './patch-notes.ts';
import './patch-notes.css';

const loadPatchNotes = (source: DataSource) => source.loadPatchNotes();

/** Les notes de patch : ce que chaque formule a changé, et pour qui (cas d'usage V14). */
export function PatchNotesPage() {
  const { t } = useI18n();
  const loaded = useLoaded(loadPatchNotes, null);
  usePageTitle(t('patch.title'));

  return (
    <LoadArea
      status={loaded.status}
      error={t('patch.error')}
      onRetry={loaded.retry}
      header={
        <>
          <Trail parent={{ to: '/', label: t('nav.hub') }} current={t('patch.title')} />
          <header>
            <h1 className="page-title">{t('patch.title')}</h1>
            <p className="patch-intro">{t('patch.intro')}</p>
          </header>
        </>
      }
      loading={<EmptyBlock size="large" />}
    >
      {loaded.status === 'ready' && <PatchNotes patchNotes={loaded.data} />}
    </LoadArea>
  );
}

function PatchNotes({ patchNotes }: { readonly patchNotes: readonly PublishedPatchNote[] }) {
  const { t } = useI18n();
  const origin = { version: formulaName(0) };
  if (patchNotes.length === 0) {
    return <EmptyState title={t('patch.none')}>{t('patch.none.message', origin)}</EmptyState>;
  }
  return (
    <div className="patch-notes">
      {patchNotes.map((note) => (
        <Entry key={note.patchNoteId} version={formulaName(note.formulaNumber)}>
          <PatchNoteText note={note} />
          <Shifts note={note} />
        </Entry>
      ))}
      {/* La base ne sait ni quand ni pourquoi elle est entrée en vigueur : on ne l'invente pas. */}
      <Entry version={origin.version}>
        <h2>{t('patch.origin')}</h2>
        <p className="patch-text">{t('patch.origin.text')}</p>
      </Entry>
    </div>
  );
}

/** Une version de la formule : son numéro à gauche, ce qu'on en dit à droite. */
function Entry({ version, children }: { readonly version: string; readonly children: ReactNode }) {
  return (
    <article>
      <Block>
        <div className="patch-entry">
          <p className="patch-version">{version}</p>
          <div className="patch-body">{children}</div>
        </div>
      </Block>
    </article>
  );
}

/** Le texte d'un admin, écrit dans une seule langue et montré tel quel (ADR 0018). */
function PatchNoteText({ note }: { readonly note: PublishedPatchNote }) {
  const { t } = useI18n();
  const dateText = useDateText(todayInParis());
  return (
    <>
      <p className="patch-label">
        <time dateTime={note.publishedAt}>
          {dateText(todayInParis(new Date(note.publishedAt)), {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}
        </time>
      </p>
      <h2>{note.title}</h2>
      <p className="patch-text">{note.reason}</p>
      <dl className="patch-change">
        <div>
          <dt className="patch-label">{t('patch.before')}</dt>
          <dd>{note.changeBefore}</dd>
        </div>
        <div>
          <dt className="patch-label">{t('patch.after')}</dt>
          <dd>{note.changeAfter}</dd>
        </div>
      </dl>
    </>
  );
}

/** Les plus touchés d'abord ; la recherche et le bouton donnent accès à tous les joueurs notés. */
function Shifts({ note }: { readonly note: PublishedPatchNote }) {
  const { t } = useI18n();
  const form = usePluralForm();
  const title = useId();
  const [search, setSearch] = useState('');
  const [everyone, setEveryone] = useState(false);
  const { shifts } = note;

  if (shifts.length === 0) {
    return (
      <p className="patch-label">
        {t(note.betweenSeasons ? 'patch.betweenSeasons' : 'patch.nobodyRated')}
      </p>
    );
  }

  const searching = search.trim() !== '';
  const affected = mostAffected(shifts);
  const shown = searching ? findPlayers(shifts, search) : everyone ? byImpact(shifts) : affected;
  const found = shown.length;

  return (
    <section aria-labelledby={title}>
      <h3 id={title}>{t(searching || everyone ? 'patch.everyone' : 'patch.mostAffected')}</h3>
      <div className="patch-tools">
        <input
          type="search"
          placeholder={t('patch.search')}
          aria-label={`${t('patch.search')} (${formulaName(note.formulaNumber)})`}
          value={search}
          onChange={({ target }) => {
            setSearch(target.value);
          }}
        />
        {!searching && affected.length < shifts.length && (
          <button
            type="button"
            onClick={() => {
              setEveryone(!everyone);
            }}
          >
            {everyone ? t('patch.showAffected') : t('patch.showEveryone', { n: shifts.length })}
          </button>
        )}
      </div>
      {/* Toujours là : un lecteur d'écran n'annonce que ce qui change dans une zone connue. */}
      <p className="patch-found" aria-live="polite">
        {searching &&
          (found === 0 ? t('patch.notFound') : t(`patch.found.${form(found)}`, { n: found }))}
      </p>
      {!searching && found === 0 && <p className="patch-text">{t('patch.nothingMoves')}</p>}
      {found > 0 && (
        <ul className="patch-shifts" aria-labelledby={title}>
          {shown.map((shift) => (
            <ShiftRow key={shift.playerId} shift={shift} />
          ))}
        </ul>
      )}
    </section>
  );
}

function ShiftRow({ shift }: { readonly shift: PlayerShift }) {
  const { t } = useI18n();
  const { playerId, nickname, teamTag, ratingBefore, ratingAfter, tierBefore, tierAfter } = shift;
  const role = t(`lb.role.${shift.role}`);
  const gap = gapOf(shift);
  const newTier = gap !== null && tierAfter !== tierBefore ? tierAfter : null;
  return (
    <li>
      <PlayerAvatar nickname={nickname} tier={tierAfter} />
      <div className="patch-player">
        <PlayerName nickname={nickname}>
          <Link to={`/player/${playerId}`}>{nickname}</Link>
        </PlayerName>
        <span className="patch-label">{teamTag === null ? role : `${role} · ${teamTag}`}</span>
      </div>
      <div className="patch-ratings">
        <span className="patch-gap">
          <Rating when={t('patch.before')} rating={ratingBefore} className="patch-old" />
          <span aria-hidden="true">→</span>
          <Rating when={t('patch.after')} rating={ratingAfter} className="patch-new" />
          {gap !== null && <Gap gap={gap} />}
        </span>
        {newTier !== null && (
          <span>
            <span className="sr-only">{t('patch.newTier')} </span>
            <TierLabel tier={newTier} />
          </span>
        )}
      </div>
    </li>
  );
}

function Rating({
  when,
  rating,
  className,
}: {
  readonly when: string;
  readonly rating: number | null;
  readonly className: string;
}) {
  const { t } = useI18n();
  return (
    <span>
      <span className="sr-only">{when} </span>
      <span className={rating === null ? 'patch-unrated' : className}>
        {rating ?? t('patch.unrated')}
      </span>
    </span>
  );
}

/** L'écart signé et coloré ; un tiret quand la note ne bouge pas. */
function Gap({ gap }: { readonly gap: number }) {
  if (gap === 0) return <span className="patch-still">–</span>;
  return (
    <strong className={gap > 0 ? 'patch-up' : 'patch-down'}>
      {gap > 0 ? '+' : ''}
      {gap}
    </strong>
  );
}
