import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '#src/shared/i18n/i18n.tsx';
import { LoadArea } from '#src/shared/layout/LoadArea.tsx';
import { announced, retryButton } from '#support/page-states.ts';

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

type Props = Partial<ComponentProps<typeof LoadArea>>;

/** Une zone, et de quoi la montrer dans un autre état. */
function show(props: Props) {
  const area = (more: Props = {}) => (
    <I18nProvider>
      <LoadArea status="ready" error="En panne." onRetry={() => undefined} {...props} {...more}>
        Le contenu
      </LoadArea>
    </I18nProvider>
  );
  const { rerender } = render(area());
  return (more: Props) => {
    rerender(area(more));
  };
}

describe('pendant la lecture', () => {
  it('la dit une seule fois, et cache les blocs vides aux lecteurs d’écran', () => {
    show({ status: 'loading' });

    expect(announced()).toEqual(['Chargement…']);
    expect(document.querySelector('.ak-empty-block')?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.queryByText('Le contenu')).toBeNull();
  });

  it('une partie de page ne redit pas ce que la page vient de dire', () => {
    show({ status: 'loading', quiet: true });

    expect(announced()).toEqual([]);
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
  });
});

describe('en panne', () => {
  it('garde l’en-tête, et met le message dans un bloc', () => {
    show({ status: 'error', header: <h1>Titre</h1> });

    expect(screen.getByRole('heading', { name: 'Titre' })).toBeDefined();
    expect(screen.getByRole('alert').textContent).toBe('En panne.');
    expect(screen.getByRole('alert').closest('.ak-block')).not.toBeNull();
    expect(screen.queryByText('Le contenu')).toBeNull();
  });

  it('une partie déjà dans un bloc n’en ajoute pas un autre', () => {
    show({ status: 'error', part: true });

    expect(screen.getByRole('alert').closest('.ak-block')).toBeNull();
  });

  it('« Réessayer » relit, et garde le focus quand le bouton disparaît', async () => {
    const onRetry = vi.fn();
    const change = show({ status: 'error', onRetry });
    const retry = await retryButton();
    retry.focus();

    fireEvent.click(retry);
    change({ status: 'loading' });

    expect(onRetry).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(document.querySelector('.ak-load-area'));
  });

  it('un second échec se dit : c’est une nouvelle alerte', () => {
    const change = show({ status: 'error' });
    const first = screen.getByRole('alert');

    change({ status: 'loading' });
    change({ status: 'error' });

    expect(screen.getByRole('alert')).not.toBe(first);
  });
});

it('une relecture en échec se dit à côté du contenu, qui reste', async () => {
  const onRetry = vi.fn();
  show({ rereadFailed: true, onRetry });

  expect(screen.getByRole('alert').textContent).toContain('n’a pas pu être relue');
  expect(screen.getByText('Le contenu')).toBeDefined();
  fireEvent.click(await retryButton());
  expect(onRetry).toHaveBeenCalledOnce();
});
