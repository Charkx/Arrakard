import { useId, useState, type ReactNode } from 'react';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { Button } from '../../shared/components/Button.tsx';
import { formulaName } from '../../shared/formula.ts';
import { useDateText } from '../../shared/i18n/date-text.ts';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { EmptyState } from '../../shared/layout/EmptyState.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import { Trail } from '../../shared/layout/Trail.tsx';
import { usePageTitle } from '../../shared/page-title.ts';
import { byImpact } from '../../shared/rating-shifts/rating-shifts.ts';
import { ShiftList } from '../../shared/rating-shifts/ShiftList.tsx';
import { todayInParis } from '../../shared/today.ts';
import { findPlayers, mostAffected, type PublishedPatchNote } from './patch-notes.ts';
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
  const origin = { formula: formulaName(0) };
  if (patchNotes.length === 0) {
    return <EmptyState title={t('patch.none')}>{t('patch.none.message', origin)}</EmptyState>;
  }
  return (
    <div className="patch-notes">
      {patchNotes.map((note) => (
        <Entry key={note.patchNoteId} formula={formulaName(note.formulaNumber)}>
          <PatchNoteText note={note} />
          <Shifts note={note} />
        </Entry>
      ))}
      {/* La base ne sait ni quand ni pourquoi elle est entrée en vigueur : on ne l'invente pas. */}
      <Entry formula={origin.formula}>
        <h2>{t('patch.origin')}</h2>
        <p className="patch-text">{t('patch.origin.text')}</p>
      </Entry>
    </div>
  );
}

/** Une formule : son numéro à gauche, ce qu'on en dit à droite. */
function Entry({ formula, children }: { readonly formula: string; readonly children: ReactNode }) {
  return (
    <article>
      <Block>
        <div className="patch-entry">
          <p className="patch-formula">{formula}</p>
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
          <Button
            variant="text"
            onClick={() => {
              setEveryone(!everyone);
            }}
          >
            {everyone ? t('patch.showAffected') : t('patch.showEveryone', { n: shifts.length })}
          </Button>
        )}
      </div>
      {/* Toujours là : un lecteur d'écran n'annonce que ce qui change dans une zone connue. */}
      <p className="patch-found" aria-live="polite">
        {searching &&
          (found === 0 ? t('patch.notFound') : t(`patch.found.${form(found)}`, { n: found }))}
      </p>
      {!searching && found === 0 && <p className="patch-text">{t('patch.nothingMoves')}</p>}
      {found > 0 && <ShiftList shifts={shown} labelledBy={title} />}
    </section>
  );
}
