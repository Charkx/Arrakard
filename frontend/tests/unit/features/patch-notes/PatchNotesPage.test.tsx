import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublishedPatchNote } from '#src/features/patch-notes/patch-notes.ts';
import type { PlayerShift } from '#src/shared/rating-shifts/rating-shifts.ts';
import { aPatchNote, aShift, openSite } from '#support/render.tsx';

const open = (...patchNotes: PublishedPatchNote[]) => openSite('/patch-notes', { patchNotes });
const openWith = (...shifts: PlayerShift[]) => {
  open(aPatchNote({ shifts }));
};

/** Les entrées de la page, de haut en bas. */
const entries = async () => {
  await screen.findByRole('heading', { level: 2, name: 'Formule d’origine' });
  return screen.getAllByRole('article');
};
const rows = async () =>
  within(await screen.findByRole('list', { name: /joueur/ }))
    .getAllByRole('listitem')
    .map((row) => row.textContent);
const search = (text: string) => {
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: text } });
};

/** Six joueurs touchés, du plus au moins, et un dont la note ne change pas. */
const SEVEN = [
  ...['Hauban', 'Misaine', 'Boussole', 'Amarre', 'Cabestan', 'Récif'].map((nickname, i) =>
    aShift({ nickname, ratingBefore: 90, ratingAfter: 80 + i }),
  ),
  aShift({ nickname: 'Écume', ratingBefore: 70, ratingAfter: 70 }),
];

