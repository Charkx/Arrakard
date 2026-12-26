import { computeRating, type Tier } from '@arrakis/backend/domain';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PlayerCard, type PlayerCardProps } from '#src/shared/components/PlayerCard.tsx';
import { I18nProvider } from '#src/shared/i18n/i18n.tsx';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const PLAYER: PlayerCardProps = {
  nickname: 'Kinox',
  initials: 'KI',
  rating: 82,
  tier: 'gold',
  teamTag: 'ARK',
  role: 'MID',
  impact: 84,
  consistency: 80,
  clutch: 78,
  games: 12,
  editionsPlayed: 3,
};

function renderCard(props: Partial<PlayerCardProps> = {}) {
  return render(
    <I18nProvider>
      <PlayerCard {...PLAYER} {...props} />
    </I18nProvider>,
  );
}

/** Le cadre de la carte : c'est lui qui porte le palier et l'inclinaison. */
function frameOf(container: HTMLElement): HTMLElement {
  const frame = container.querySelector<HTMLElement>('.pch-frame');
  if (!frame) throw new Error('La carte n’a pas de cadre.');
  return frame;
}

/** Simule un écran qui demande moins de mouvement. */
function preferReducedMotion() {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
}

describe('la carte collector', () => {
  it.each([
    ['bronze', 'Bronze', 'bronze'],
    ['silver', 'Argent', 'argent'],
    ['gold', 'Or', 'or'],
    ['elite', 'Élite', 'elite'],
  ] as const)(
    'une carte %s écrit « %s » et prend le cadre de son palier',
    (tier: Tier, written, frame) => {
      const { container } = renderCard({ tier });

      expect(screen.getByText(written)).toBeDefined();
      expect(frameOf(container).dataset.rank).toBe(frame);
    },
  );

  it('montre la note, le pseudo, l’équipe et les trois sous-notes', () => {
    renderCard();

    expect(screen.getByText('82')).toBeDefined();
    expect(screen.getByText('Kinox')).toBeDefined();
    expect(screen.getByText('ARK')).toBeDefined();
    expect(screen.getByText('84')).toBeDefined();
    expect(screen.getByText('80')).toBeDefined();
    expect(screen.getByText('78')).toBeDefined();
    expect(screen.getByText('12 parties')).toBeDefined();
  });

  it('un pseudo très long reste lisible en entier, même coupé à l’écran', () => {
    const nickname = 'LeJoueurAuPseudoBeaucoupTropLongPourUneCarte';
    renderCard({ nickname });

    const name = screen.getByText(nickname);
    expect(name.title).toBe(nickname);
  });

  it('un joueur sans partie a une carte valide : note de départ, 0 partie', () => {
    const start = computeRating([]);
    renderCard({
      rating: start.rating,
      tier: start.tier,
      impact: start.impact,
      consistency: start.consistency,
      clutch: start.clutch,
      teamTag: null,
      games: 0,
      editionsPlayed: 0,
    });

    expect(screen.getAllByText(String(start.rating)).length).toBeGreaterThan(0);
    expect(screen.getByText('0 partie')).toBeDefined();
    expect(screen.getByText('0 édition')).toBeDefined();
    expect(screen.getByText('—')).toBeDefined();
  });

  it('une seule partie s’écrit au singulier en anglais', () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-US');
    renderCard({ games: 1, editionsPlayed: 0 });

    expect(screen.getByText('1 game')).toBeDefined();
    expect(screen.getByText('0 editions')).toBeDefined();
  });

  it('s’incline sous la souris', () => {
    const { container } = renderCard();
    const frame = frameOf(container);

    fireEvent.mouseMove(frame, { clientX: 10, clientY: 10 });

    expect(frame.style.getPropertyValue('--pointer')).toBe('1');
  });

  it('ne bouge plus au survol quand l’écran demande moins de mouvement', () => {
    preferReducedMotion();
    const { container } = renderCard();
    const frame = frameOf(container);

    fireEvent.mouseMove(frame, { clientX: 10, clientY: 10 });

    expect(frame.style.getPropertyValue('--pointer')).toBe('');
    expect(frame.style.getPropertyValue('--ry')).toBe('');
  });

  it('met ses animations en pause hors de l’écran, et les reprend en y revenant', () => {
    let scroll: (isIntersecting: boolean) => void = () => undefined;
    const disconnect = vi.fn();
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
          scroll = (isIntersecting) => {
            callback([{ isIntersecting }]);
          };
        }
        observe = vi.fn();
        disconnect = disconnect;
      },
    );
    const { container, unmount } = renderCard();
    const isPaused = () => container.querySelector('.pch-paused') !== null;

    scroll(false);
    expect(isPaused()).toBe(true);
    scroll(true);
    expect(isPaused()).toBe(false);

    unmount();
    expect(disconnect).toHaveBeenCalledOnce();
  });

  it.each([
    ['aucun champion', []],
    ['un seul champion', ['Ornn']],
  ])('avec %s, ne laisse aucun hexagone vide', (_case, champions) => {
    const { container } = renderCard({ champions });

    expect(container.querySelectorAll('.pch-champ')).toHaveLength(champions.length);
  });

  it('garde la place des champions tant qu’ils ne sont pas lus', () => {
    const { container } = renderCard();

    expect(container.querySelector('.pch-champs-awaited')).not.toBeNull();
    expect(container.querySelector('.pch-champ')).toBeNull();
  });

  it('figée, n’a ni effet animé ni inclinaison sous la souris', () => {
    const { container } = renderCard({ animated: false });
    const frame = frameOf(container);

    fireEvent.mouseMove(frame, { clientX: 10, clientY: 10 });

    expect(frame.classList).toContain('pch-static');
    expect(container.querySelector('.pch-dust')).toBeNull();
    expect(frame.style.getPropertyValue('--pointer')).toBe('');
  });
});
