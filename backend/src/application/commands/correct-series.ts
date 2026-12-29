import type { SeriesDetails } from '../../domain/index.ts';
import { CommandRejected, type Command } from '../command.ts';
import { checkVersion } from '../edition-checks.ts';
import { checkFinal } from '../match-recording.ts';
import { checkSeries, seriesOf } from '../series-recording.ts';

export interface CorrectSeriesInput extends SeriesDetails {
  readonly editionId: string;
  readonly seriesId: string;
  readonly version: number;
}

export interface CorrectSeriesOutcome {
  readonly editionId: string;
  readonly seriesId: string;
  readonly version: number;
}

/**
 * Corrige le tour, la journée et le format d'une série (ADR 0074). Ses manches suivent : elles
 * sont la finale si elle devient la grande finale. Permis dans une saison clôturée, comme la
 * correction d'un match (ADR 0049).
 */
export const correctSeries: Command<CorrectSeriesInput, CorrectSeriesOutcome> = {
  name: 'correctSeries',
  async run(repositories, { organizationId }, { editionId, seriesId, version, ...details }) {
    const { editions } = repositories;
    const edition = await editions.find(organizationId, editionId);
    if (!edition) throw new CommandRejected('not_found', `Édition ${editionId} introuvable.`);
    checkVersion(edition.version, version);
    const { type, games } = edition;
    const isOwn = (game: (typeof games)[number]) => game.series?.id === seriesId;
    if (!games.some(isOwn)) {
      throw new CommandRejected('not_found', `Série ${seriesId} introuvable dans cette édition.`);
    }
    const series = seriesOf(edition, details, seriesId);
    const isFinal = series.round === 'grandFinal';
    const after = games.map((game) => (isOwn(game) ? { ...game, series, isFinal } : game));
    const others = games.filter((game) => !isOwn(game));
    await checkFinal(repositories, organizationId, { type, games: others }, after.filter(isOwn));
    await checkSeries(
      repositories,
      organizationId,
      edition,
      after,
      'Choisissez un format plus long.',
    );
    const newVersion = await editions.correctSeries(organizationId, editionId, series, version);
    return { editionId, seriesId, version: newVersion };
  },
};