beforeEach(() => {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('les notes de patch', () => {
  it('sans aucune note de patch, dit que la formule est celle d’origine', async () => {
    open();

    expect(await screen.findByText('Aucune note de patch')).toBeDefined();
    expect(screen.getByText(/La formule de la note est celle d’origine, la v1\.0\./)).toBeDefined();
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('a une entrée par formule, de la plus récente à la formule d’origine', async () => {
    open(
      aPatchNote({ patchNoteId: 'n-2', formulaNumber: 2, title: 'Retour au calme' }),
      aPatchNote({ patchNoteId: 'n-1', formulaNumber: 1, title: 'Le large compte double' }),
    );

    const shown = (await entries()).map((entry) => [
      within(entry).getByText(/^v1\./).textContent,
      within(entry).getByRole('heading', { level: 2 }).textContent,
    ]);
    expect(shown).toEqual([
      ['v1.2', 'Retour au calme'],
      ['v1.1', 'Le large compte double'],
      ['v1.0', 'Formule d’origine'],
    ]);
  });

  it('donne la date à Paris, le texte, et la règle avant et après', async () => {
    open(
      aPatchNote({
        publishedAt: '2026-12-31T23:30:00.000Z',
        reason: 'Les longues traversées pesaient trop.',
        changeBefore: 'Poids 3',
        changeAfter: 'Poids 2',
      }),
    );

    const [entry] = await entries();
    expect(entry?.textContent).toContain('1 janvier 2027');
    expect(entry?.textContent).toContain('Les longues traversées pesaient trop.');
    expect(entry?.textContent).toContain('AvantPoids 3');
    expect(entry?.textContent).toContain('AprèsPoids 2');
  });

  it('ne date pas la formule d’origine : la base ne le sait pas', async () => {
    open(aPatchNote());

    const origin = (await entries()).at(-1);
    expect(origin?.querySelector('time')).toBeNull();
  });

  it('dit qu’une note de patch publiée entre deux saisons n’a pas d’avant/après', async () => {
    open(aPatchNote({ betweenSeasons: true, shifts: [] }));

    expect(await screen.findByText(/Publiée entre deux saisons/)).toBeDefined();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('dit que personne n’était noté, si la saison n’avait pas encore de note', async () => {
    open(aPatchNote({ betweenSeasons: false, shifts: [] }));

    expect(await screen.findByText(/Aucun joueur n’avait de note/)).toBeDefined();
  });

  it('se lit aussi en anglais, sauf le texte de l’admin', async () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-GB');
    open(aPatchNote({ title: 'Le large compte double', shifts: SEVEN }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Patch notes' })).toBeDefined();
    expect(screen.getByRole('heading', { level: 2, name: 'Le large compte double' })).toBeDefined();
    expect(screen.getByRole('heading', { level: 3, name: 'Most affected players' })).toBeDefined();
    expect(screen.getByText('1 October 2026')).toBeDefined();
  });
});

describe('l’avant/après de chaque joueur', () => {
  it('donne son rôle, son équipe, ses deux notes et l’écart, et mène à son profil', async () => {
    openWith(
      aShift({
        playerId: 'p-1',
        nickname: 'Hauban',
        dominantRole: 'TOP',
        teamTag: 'PHA',
        ratingBefore: 99,
        ratingAfter: 92,
        tierBefore: 'elite',
        tierAfter: 'elite',
      }),
    );

    expect(await rows()).toEqual(['HAHaubanTop · PHAAvant 99→Après 92-7']);
    expect(screen.getByRole('link', { name: 'Hauban' }).getAttribute('href')).toBe('/player/p-1');
  });

  it('montre le nouveau palier d’un joueur qui en change', async () => {
    openWith(aShift({ ratingBefore: 95, ratingAfter: 88, tierBefore: 'elite', tierAfter: 'gold' }));

    expect((await rows())[0]).toContain('-7Nouveau palier : Or');
  });

  it.each([
    ['n’avait pas de note', { ratingBefore: null, tierBefore: null }, 'Avant Non noté→Après 75'],
    ['n’en a plus', { ratingAfter: null, tierAfter: null }, 'Avant 75→Après Non noté'],
  ])('le dit pour un joueur qui %s, sans écart ni palier', async (_case, side, expected) => {
    openWith(aShift({ ratingBefore: 75, ratingAfter: 75, teamTag: null, ...side }));

    const [row] = await rows();
    expect(row?.endsWith(expected)).toBe(true);
  });

  it('montre d’abord les cinq plus touchés, puis tout le monde à la demande', async () => {
    openWith(...SEVEN);

    expect(await rows()).toHaveLength(5);
    expect(screen.getByRole('heading', { level: 3 }).textContent).toBe(
      'Les joueurs les plus touchés',
    );
    const toggle = screen.getByRole('button', { name: 'Voir tous les joueurs (7)' });

    fireEvent.click(toggle);

    const all = await rows();
    expect(all).toHaveLength(7);
    expect(all.at(-1)).toContain('Écume');
    expect(all.at(-1)).toContain('–');
    fireEvent.click(screen.getByRole('button', { name: 'Voir les plus touchés' }));
    expect(await rows()).toHaveLength(5);
  });

  it('retrouve un joueur hors des plus touchés, sans son accent, et annonce le résultat', async () => {
    openWith(...SEVEN);
    await rows();

    search('ecume');

    expect(await rows()).toHaveLength(1);
    expect((await rows())[0]).toContain('Écume');
    expect(screen.getByText('1 joueur trouvé')).toBeDefined();
  });

  it('dit quand la recherche ne trouve personne', async () => {
    openWith(...SEVEN);
    await rows();

    search('inconnu');

    expect(screen.getByText('Aucun joueur noté ne porte ce pseudo.')).toBeDefined();
    expect(screen.queryByRole('list', { name: /joueur/ })).toBeNull();
  });

  it('dit qu’aucune note ne change, et laisse voir tout le monde', async () => {
    openWith(aShift({ nickname: 'Écume', ratingBefore: 70, ratingAfter: 70 }));

    expect(await screen.findByText('Aucune note ne change.')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Voir tous les joueurs (1)' }));

    expect(await rows()).toHaveLength(1);
  });

  it('ne propose pas de voir tout le monde quand personne ne manque', async () => {
    openWith(...SEVEN.slice(0, 3));

    expect(await rows()).toHaveLength(3);
    expect(screen.queryByRole('button', { name: /Voir/ })).toBeNull();
  });

  it('cherche dans une seule note de patch à la fois', async () => {
    open(
      aPatchNote({ patchNoteId: 'n-2', formulaNumber: 2, shifts: SEVEN }),
      aPatchNote({ patchNoteId: 'n-1', formulaNumber: 1, shifts: SEVEN }),
    );
    const [latest, first] = await entries();
    if (!latest || !first) throw new Error('Il manque une entrée.');

    fireEvent.change(
      within(latest).getByRole('searchbox', { name: 'Rechercher un joueur (v1.2)' }),
      { target: { value: 'ecume' } },
    );

    expect(within(latest).getAllByRole('listitem')).toHaveLength(1);
    expect(within(first).getAllByRole('listitem')).toHaveLength(5);
  });
});
