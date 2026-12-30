import { computeRating, type Tier } from '@arrakis/backend/domain';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PlayerCard, type PlayerCardProps } from '#src/shared/components/PlayerCard.tsx';
import { I18nProvider } from '#src/shared/i18n/i18n.tsx';
import { imageStore } from '#src/shared/identity/image-store.ts';
import { PhotosContext } from '#src/shared/identity/player-photos.ts';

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
  playerId: 'p-1',
  nickname: 'Kinox',
  initials: 'KI',
  rating: 82,
  tier: 'gold',
  team: { id: null, tag: 'PHA', name: 'Les Phares', color: '#3fb8c9' },
  season: 'Saison 3',
  role: 'MID',
  impact: 84,
  consistency: 80,
  clutch: 78,
  games: 12,
};

function renderCard(props: Partial<PlayerCardProps> = {}) {
  return render(
    <I18nProvider>
      <PlayerCard {...PLAYER} {...props} />
    </I18nProvider>,
  );
}

/** La même carte, pour un joueur qui a une photo. */
async function renderWithPhoto(props: Partial<PlayerCardProps> = {}) {
  const store = imageStore(() => Promise.resolve(new Map([['p-1', '/photo.webp']])));
  const rendered = render(
    <PhotosContext value={store}>
      <I18nProvider>
        <PlayerCard {...PLAYER} {...props} />
      </I18nProvider>
    </PhotosContext>,
  );
  await act(() => Promise.resolve());
  return rendered;
}

const fullPhoto = (container: HTMLElement) => container.querySelector('.pch-artimg');
const framedPhoto = (container: HTMLElement) => container.querySelector('.pch-ppimg');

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

  it('montre la note, le pseudo, l’équipe, la saison et les trois sous-notes', () => {
    renderCard();

    expect(screen.getByText('82')).toBeDefined();
    expect(screen.getByText('Kinox')).toBeDefined();
    expect(screen.getByText('PHA')).toBeDefined();
    expect(screen.getByText('Les Phares')).toBeDefined();
    expect(screen.getByText('Saison 3')).toBeDefined();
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

  const badgesOf = (container: HTMLElement) =>
    [...container.querySelectorAll('.pch-badge')].map((badge) => badge.textContent);
  const BADGES = [
    { kind: 'champion', count: 1 },
    { kind: 'flawless', count: 5 },
    { kind: 'lan', count: 1 },
  ] as const;

  it('la grande carte nomme ses badges, à la couleur de leur rareté, et dit combien de fois', () => {
    const { container } = renderCard({ badges: BADGES, animated: true });

    expect(badgesOf(container)).toEqual(['Champion', 'Sans Faille ×5', 'En LAN']);
    expect([...container.querySelectorAll('.pch-badge .ak-badge')].map((b) => b.className)).toEqual(
      ['ak-badge ak-badge--legendary', 'ak-badge ak-badge--epic', 'ak-badge ak-badge--rare'],
    );
  });

  it('une petite carte montre les icônes ; leur nom se lit au survol et au lecteur d’écran', () => {
    const { container } = renderCard({ badges: BADGES });

    expect(container.querySelector('.pch-badge-name')).toBeNull();
    expect(badgesOf(container)).toEqual(['Champion', 'Sans Faille ×5', 'En LAN']);
    expect(container.querySelector<HTMLElement>('.pch-badge')?.title).toBe('Champion');
  });

  it.each([[[]], [undefined]])('sans badge, ne laisse pas de place vide', (badges) => {
    const { container } = renderCard({ badges });

    expect(container.querySelector('.pch-badges')).toBeNull();
  });

  it('sans équipe, porte le nom d’Arrakis', () => {
    renderCard({ team: null });

    expect(screen.getByText('Arrakis')).toBeDefined();
  });

  it('nomme le rôle pour un lecteur d’écran, à côté de son abréviation', () => {
    renderCard({ role: 'JGL' });

    expect(screen.getByRole('img', { name: 'Jungle' })).toBeDefined();
    expect(screen.getByText('JGL')).toBeDefined();
  });

  it('une carte Élite montre la photo en plein cadre, sans hexagone', async () => {
    const { container } = await renderWithPhoto({ tier: 'elite' });

    expect(fullPhoto(container)?.getAttribute('src')).toBe('/photo.webp');
    expect(framedPhoto(container)).toBeNull();
    expect(screen.queryByText('KI')).toBeNull();
  });

  it.each(['bronze', 'silver', 'gold'] as const)(
    'une carte %s garde la photo dans son cadre',
    async (tier) => {
      const { container } = await renderWithPhoto({ tier });

      expect(framedPhoto(container)?.getAttribute('src')).toBe('/photo.webp');
      expect(fullPhoto(container)).toBeNull();
    },
  );

  it('un fond choisi reste visible : la photo d’un Élite reprend sa place dans le cadre', async () => {
    const { container } = await renderWithPhoto({ tier: 'elite', background: 'void' });

    expect(frameOf(container).dataset.background).toBe('void');
    expect(framedPhoto(container)).not.toBeNull();
    expect(fullPhoto(container)).toBeNull();
  });

  it('une carte Élite sans photo montre les initiales', () => {
    const { container } = renderCard({ tier: 'elite' });

    expect(screen.getByText('KI')).toBeDefined();
    expect(fullPhoto(container)).toBeNull();
  });

  it.each(['elite', 'gold'] as const)(
    'une photo qui ne charge pas laisse les initiales, au palier %s',
    async (tier) => {
      const { container } = await renderWithPhoto({ tier });

      const photo = fullPhoto(container) ?? framedPhoto(container);
      if (!photo) throw new Error('La carte ne montre pas la photo.');
      fireEvent.error(photo);

      expect(screen.getByText('KI')).toBeDefined();
      expect(fullPhoto(container) ?? framedPhoto(container)).toBeNull();
    },
  );

  it('un joueur sans partie a une carte valide : note de départ, 0 partie', () => {
    const start = computeRating([]);
    renderCard({
      rating: start.rating,
      tier: start.tier,
      impact: start.impact,
      consistency: start.consistency,
      clutch: start.clutch,
      team: null,
      games: 0,
    });

    expect(screen.getAllByText(String(start.rating)).length).toBeGreaterThan(0);
    expect(screen.getByText('0 partie')).toBeDefined();
  });

  it('une seule partie s’écrit au singulier en anglais', () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-US');
    renderCard({ games: 1 });

    expect(screen.getByText('1 game')).toBeDefined();
  });

  it('la grande carte s’incline sous la souris', () => {
    const { container } = renderCard({ animated: true });
    const frame = frameOf(container);

    fireEvent.mouseMove(frame, { clientX: 10, clientY: 10 });

    expect(frame.style.getPropertyValue('--pointer')).toBe('1');
  });

  it('ne bouge plus au survol quand l’écran demande moins de mouvement', () => {
    preferReducedMotion();
    const { container } = renderCard({ animated: true });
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
    const { container, unmount } = renderCard({ animated: true });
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

  it('sans rien demander, est figée : ni effet animé, ni inclinaison sous la souris', () => {
    const { container } = renderCard();
    const frame = frameOf(container);

    fireEvent.mouseMove(frame, { clientX: 10, clientY: 10 });

    expect(frame.classList).toContain('pch-static');
    expect(container.querySelector('.pch-dust')).toBeNull();
    expect(frame.style.getPropertyValue('--pointer')).toBe('');
  });
});
