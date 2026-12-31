import { useEffect, useRef } from 'react';
import { useLocation, useNavigate, type Location } from 'react-router-dom';
import { Button } from '../../shared/components/Button.tsx';
import { useI18n, usePluralForm } from '../../shared/i18n/i18n.tsx';
import { cardTeam, type TeamWithColor } from '../../shared/identity/team-colors.ts';
import { SectionTitle } from '../../shared/layout/Titles.tsx';
import { CardTile } from '../../shared/player-cards/CardTile.tsx';
import type { GalleryGroup } from './gallery.ts';
import type { GalleryCardDetails } from './use-gallery-card-details.ts';

/** Au-delà, un bouton montre les autres : la page reste rapide avec 260 joueurs. */
const FIRST_CARDS = 24;

/**
 * Vrai si toutes les cartes d'une saison sont montrées. Ce choix vit dans l'étape de l'historique :
 * au Retour, la page a la même hauteur. Une nouvelle recherche repart des premières cartes.
 */
function useWholeSeason(seasonId: string) {
  const location = useLocation() as Location<{ readonly wholeSeasons?: readonly string[] } | null>;
  const navigate = useNavigate();
  const wholeSeasons = location.state?.wholeSeasons ?? [];
  const showAll = () => {
    void navigate(location, {
      replace: true,
      state: { ...location.state, wholeSeasons: [...wholeSeasons, seasonId] },
    });
  };
  return { isWhole: wholeSeasons.includes(seasonId), showAll };
}

/** Les cartes d'une saison, sous son titre. */
export function SeasonCards({
  season,
  title,
  teamColors,
  cardDetails: { detailsOf, read },
  saysTeamIsToday,
}: {
  readonly season: GalleryGroup;
  readonly title: string;
  readonly teamColors: readonly TeamWithColor[];
  readonly cardDetails: GalleryCardDetails;
  /** Une seule saison de la page le dit, pour toutes les passées. */
  readonly saysTeamIsToday: boolean;
}) {
  const { t } = useI18n();
  const form = usePluralForm();
  const { isWhole, showAll } = useWholeSeason(season.seasonId);
  const { players } = season;
  const shown = isWhole ? players : players.slice(0, FIRST_CARDS);
  const hiddenCount = players.length - shown.length;

  const closedSeasonId = season.closed ? season.seasonId : null;
  // En un texte : l'effet ne repart que si les cartes changent.
  const shownIds = shown.map(({ playerId }) => playerId).join(',');
  useEffect(() => {
    read(closedSeasonId, shownIds.split(','));
  }, [read, closedSeasonId, shownIds]);

  const list = useRef<HTMLUListElement>(null);
  const hasAsked = useRef(false);
  useEffect(() => {
    if (!isWhole || !hasAsked.current) return;
    hasAsked.current = false;
    // Le bouton a disparu : le clavier repart de la première carte ajoutée.
    list.current?.children.item(FIRST_CARDS)?.querySelector('a')?.focus();
  }, [isWhole]);

  return (
    <section className="gallery-season" aria-label={title}>
      <SectionTitle action={<PlayerCount count={players.length} />}>{title}</SectionTitle>
      {saysTeamIsToday && <p className="gallery-note">{t('season.story.team')}</p>}
      <ul ref={list} className="gallery-cards">
        {shown.map((player) => (
          <CardTile
            key={player.playerId}
            player={player}
            card={player}
            team={cardTeam(teamColors, player.teamTag)}
            season={season.name}
            details={detailsOf(player.playerId)}
          />
        ))}
      </ul>
      {hiddenCount > 0 && (
        <div className="gallery-more">
          <Button
            variant="quiet"
            onClick={() => {
              hasAsked.current = true;
              showAll();
            }}
          >
            {t(`gallery.more.${form(hiddenCount)}`, { n: hiddenCount })}
          </Button>
        </div>
      )}
    </section>
  );
}

export function PlayerCount({ count }: { readonly count: number }) {
  const { t } = useI18n();
  const form = usePluralForm();
  return <span>{t(`gallery.count.${form(count)}`, { n: count })}</span>;
}
