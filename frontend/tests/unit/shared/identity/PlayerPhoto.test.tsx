import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { I18nProvider } from '#src/shared/i18n/i18n.tsx';
import { PlayerAvatar } from '#src/shared/identity/PlayerAvatar.tsx';
import { PhotosContext, photoStore } from '#src/shared/identity/player-photos.ts';

afterEach(cleanup);

const URL = 'https://base.test/photo-1.webp';
const photo = () => document.querySelector('img');

/** L'avatar de Lanterne, avec les photos que rend cette lecture. */
async function show(load: () => Promise<ReadonlyMap<string, string> | null>) {
  const store = photoStore(load);
  render(
    <I18nProvider>
      <PhotosContext value={store}>
        <PlayerAvatar playerId="p-1" nickname="Lanterne" tier="gold" role="JGL" />
      </PhotosContext>
    </I18nProvider>,
  );
  await act(() => Promise.resolve());
  return store;
}
const withPhoto = () => Promise.resolve(new Map([['p-1', URL]]));

describe('la photo d’un joueur dans son avatar', () => {
  it('remplace ses initiales, à une taille connue d’avance et sans charger ce qu’on ne voit pas', async () => {
    await show(withPhoto);

    expect(photo()?.getAttribute('src')).toBe(URL);
    expect(photo()?.getAttribute('loading')).toBe('lazy');
    expect(photo()?.getAttribute('width')).not.toBeNull();
    expect(screen.queryByText('LA')).toBeNull();
  });

  it.each([
    ['il n’en a pas', () => Promise.resolve(new Map([['p-2', URL]]))],
    ['la base en ligne ne les connaît pas encore', () => Promise.resolve(null)],
    ['elles ne se lisent pas', () => Promise.reject(new Error('Base injoignable'))],
  ])('laisse ses initiales quand %s', async (_case, load) => {
    await show(load);

    expect(screen.getByText('LA')).toBeDefined();
    expect(photo()).toBeNull();
  });

  it('rend sa place aux initiales quand l’image ne charge pas', async () => {
    await show(withPhoto);
    const image = photo();
    if (!image) throw new Error('Pas de photo.');

    fireEvent.error(image);

    expect(photo()).toBeNull();
    expect(screen.getByText('LA')).toBeDefined();
  });

  it('disparaît aussitôt que le joueur la retire', async () => {
    const store = await show(withPhoto);

    act(() => {
      store.forget('p-1');
    });

    expect(screen.getByText('LA')).toBeDefined();
  });

  it('ne revient pas avec une lecture partie avant qu’il la retire', async () => {
    const store = await show(withPhoto);
    const reading = store.reload();

    await act(async () => {
      store.forget('p-1');
      await reading;
    });

    expect(photo()).toBeNull();
  });

  it('n’est lue qu’une fois pour toute la page', async () => {
    let reads = 0;
    const store = photoStore(() => {
      reads += 1;
      return withPhoto();
    });
    render(
      <PhotosContext value={store}>
        <PlayerAvatar playerId="p-1" nickname="Lanterne" tier="gold" />
        <PlayerAvatar playerId="p-2" nickname="Hauban" tier="gold" />
      </PhotosContext>,
    );
    await act(() => Promise.resolve());

    expect(reads).toBe(1);
  });
});

describe('l’icône de rôle d’un avatar', () => {
  it('a un nom, que lit un lecteur d’écran', async () => {
    await show(withPhoto);

    expect(screen.getByRole('img', { name: 'Jungle' })).toBeDefined();
  });

  it('manque quand le rôle n’est pas connu', () => {
    render(<PlayerAvatar playerId={null} nickname="Lanterne" tier={null} />);

    expect(screen.queryByRole('img')).toBeNull();
  });
});
