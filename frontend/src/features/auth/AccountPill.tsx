import { useEffect, useId, useRef, useState, type FocusEvent } from 'react';
import { Link } from 'react-router-dom';
import type { Account } from '../../data/account.ts';
import { PlayerAvatar } from '../../shared/identity/PlayerAvatar.tsx';
import { PlayerName } from '../../shared/identity/PlayerName.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';

type SignedIn = Extract<Account, { status: 'signedIn' }>;

/** La pastille « ma carte » et, derrière sa flèche, le menu du compte (ticket #111). */
export function AccountPill({
  user,
  card,
  signOut,
}: Pick<SignedIn, 'user' | 'card'> & { readonly signOut: () => Promise<void> }) {
  const { t } = useI18n();
  // Sous la pastille : rien, le menu, ou l'échec de la déconnexion.
  const [panel, setPanel] = useState<'menu' | 'signOutFailed' | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const open = panel === 'menu';

  useEffect(() => {
    if (panel === null) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setPanel(null);
      toggle.current?.focus();
    };
    // `pointerup` et non `click` : sur iPhone, toucher un simple texte n'envoie pas de clic.
    const closeOutside = (event: Event) => {
      if (area.current?.contains(event.target as Node)) return;
      setPanel(null);
      // Un lien ou un champ choisi dehors garde le focus qu'il vient de prendre.
      if (document.activeElement === document.body) toggle.current?.focus();
    };
    document.addEventListener('keydown', closeOnEscape);
    document.addEventListener('pointerup', closeOutside);
    return () => {
      document.removeEventListener('keydown', closeOnEscape);
      document.removeEventListener('pointerup', closeOutside);
    };
  }, [panel]);

  /** Au clavier, sortir du menu le ferme : il ne reste pas ouvert devant la page. */
  const closeOnLeave = ({ relatedTarget }: FocusEvent) => {
    if (relatedTarget !== null && !area.current?.contains(relatedTarget)) setPanel(null);
  };

  const choose = () => {
    setPanel(null);
    toggle.current?.focus();
  };

  const startSignOut = () => {
    choose();
    signOut().catch(() => {
      setPanel('signOutFailed');
    });
  };

  return (
    <div className="account" ref={area} onBlur={closeOnLeave}>
      <Pill
        user={user}
        card={card}
        onChoose={() => {
          setPanel(null);
        }}
      />
      <button
        type="button"
        ref={toggle}
        className="account-toggle"
        aria-label={t('account.menu')}
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => {
          setPanel(open ? null : 'menu');
        }}
      >
        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      </button>
      {panel === 'signOutFailed' && (
        <p role="alert" className="account-panel account-alert">
          {t('account.signOutError')}
        </p>
      )}
      {open && (
        <div id={menuId} className="account-panel">
          {card.status === 'none' && <p className="account-note">{t('account.noCard.help')}</p>}
          <ul aria-label={t('account.menu')}>
            {card.status === 'linked' && (
              <li>
                <Link to={`/player/${card.card.playerId}`} onClick={choose}>
                  {t('account.myCard')}
                </Link>
              </li>
            )}
            {user.role === 'admin' && (
              <li>
                {user.adminExpired ? (
                  <Link to="/login" onClick={choose}>
                    {t('account.adminExpired')}
                  </Link>
                ) : (
                  <Link to="/admin" onClick={choose}>
                    {t('account.admin')}
                  </Link>
                )}
              </li>
            )}
            <li>
              <button type="button" onClick={startSignOut}>
                {t('auth.signOut')}
              </button>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}

/** La pastille elle-même : elle mène à la carte, ou à la page du compte sans carte connue. */
function Pill({
  user,
  card,
  onChoose,
}: Pick<SignedIn, 'user' | 'card'> & { readonly onChoose: () => void }) {
  const { t } = useI18n();
  if (card.status === 'loading') return <span className="account-loading" aria-hidden="true" />;

  if (card.status !== 'linked') {
    const name = user.name === '' ? t('account.mine') : user.name;
    return (
      <Link
        to="/login"
        className="account-pill"
        onClick={onChoose}
        aria-label={card.status === 'none' ? t('account.noCard.label', { name }) : name}
      >
        <PlayerAvatar nickname={name} tier={null} />
        <PlayerName nickname={card.status === 'none' ? t('account.noCard') : name} />
      </Link>
    );
  }

  const { playerId, nickname, seasonRating } = card.card;
  return (
    <Link
      to={`/player/${playerId}`}
      className={`account-pill${seasonRating ? ` account-pill--${seasonRating.tier}` : ''}`}
      onClick={onChoose}
      aria-label={
        seasonRating
          ? t('account.pill.rated', { name: nickname, rating: seasonRating.rating })
          : t('account.pill', { name: nickname })
      }
    >
      <PlayerAvatar nickname={nickname} tier={seasonRating?.tier ?? null} />
      <PlayerName nickname={nickname} />
      {seasonRating && <span className="account-rating">{seasonRating.rating}</span>}
    </Link>
  );
}
