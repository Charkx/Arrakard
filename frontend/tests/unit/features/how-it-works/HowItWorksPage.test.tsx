import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openSite } from '#support/render.tsx';

function givenBrowserLanguage(language: string) {
  vi.spyOn(navigator, 'language', 'get').mockReturnValue(language);
}

/** Une étape de la page, retrouvée par son titre. */
function step(title: string): HTMLElement {
  const item = screen.getByRole('heading', { level: 2, name: title }).closest('li');
  if (!item) throw new Error(`L’étape « ${title} » n’est pas dans la liste.`);
  return item;
}

/** Ce que la page dit d'un palier : son nom, ses notes, ce qu'il débloque. */
function tiers(title: string): (string | null)[][] {
  return within(step(title))
    .getAllByRole('listitem')
    .map((tier) => Array.from(tier.children, (part) => part.textContent));
}

beforeEach(() => {
  givenBrowserLanguage('fr-FR');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('la page « Comment ça marche »', () => {
  it('explique la boucle en cinq étapes, dans l’ordre', () => {
    openSite('/how-it-works');

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Comment ça marche');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Joue un événement Arrakis',
      'Ta note se calcule',
      'Ta carte change de palier',
      'La saison se termine',
      'La formule est publique',
    ]);
  });

  it('décrit la note réelle : de 60 à 99, trois sous-notes, pleinement jugée à 15 parties', () => {
    openSite('/how-it-works');

    const text = step('Ta note se calcule').textContent;

    expect(text).toContain('de 60 à 99');
    expect(text).toContain('l’impact vient de ton KDA');
    expect(text).toContain('la consistance de tes victoires');
    expect(text).toContain('le clutch mélange les deux');
    expect(text).toContain('15 parties');
  });

  it('donne les notes de chaque palier et ce qu’il débloque ; seuls les badges restent annoncés « bientôt »', () => {
    openSite('/how-it-works');

    expect(tiers('Ta carte change de palier')).toEqual([
      ['Bronze', '< 70', 'La carte de départ.'],
      ['Argent', '70–79', 'Un titre sous ton nom.'],
      ['Or', '80–89', 'Bientôt : jusqu’à trois badges.'],
      ['Élite', '90+', 'Un fond au choix.'],
    ]);
  });

  it('ne promet pas des notes intouchables après la clôture : un admin peut corriger une erreur', () => {
    openSite('/how-it-works');

    expect(step('La saison se termine').textContent).toContain(
      'ses notes ne bougent plus, sauf si un admin corrige une erreur',
    );
  });

  it('donne la part de chaque sous-note dans la note', () => {
    openSite('/how-it-works');

    expect(step('La formule est publique').textContent).toContain(
      'impact 35 %, consistance 35 %, clutch 30 %',
    );
  });

  it('dit où s’inscrire à une In House', () => {
    openSite('/how-it-works');

    expect(step('Joue un événement Arrakis').textContent).toContain(
      'Tu t’inscris aux prochaines In House sur la page de la soirée, avec ton compte Discord.',
    );
  });

  it.each([['le bilan de saison', 'La saison se termine', 'Le bilan de chacun viendra plus tard']])(
    'ne présente pas %s comme déjà là',
    (_what, title, announced) => {
      openSite('/how-it-works');

      expect(step(title).textContent).toContain(announced);
    },
  );

  // Le bilan de saison n'a pas encore de page.
  it('ne mène qu’aux notes de patch, sans lien vers une page qui n’existe pas', () => {
    openSite('/how-it-works');

    const page = within(screen.getByRole('main'));

    expect(page.getByRole('heading', { level: 1 }).textContent).toBe('Comment ça marche');
    expect(
      page.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([['Notes de patch', '/patch-notes']]);
    expect(page.queryAllByRole('button')).toEqual([]);
  });

  it('se lit aussi en anglais', () => {
    givenBrowserLanguage('en-GB');

    openSite('/how-it-works');

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('How it works');
    expect(tiers('Your card changes tier')).toEqual([
      ['Bronze', '< 70', 'The starting card.'],
      ['Silver', '70–79', 'A title under your name.'],
      ['Gold', '80–89', 'Coming soon: up to three badges.'],
      ['Elite', '90+', 'A background of your choice.'],
    ]);
  });
});
