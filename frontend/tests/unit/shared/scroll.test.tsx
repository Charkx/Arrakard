import { useEffect } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import {
  MemoryRouter,
  useNavigate,
  type InitialEntry,
  type NavigateFunction,
} from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePageScroll } from '#src/shared/scroll.ts';

/** Une fenêtre qui défile, ce que jsdom ne fait pas : `room` est le plus bas qu'elle descende. */
const view = { y: 0, room: 0, onResize: new Set<() => void>() };

/** La page change de taille : comme un navigateur, la fenêtre ne reste pas sous son bas. */
function pageAllows(room: number) {
  view.room = room;
  view.y = Math.min(view.y, room);
  view.onResize.forEach((notify) => {
    notify();
  });
}

/** L'utilisateur défile. */
function scrollBy(change: number) {
  view.y += change;
  window.dispatchEvent(new Event('scroll'));
}

let navigate: NavigateFunction;

function Site() {
  const currentNavigate = useNavigate();
  useEffect(() => {
    navigate = currentNavigate;
  });
  usePageScroll();
  return null;
}

/** Ouvre le site sur la dernière adresse de l'historique ; `key` y nomme chaque étape. */
const openSite = (history: InitialEntry[]) =>
  render(
    <MemoryRouter initialEntries={history}>
      <Site />
    </MemoryRouter>,
  );

const go = (to: string, options?: { replace: boolean }) => {
  act(() => void navigate(to, options));
};
const travel = (steps: number) => {
  act(() => void navigate(steps));
};

beforeEach(() => {
  Object.assign(view, { y: 0, room: 2000 });
  view.onResize.clear();
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => view.y);
  vi.spyOn(window, 'scrollTo').mockImplementation((_x: unknown, y = 0) => {
    view.y = Math.min(y, view.room);
  });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      readonly notify: () => void;
      constructor(notify: () => void) {
        this.notify = notify;
      }
      observe() {
        view.onResize.add(this.notify);
      }
      disconnect() {
        view.onResize.delete(this.notify);
      }
    },
  );
  sessionStorage.clear();
  openSite(['/classement']);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('la hauteur de défilement, d’une page à l’autre', () => {
  it('un lien ouvre la page suivante en haut', () => {
    scrollBy(900);

    go('/joueur');

    expect(view.y).toBe(0);
  });

  it('une redirection ouvre sa page en haut', () => {
    scrollBy(900);

    go('/connexion', { replace: true });

    expect(view.y).toBe(0);
  });

  it('changer les paramètres de l’adresse ne fait pas bouger la page', () => {
    scrollBy(900);

    go('/classement?tri=kda', { replace: true });

    expect(view.y).toBe(900);
  });

  it('Retour retrouve la hauteur quand la page a fini de se remplir', () => {
    scrollBy(900);
    go('/joueur');
    pageAllows(100);

    travel(-1);
    pageAllows(500);
    pageAllows(2000);

    expect(view.y).toBe(900);
  });

  it('Avancer retrouve la hauteur quittée', () => {
    go('/joueur');
    scrollBy(700);
    travel(-1);
    pageAllows(100);

    travel(1);
    pageAllows(2000);

    expect(view.y).toBe(700);
  });

  it('Retour retrouve la hauteur d’une page dont on a changé un filtre sans défiler ensuite', () => {
    scrollBy(900);
    go('/classement?tri=kda', { replace: true });
    go('/joueur');

    travel(-1);

    expect(view.y).toBe(900);
  });

  it('une fois la hauteur retrouvée, la page qui grandit encore ne ramène plus personne', () => {
    scrollBy(900);
    go('/joueur');
    travel(-1);

    scrollBy(-300);
    pageAllows(3000);

    expect(view.y).toBe(600);
  });

  it('le navigateur ne décale pas la page de lui-même, mais seulement pendant l’attente', () => {
    const anchor = () => document.documentElement.style.getPropertyValue('overflow-anchor');
    scrollBy(900);
    go('/joueur');
    pageAllows(100);

    travel(-1);
    const whileWaiting = anchor();
    pageAllows(2000);

    expect(whileWaiting).toBe('none');
    expect(anchor()).toBe('');
  });

  it('qui défile pendant le chargement n’est pas ramené', () => {
    scrollBy(900);
    go('/joueur');
    pageAllows(100);
    travel(-1);

    scrollBy(-60);
    pageAllows(2000);

    expect(view.y).toBe(40);
  });

  it.each(['pointerdown', 'keydown', 'wheel'])(
    'qui se sert de la page pendant le chargement n’est pas ramené (%s)',
    (gesture) => {
      scrollBy(900);
      go('/joueur');
      pageAllows(100);
      travel(-1);

      window.dispatchEvent(new Event(gesture));
      pageAllows(2000);

      expect(view.y).toBe(100);
    },
  );

  it('repartir avant la fin du chargement ne fait pas oublier la hauteur', () => {
    scrollBy(900);
    go('/joueur');
    pageAllows(100);
    travel(-1);
    // Le navigateur annonce aussi le défilement que le site vient de demander.
    window.dispatchEvent(new Event('scroll'));

    travel(1);
    travel(-1);
    pageAllows(2000);

    expect(view.y).toBe(900);
  });

  it('après un rechargement, Retour retrouve encore la hauteur', () => {
    const history = [
      { pathname: '/classement', key: 'etape-1' },
      { pathname: '/joueur', key: 'etape-2' },
    ];
    cleanup();
    openSite(history);
    travel(-1);
    scrollBy(900);
    travel(1);
    window.dispatchEvent(new Event('pagehide'));
    cleanup();
    openSite(history);
    pageAllows(100);

    travel(-1);
    pageAllows(2000);

    expect(view.y).toBe(900);
  });

  it('un stockage illisible n’empêche pas le site de s’ouvrir', () => {
    cleanup();
    sessionStorage.setItem('scroll-heights', 'abîmé');

    expect(() => openSite(['/classement'])).not.toThrow();
  });
});
