import { compareToRole } from '@arrakis/backend/domain';
import { useLoaded } from '../../data/DataContext.tsx';
import type { DataSource } from '../../data/data-source.ts';
import { useI18n, useOneDecimal } from '../../shared/i18n/i18n.tsx';
import { EmptyBlock } from '../../shared/layout/EmptyBlock.tsx';
import { LoadArea } from '../../shared/layout/LoadArea.tsx';
import type { SeasonRatingView } from './player.ts';

const loadPeers = (source: DataSource, seasonId: string) => source.loadSeasonPeers(seasonId);

/** Le pentagone de la maquette : son centre, la taille d'un point sur 100, et ses trois repères. */
const CENTER = { x: 150, y: 100 };
const POINT_SIZE = 0.78;
const GRID = [33, 66, 99];
/** Où s'écrit le nom d'un sommet, juste après le dernier repère. */
const LABEL_AT = 116;
/** Un KDA de 6,2 touche le bord ; au-delà, il y reste. */
const kdaOnScale = (kda: number) => Math.min(99, kda * 16);

const vertex = (index: number, value: number) => {
  const angle = (index * 2 * Math.PI) / 5 - Math.PI / 2;
  return {
    x: CENTER.x + Math.cos(angle) * value * POINT_SIZE,
    y: CENTER.y + Math.sin(angle) * value * POINT_SIZE,
  };
};
const pentagon = (values: readonly number[]) =>
  `M${values
    .map((value, i) => {
      const { x, y } = vertex(i, value);
      return `${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join('L')}Z`;

/** « Comparé à son rôle » : lui et la moyenne de son rôle (glossaire), dans une saison. */
export function RoleComparison({
  playerId,
  nickname,
  role,
  seasonId,
  seasonName,
}: {
  readonly playerId: string;
  readonly nickname: string;
  readonly role: SeasonRatingView['role'];
  readonly seasonId: string;
  /** À dire quand ses moyennes, à côté, comptent aussi d'autres parties ; sinon null. */
  readonly seasonName: string | null;
}) {
  const { t, language } = useI18n();
  const oneDecimal = useOneDecimal();
  const percent = new Intl.NumberFormat(language === 'fr' ? 'fr-FR' : 'en-GB', {
    style: 'percent',
  });
  const loaded = useLoaded(loadPeers, seasonId);
  const comparison = loaded.status === 'ready' ? compareToRole(loaded.data, playerId) : null;
  const roles = t(`role.${role}.plural`);
  const axes = comparison && [
    ...(['impact', 'consistency', 'clutch'] as const).map((kind) => ({
      name: t(`profile.attr.${kind}`),
      values: [comparison.player[kind], comparison.average[kind]] as const,
      onScale: (value: number) => value,
      format: String,
    })),
    {
      name: t('profile.m.kda'),
      values: [comparison.player.kda, comparison.average.kda] as const,
      onScale: kdaOnScale,
      format: oneDecimal,
    },
    {
      name: t('profile.stats.wins'),
      values: [comparison.player.winrate, comparison.average.winrate] as const,
      onScale: (value: number) => value,
      format: (value: number) => percent.format(value / 100),
    },
  ];

  return (
    <LoadArea
      part
      quiet
      status={loaded.status}
      error={t('lb.error')}
      onRetry={loaded.retry}
      loading={<EmptyBlock size="small" />}
    >
      {axes ? (
        <>
          <svg
            className="pp-radar"
            viewBox="-25 0 350 200"
            role="img"
            aria-label={axes
              .map(({ name, values: [value, average], format }) =>
                t('play.role.figure', { name, value: format(value), average: format(average) }),
              )
              .join('. ')}
          >
            {GRID.map((value) => (
              <path key={value} className="pp-radar-grid" d={pentagon(axes.map(() => value))} />
            ))}
            <path
              className="pp-radar-average"
              d={pentagon(axes.map(({ values, onScale }) => onScale(values[1])))}
            />
            <path
              className="pp-radar-player"
              d={pentagon(axes.map(({ values, onScale }) => onScale(values[0])))}
            />
            {axes.map(({ name }, i) => {
              const { x, y } = vertex(i, LABEL_AT);
              return (
                <text
                  key={name}
                  x={x}
                  y={y + 4}
                  textAnchor={i === 0 ? 'middle' : i < 3 ? 'start' : 'end'}
                >
                  {name}
                </text>
              );
            })}
          </svg>
          <p className="pp-legend pp-radar-legend">
            <span>{nickname}</span>
            <span>
              {seasonName === null
                ? t('play.role.average', { roles })
                : t('play.role.average.season', { roles, season: seasonName })}
            </span>
          </p>
        </>
      ) : (
        <p className="pp-message">{t('play.role.none', { roles })}</p>
      )}
    </LoadArea>
  );
}
