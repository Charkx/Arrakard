import type { CardBackground, CardBadge, CardTitle, Role, Tier } from '@arrakis/backend/domain';
import { useEffect, useRef, useState } from 'react';
import { championIconUrl } from '../champions.ts';
import type { TextKey } from '../i18n/dictionary.ts';
import { useI18n } from '../i18n/i18n.tsx';
import { BadgeIcon } from '../identity/BadgeIcon.tsx';
import { useShownPhoto } from '../identity/player-photos.ts';
import { RoleIcon } from '../identity/RoleIcon.tsx';
import type { CardTeam } from '../identity/team-colors.ts';
import { TeamCrest } from '../identity/TeamCrest.tsx';

/**
 * Carte de collection d'un joueur, reprise de la v1 (PlayerCardHero) : même cadre et même fond
 * par palier, photo en plein cadre pour un Élite (ADR 0072), mêmes effets et même inclinaison sur
 * la grande carte. Le titre, le fond et les badges sont choisis par le joueur (ADR 0055 et 0078).
 */
export interface PlayerCardProps {
  /** De quoi trouver sa photo. */
  readonly playerId: string;
  readonly nickname: string;
  readonly initials: string;
  readonly rating: number;
  readonly tier: Tier;
  /** Null sans équipe : la carte montre Arrakis. */
  readonly team: CardTeam | null;
  /** Le nom de la saison de la carte ; null si la page ne le connaît pas. */
  readonly season: string | null;
  readonly role: Role;
  readonly impact: number;
  readonly consistency: number;
  readonly clutch: number;
  readonly games: number;
  /** Les champions les plus joués, trois au plus. Absents tant qu'ils ne sont pas lus. */
  readonly champions?: readonly string[];
  /** Ses badges, trois au plus, du plus rare au plus commun (ADR 0078). Absents : pas lus. */
  readonly badges?: readonly CardBadge[] | undefined;
  readonly title?: CardTitle | null;
  /** Le fond choisi ; sans lui, celui du palier. Il passe devant la photo en plein cadre (ADR 0077). */
  readonly background?: CardBackground | null;
  /** Vrai pour la seule grande carte, celle du profil : effets animés et inclinaison. */
  readonly animated?: boolean;
  /** Échelle d'affichage (1 = 320 × 532, la taille de la v1). */
  readonly scale?: number;
}

/** Ce qu'une carte montre au-delà de sa note, lu à part de la page. */
export type CardDetails = Pick<PlayerCardProps, 'champions' | 'title' | 'background' | 'badges'>;

/** La même chose pour une saison donnée : ni titre ni fond, qui sont des choix d'aujourd'hui. */
export type SeasonCardDetails = Pick<CardDetails, 'champions' | 'badges'>;

/** Nom de palier dans le style de la carte (libellés de la v1). */
const RANK: Record<Tier, string> = {
  bronze: 'bronze',
  silver: 'argent',
  gold: 'or',
  elite: 'elite',
};

const CARD_WIDTH = 320;
const CARD_HEIGHT = 532;

/** Ce que porte la carte d'un joueur sans équipe. */
const NO_TEAM: CardTeam = {
  id: null,
  tag: 'A',
  name: 'Arrakis',
  color: 'var(--brand-violet-text)',
};

/** Icône du champion, avec ses trois premières lettres si l'image ne charge pas (comme en v1). */
function ChampionIcon({ name }: { readonly name: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="pch-champ" title={name}>
      {failed ? (
        <span className="pch-champ-fb">{name.slice(0, 3).toUpperCase()}</span>
      ) : (
        <img
          className="pch-champ-img"
          src={championIconUrl(name)}
          alt={name}
          loading="lazy"
          onError={() => {
            setFailed(true);
          }}
        />
      )}
    </div>
  );
}

