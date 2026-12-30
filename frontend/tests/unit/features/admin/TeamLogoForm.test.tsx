import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CommandFailed } from '#src/data/admin-source.ts';
import { NOBODY, openSite, REFUSED, type SiteData } from '#support/render.tsx';

const LOGO = 'https://base.test/logo.webp';
const FILE = new File(['…'], 'logo.png', { type: 'image/png' });

/** Ce que le navigateur dessine : l'image, sa place (x, y) et sa taille. */
const drawImage = vi.fn();

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
  // jsdom ne lit ni ne dessine d'image : une image carrée de 600 px, et un faux canevas.
  vi.stubGlobal('createImageBitmap', () => Promise.resolve({ width: 600, height: 600 }));
  // Les autres canevas du site, eux, restent sans dessin.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    const pen = { clearRect: () => undefined, drawImage };
    return (this.closest('.ak-crest') ? pen : null) as null;
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/webp;base64,UklG');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  drawImage.mockReset();
  localStorage.clear();
});

/** La page des équipes, avec une seule équipe, et ce que le serveur a reçu. */
async function open(logos: SiteData['logos'] = {}, changeTeamLogo = () => Promise.resolve()) {
  const sent = vi.fn<(teamId: string, image: string | null) => Promise<void>>(changeTeamLogo);
  const user = { accountId: 'u-1', name: 'Kinox', role: 'admin', adminExpired: false } as const;
  openSite('/admin/teams', {
    logos,
    auth: { ...NOBODY, currentUser: () => Promise.resolve(user) },
    admin: {
      ...REFUSED,
      rosters: () =>
        Promise.resolve({
          teams: [{ id: 't-pha', tag: 'PHA', name: 'Les Phares', divisions: [], color: null }],
          archivedTeams: [],
          players: [],
        }),
      changeTeamLogo: sent,
    },
  });
  const team = within(await screen.findByRole('region', { name: 'PHA · Les Phares' }));
  await act(() => Promise.resolve());
  return { team, sent };
}

type Team = Awaited<ReturnType<typeof open>>['team'];
const choose = async (team: Team) => {
  fireEvent.change(team.getByLabelText('Logo (PNG, JPEG ou WebP)'), { target: { files: [FILE] } });
  await act(() => Promise.resolve());
};
const click = async (team: Team, name: string) => {
  fireEvent.click(team.getByRole('button', { name }));
  await act(() => Promise.resolve());
};

describe('le logo d’une équipe, dans l’espace admin', () => {
  it('se choisit, se cadre au clavier, puis s’envoie comme on le voit', async () => {
    const { team, sent } = await open();

    await choose(team);
    // Un carré remplit d'abord l'écu, plus haut que large : 336 de côté dans 300 × 336.
    expect(drawImage).toHaveBeenLastCalledWith(expect.anything(), -18, 0, 336, 336);
    fireEvent.change(team.getByRole('slider', { name: 'Taille' }), { target: { value: '50' } });
    fireEvent.change(team.getByRole('slider', { name: 'De haut en bas' }), {
      target: { value: '-10' },
    });
    expect(drawImage).toHaveBeenLastCalledWith(expect.anything(), 66, 50, 168, 168);
    expect(sent).not.toHaveBeenCalled();
    await click(team, 'Enregistrer le logo');

    expect(sent.mock.calls).toEqual([['t-pha', 'UklG']]);
    expect(team.queryByRole('slider')).toBeNull();
  });

  it('s’annule sans rien envoyer', async () => {
    const { team, sent } = await open();
    await choose(team);

    await click(team, 'Annuler');

    expect(team.queryByRole('slider')).toBeNull();
    expect(sent).not.toHaveBeenCalled();
  });

  it('se retire après une confirmation', async () => {
    const { team, sent } = await open({ 't-pha': LOGO });

    await click(team, 'Retirer le logo');
    expect(sent).not.toHaveBeenCalled();
    await click(team, 'Oui, retirer');

    expect(sent.mock.calls).toEqual([['t-pha', null]]);
  });

  it('ne se retire pas quand il n’y en a pas', async () => {
    const { team } = await open();

    expect(team.queryByRole('button', { name: 'Retirer le logo' })).toBeNull();
  });

  it('dit pourquoi le serveur l’a refusé, et garde le cadrage', async () => {
    const { team } = await open({}, () =>
      Promise.reject(new CommandFailed('Ce logo est trop lourd : 512 Kio au plus.')),
    );
    await choose(team);

    await click(team, 'Enregistrer le logo');

    expect(team.getByRole('alert').textContent).toContain('512 Kio au plus');
    expect(team.getByRole('slider', { name: 'Taille' })).toBeDefined();
  });

  it('dit qu’un fichier n’est pas une image', async () => {
    vi.stubGlobal('createImageBitmap', () => Promise.reject(new Error('Illisible')));
    const { team } = await open();

    await choose(team);

    expect(team.getByRole('alert').textContent).toBe('Ce fichier n’est pas une image lisible.');
    expect(team.queryByRole('slider')).toBeNull();
  });

  it('ne prend pas le focus quand la page s’ouvre', async () => {
    await open({ 't-pha': LOGO });

    expect(document.activeElement).toBe(document.body);
  });

  it('ne se propose pas tant que la base en ligne ne connaît pas les logos', async () => {
    const { team } = await open(null);

    expect(team.queryByLabelText('Logo (PNG, JPEG ou WebP)')).toBeNull();
    expect(team.getByLabelText('Couleur de l’écu')).toBeDefined();
  });
});
