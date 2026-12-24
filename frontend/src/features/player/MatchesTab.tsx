import { Link } from 'react-router-dom';
import { ChampionIcon } from '../../shared/components/ChampionIcon.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';
import { Block } from '../../shared/layout/Block.tsx';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { byEdition, type PlayedMatch } from './player.ts';

/**
 * L'onglet Matchs : ceux de la saison active, puis les autres, qui ne comptent
 * pas dans la note. Les matchs arrivent du plus récent au plus ancien.
 */
export function MatchesTab({
  seasonName,
  matches,
}: {
  /** La saison active ; null s'il n'y en a pas. */
  readonly seasonName: string | null;
  readonly matches: readonly PlayedMatch[];
}) {
  const { t } = useI18n();
  if (matches.length === 0) {
    return (
      <Block>
        <p className="pp-message">{t('profile.matches.empty')}</p>
      </Block>
    );
  }
  const inSeason = matches.filter((m) => m.seasonScope === 'active');
  const others = matches.filter((m) => m.seasonScope !== 'active');

  return (
    <div className="pp-panel">
      {seasonName !== null && (
        <section aria-label={seasonName}>
          <SectionTitle>{seasonName}</SectionTitle>
          <Block>
            {inSeason.length > 0 ? (
              <Editions matches={inSeason} />
            ) : (
              <p className="pp-message">{t('profile.noGames')}</p>
            )}
          </Block>
        </section>
      )}
      {others.length > 0 && (
        <section aria-label={t('profile.matches.others')}>
          <SectionTitle>{t('profile.matches.others')}</SectionTitle>
          <Block>
            <p className="pp-message">{t('profile.matches.others.note')}</p>
            <Editions matches={others} />
          </Block>
        </section>
      )}
    </div>
  );
}

function Editions({ matches }: { readonly matches: readonly PlayedMatch[] }) {
  return (
    <ol className="pp-editions">
      {byEdition(matches).map((group) => (
        <li key={group.editionId} className="pp-edition">
          <Edition matches={group.matches} />
        </li>
      ))}
    </ol>
  );
}

/** Une édition : son nom, sa date, ce qui la met hors de la saison active, puis ses matchs. */
function Edition({ matches }: { readonly matches: readonly PlayedMatch[] }) {
  const { t, language } = useI18n();
  const [first] = matches;
  if (first === undefined) return null;
  const { editionId, editionName, editionDate, seasonScope } = first;
  const date = new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${editionDate}T00:00:00Z`));

  return (
    <>
      <div className="pp-edition-head">
        <Link to={`/event/${editionId}`}>{editionName}</Link>
        <span>
          {date}
          {seasonScope !== 'active' && ` · ${t(`profile.matches.${seasonScope}`)}`}
        </span>
      </div>
      <table className="pp-table" aria-label={editionName}>
        <thead className="sr-only">
          <tr>
            <th scope="col">{t('profile.col.match')}</th>
            <th scope="col">{t('profile.col.champion')}</th>
            <th scope="col">{t('lb.role')}</th>
            <th scope="col">{t('edition.col.kda')}</th>
            <th scope="col">{t('profile.col.result')}</th>
          </tr>
        </thead>
        <tbody>
          {matches.map((match) => (
            <Row key={match.matchId} match={match} />
          ))}
        </tbody>
      </table>
    </>
  );
}

function Row({ match }: { readonly match: PlayedMatch }) {
  const { t } = useI18n();
  const number = t('profile.match', { n: match.matchNumber });
  return (
    <tr>
      <td className="pp-match-number">
        {match.matchday === null
          ? number
          : `${t('profile.matchday', { n: match.matchday })} · ${number}`}
      </td>
      <td>
        <span className="pp-champion">
          <ChampionIcon champion={match.champion} />
          <span className="pp-champion-name">{match.champion}</span>
        </span>
      </td>
      <td className="pp-match-role">{match.role}</td>
      <td>
        {match.kills}/{match.deaths}/{match.assists}
      </td>
      <td className={match.result === 'win' ? 'pp-up' : 'pp-down'}>
        {t(match.result === 'win' ? 'match.win' : 'match.loss')}
      </td>
    </tr>
  );
}
