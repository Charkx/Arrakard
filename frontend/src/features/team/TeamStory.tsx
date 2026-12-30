import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { leaderOf, type LeagueTableRow } from '../../shared/league-table.ts';
import { nextScheduledMatch, useKickoffText } from '../../shared/scheduled-matches.ts';
import type { TeamPageData } from './team.ts';

/** L'équipe en une phrase : ses titres, sa place dans la ligue en cours, puis sa prochaine série. */
export function TeamStory({
  team: { teamId, league, archived },
  titles,
  table,
}: {
  readonly team: TeamPageData;
  readonly titles: readonly string[];
  /** Le classement de sa ligue en cours ; vide sans ligue. */
  readonly table: readonly LeagueTableRow[];
}) {
  const { t } = useI18n();
  const form = usePluralForm();
  const kickoffText = useKickoffText();
  const row = table.find(({ permanent }) => permanent?.id === teamId);
  const standing =
    league === null || row === undefined || row.wins + row.losses === 0
      ? null
      : t(`team.story.${placeOf(row, table)}`, { league: league.edition.name, rank: row.rank });
  const won =
    titles.length > 0
      ? t(`team.story.titles.${form(titles.length)}`, {
          n: titles.length,
          names: titles.join(', '),
        })
      : // Une équipe archivée ne jouera plus : « pas encore » serait faux.
        !archived && t('team.story.noTitle');
  const story = [won, standing].filter(Boolean).join(' ');
  const next = nextScheduledMatch(
    (league?.scheduledMatches ?? []).filter(({ teams }) => teams.some(({ id }) => id === teamId)),
  );
  const opponent = next?.teams.find(({ id }) => id !== teamId);
  return (
    <>
      {story !== '' && <p className="tm-story">{story}</p>}
      {next && opponent && (
        <p className="tm-next">
          {t('team.story.next', { date: kickoffText(next.startsAt), team: opponent.name })}
        </p>
      )}
    </>
  );
}

/** Seule en tête (`leaderOf`), première à égalité, ou plus bas. */
function placeOf(row: LeagueTableRow, table: readonly LeagueTableRow[]) {
  if (row.rank > 1) return 'rank';
  return leaderOf(table) === row ? 'leads' : 'tied';
}
