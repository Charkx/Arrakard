import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { imageStore } from '#src/shared/identity/image-store.ts';
import { LogosContext } from '#src/shared/identity/team-logos.ts';
import { TeamCrest } from '#src/shared/identity/TeamCrest.tsx';

afterEach(cleanup);

// La couleur de l'écu ne s'observe que par la variable qui la porte : jsdom
// ne calcule aucun style. C'est la trace publique de la brique.
describe('l’écu d’une équipe', () => {
  it('montre le tag de l’équipe', () => {
    render(<TeamCrest teamTag="SPI" />);

    expect(screen.getByText('SPI')).toBeDefined();
  });

  it('prend la couleur de l’équipe', () => {
    render(<TeamCrest teamTag="SPI" color="#3fb8c9" />);

    expect(screen.getByText('SPI').style.getPropertyValue('--crest-team')).toBe('#3fb8c9');
  });

  it('reste neutre pour une équipe sans couleur', () => {
    render(<TeamCrest teamTag="SAL" />);

    expect(screen.getByText('SAL').style.getPropertyValue('--crest-team')).toBe('');
  });
});

describe('le logo dans l’écu', () => {
  const LOGO = 'https://base.test/logo.webp';

  async function show(
    load: () => Promise<ReadonlyMap<string, string> | null>,
    crest = <TeamCrest teamTag="SPI" color="#3fb8c9" teamId="t-1" name="Les Spirales" />,
  ) {
    render(<LogosContext value={imageStore(load)}>{crest}</LogosContext>);
    await act(() => Promise.resolve());
    return document.querySelector('img');
  }
  const withLogo = () => Promise.resolve(new Map([['t-1', LOGO]]));

  it('remplace le tag, qui reste son nom, et garde le contour de l’équipe', async () => {
    const logo = await show(withLogo);

    expect(logo?.getAttribute('src')).toBe(LOGO);
    expect(logo?.getAttribute('alt')).toBe('SPI');
    expect(logo?.parentElement?.style.getPropertyValue('--crest-team')).toBe('#3fb8c9');
    expect(screen.queryByText('SPI')).toBeNull();
  });

  it.each([
    ['l’équipe n’en a pas', () => Promise.resolve(new Map([['t-2', LOGO]]))],
    ['la base en ligne ne les connaît pas encore', () => Promise.resolve(null)],
    ['ils ne se lisent pas', () => Promise.reject(new Error('Base injoignable'))],
  ])('laisse le tag et la couleur quand %s', async (_case, load) => {
    expect(await show(load)).toBeNull();
    expect(screen.getByText('SPI').style.getPropertyValue('--crest-team')).toBe('#3fb8c9');
  });

  it('rend sa place au tag quand l’image ne charge pas', async () => {
    const logo = await show(withLogo);
    if (!logo) throw new Error('Pas de logo.');

    fireEvent.error(logo);

    expect(screen.getByText('SPI')).toBeDefined();
  });
});

describe('l’écu d’une équipe d’un soir', () => {
  const crest = () => document.querySelector<HTMLElement>('.ak-crest');

  it.each([
    ['Demacia', '#8fb4ff'],
    ['Noxus', '#ef6b5b'],
    ['Ionia', '#f3a6d8'],
    ['zaun ', '#9bd84a'],
  ])('%s porte l’emblème et la couleur de sa région', (name, color) => {
    render(<TeamCrest teamTag="REG" name={name} />);

    expect(crest()?.querySelector('svg')).not.toBeNull();
    expect(crest()?.style.getPropertyValue('--crest-team')).toBe(color);
    expect(screen.queryByText('REG')).toBeNull();
  });

  it('d’une autre région reste neutre, avec ses trois lettres', () => {
    render(<TeamCrest teamTag="TAR" name="Targon" />);

    expect(screen.getByText('TAR').style.getPropertyValue('--crest-team')).toBe('');
    expect(crest()?.querySelector('svg')).toBeNull();
  });

  it('laisse le nom d’une région à l’équipe permanente qui le porte', () => {
    render(<TeamCrest teamTag="NOX" name="Noxus" teamId="t-nox" />);

    expect(screen.getByText('NOX')).toBeDefined();
  });
});