/** Ses badges : nommés sur la grande carte ; sur une petite, le nom se lit au survol. */
function CardBadges({
  badges,
  named,
}: {
  readonly badges: readonly CardBadge[];
  readonly named: boolean;
}) {
  const { t } = useI18n();
  return (
    <div className="pch-badges">
      {badges.map(({ kind, count }) => {
        const name = `${t(`badge.${kind}`)}${count > 1 ? ` ×${String(count)}` : ''}`;
        return (
          <div key={kind} className="pch-badge" title={name}>
            <BadgeIcon kind={kind} />
            <span className={named ? 'pch-badge-name' : 'sr-only'}>{name}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Poussière, braises, reflets : ce qui bouge sur la carte, ou réagit au survol. */
function AnimatedEffects() {
  return (
    <>
      <div className="pch-dust" />
      <div className="pch-wind" />
      <div className="pch-glitter">
        {Array.from({ length: 7 }, (_, i) => (
          <b
            key={i}
            style={{
              left: `${String(12 + i * 12)}%`,
              top: `${String(20 + (i % 4) * 16)}%`,
              animationDelay: `${String(i * 0.4)}s`,
            }}
          />
        ))}
      </div>
      <div className="pch-embers">
        {Array.from({ length: 7 }, (_, i) => (
          <b
            key={i}
            style={{
              left: `${String(10 + i * 12)}%`,
              animationDuration: `${String(8 + i)}s`,
              animationDelay: `${String(i)}s`,
            }}
          />
        ))}
      </div>
      <div className="pch-sheen" />
      <div className="pch-prism" />
      <div className="pch-glare" />
      <div className="pch-ring" />
      <div className="pch-beam" />
      <div className="pch-gust" />
      <div className="pch-flare" />
      <div className="pch-ripple" />
    </>
  );
}

export function PlayerCard(props: PlayerCardProps) {
  const { t, language } = useI18n();
  // « 0 partie » et « 1 partie » en français, « 0 games » et « 1 game » en anglais.
  const plural = new Intl.PluralRules(language);
  const count = (n: number, singular: TextKey, several: TextKey) =>
    t(plural.select(n) === 'one' ? singular : several, { n });
  const sceneRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const { scale = 1, champions, badges = [], animated = false } = props;
  const team = props.team ?? NO_TEAM;
  const background = props.background ?? undefined;
  const { photo, onPhotoError } = useShownPhoto(props.playerId);
  const fillsCard = props.tier === 'elite' && background === undefined;
  const picture = (className: string) =>
    photo !== null && (
      <img
        className={className}
        src={photo}
        alt=""
        loading="lazy"
        decoding="async"
        onError={onPhotoError}
      />
    );
  const fullPhoto = fillsCard && picture('pch-artimg');

  // Inclinaison 3D qui suit le pointeur, comme en v1 : à la souris seulement,
  // et jamais quand l'écran demande moins de mouvement. Ce réglage se relit à
  // chaque mouvement : il peut changer pendant que la page est ouverte.
  useEffect(() => {
    const scene = sceneRef.current;
    const frame = frameRef.current;
    if (!animated || !scene || !frame || window.matchMedia('(pointer: coarse)').matches) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const onMove = (event: MouseEvent) => {
      if (reducedMotion.matches) return;
      const box = scene.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width;
      const y = (event.clientY - box.top) / box.height;
      frame.style.setProperty('--ry', `${String((x - 0.5) * 16)}deg`);
      frame.style.setProperty('--rx', `${String((y - 0.5) * -16)}deg`);
      frame.style.setProperty('--mx', `${String(Math.round(x * 100))}%`);
      frame.style.setProperty('--my', `${String(Math.round(y * 100))}%`);
      frame.style.setProperty('--pointer', '1');
    };
    const onLeave = () => {
      frame.style.setProperty('--ry', '0deg');
      frame.style.setProperty('--rx', '0deg');
      frame.style.setProperty('--pointer', '0');
    };
    scene.addEventListener('mousemove', onMove);
    scene.addEventListener('mouseleave', onLeave);
    return () => {
      scene.removeEventListener('mousemove', onMove);
      scene.removeEventListener('mouseleave', onLeave);
    };
  }, [animated]);

  // Hors de l'écran, les animations du cadre continuent de coûter (#79) : on les
  // met en pause. La marge couvre la lueur, qui dépasse de la carte.
  useEffect(() => {
    const scene = sceneRef.current;
    if (!animated || !scene || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        scene.classList.toggle('pch-paused', entries.at(-1)?.isIntersecting === false);
      },
      { rootMargin: '80px' },
    );
    observer.observe(scene);
    return () => {
      observer.disconnect();
    };
  }, [animated]);

  const host = scale === 1 ? undefined : { width: CARD_WIDTH * scale, height: CARD_HEIGHT * scale };
  const stage =
    scale === 1
      ? undefined
      : {
          display: 'block' as const,
          width: CARD_WIDTH,
          height: CARD_HEIGHT,
          transform: `scale(${String(scale)})`,
          transformOrigin: 'top left' as const,
        };

  return (
    <div className="pch-host" style={host}>
      <div ref={sceneRef} className="pch-stage" style={stage}>
        <div
          ref={frameRef}
          className={animated ? 'pch-frame' : 'pch-frame pch-static'}
          data-rank={RANK[props.tier]}
          data-background={background}
        >
          <div className="pch-card">
            <div className="pch-inner">
              <div className="pch-bg" />
              <div className="pch-dunes" />
              <div className="pch-stars" />
              <div className="pch-spice" />
              <div className="pch-bevel" />
              {fullPhoto && (
                <>
                  {fullPhoto}
                  <div className="pch-scrim" />
                </>
              )}
              {animated && <AnimatedEffects />}

              <div className="pch-hud">
                <span className="tl" />
                <span className="tr" />
                <span className="bl" />
                <span className="br" />
              </div>
              <div className="pch-rivets">
                <b className="p1" />
                <b className="p2" />
                <b className="p3" />
                <b className="p4" />
              </div>

              <div className="pch-content">
                <div className="pch-topbar">
                  <span className="pch-tier">{t(`tier.${props.tier}`)}</span>
                  <span className="pch-team">
                    {/* L'écu répète le nom : un lecteur d'écran l'ignore. */}
                    <span aria-hidden="true">
                      <TeamCrest
                        teamTag={team.tag}
                        color={team.color ?? undefined}
                        teamId={team.id ?? undefined}
                        name={team.name}
                      />
                    </span>
                    <span className="pch-team-name" title={team.name}>
                      {team.name}
                    </span>
                  </span>
                </div>

                <div className="pch-nameplate">
                  <span className="pch-nm" title={props.nickname}>
                    {props.nickname}
                  </span>
                </div>

                <div className="pch-mid">
                  <div className="pch-ppzone">
                    <div className="pch-ovr">{props.rating}</div>
                    {!fullPhoto && (
                      <>
                        <div className="pch-halo" />
                        <div className="pch-ppwrap">
                          <div className="pch-pp">
                            <div className="pch-ppframe" />
                            <div className="pch-photo" />
                            {picture('pch-ppimg') || (
                              <div className="pch-init">{props.initials}</div>
                            )}
                          </div>
                        </div>
                      </>
                    )}
                    <div className="pch-rail">
                      {champions === undefined ? (
                        // Leur place : sans elle, le rôle descendrait à leur arrivée.
                        <div className="pch-champs-awaited" />
                      ) : (
                        champions.slice(0, 3).map((name) => <ChampionIcon key={name} name={name} />)
                      )}
                      <div className="pch-role">
                        <RoleIcon role={props.role} />
                        {/* L'icône dit déjà le rôle en entier. */}
                        <span aria-hidden="true">{props.role}</span>
                      </div>
                    </div>
                  </div>
                  {props.title && <div className="pch-title">{t(`card.title.${props.title}`)}</div>}
                  {badges.length > 0 && <CardBadges badges={badges} named={animated} />}
                </div>

                <div className="pch-statpanel">
                  <div className="pch-stats">
                    <div className="pch-stat">
                      <div className="v">{props.impact}</div>
                      <div className="l">{t('card.impact')}</div>
                    </div>
                    <div className="pch-stat">
                      <div className="v">{props.consistency}</div>
                      <div className="l">{t('card.consistency')}</div>
                    </div>
                    <div className="pch-stat">
                      <div className="v">{props.clutch}</div>
                      <div className="l">{t('card.clutch')}</div>
                    </div>
                  </div>
                  <div className="pch-meta">
                    <span>{count(props.games, 'card.game', 'card.games')}</span>
                    <span className="pch-brand">ARRAKIS</span>
                    <span className="pch-season" title={props.season ?? undefined}>
                      {props.season}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
