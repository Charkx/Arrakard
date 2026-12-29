import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { I18nProvider } from '#src/shared/i18n/i18n.tsx';
import { PlayerAvatar } from '#src/shared/identity/PlayerAvatar.tsx';

afterEach(cleanup);

// La couleur du palier ne s'observe que par la classe qui la porte : jsdom ne
// calcule aucun style. C'est la trace publique de la brique.
describe('l’avatar d’un joueur', () => {
  it('montre les initiales du pseudo', () => {
    render(<PlayerAvatar playerId={null} nickname="Grand Largue" tier="gold" />);

    expect(screen.getByText('GL')).toBeDefined();
  });

  it('garde une initiale lisible pour un pseudo d’un seul caractère', () => {
    render(<PlayerAvatar playerId={null} nickname="Ω" tier="bronze" />);

    expect(screen.getByText('Ω')).toBeDefined();
  });

  it('ne garde que deux lettres d’un pseudo très long', () => {
    render(<PlayerAvatar playerId={null} nickname="Lanternedesdunesdhiver" tier="silver" />);

    expect(screen.getByText('LA')).toBeDefined();
  });

  it('est détouré de la couleur du palier', () => {
    render(<PlayerAvatar playerId={null} nickname="Lanterne" tier="elite" />);

    expect(screen.getByText('LA').className).toContain('ak-avatar--elite');
  });

  it('reste neutre pour un joueur sans note', () => {
    render(<PlayerAvatar playerId={null} nickname="Lanterne" tier={null} />);

    expect(screen.getByText('LA').className).toContain('ak-avatar--unrated');
  });

  it('est décoratif quand le nom du joueur est écrit à côté', () => {
    render(<PlayerAvatar playerId={null} nickname="Lanterne" tier="gold" />);

    expect(screen.getByText('LA').getAttribute('aria-hidden')).toBe('true');
  });

  it('donne un nom à l’icône du rôle, que lit un lecteur d’écran', () => {
    render(
      <I18nProvider>
        <PlayerAvatar playerId={null} nickname="Lanterne" tier="gold" role="JGL" />
      </I18nProvider>,
    );

    expect(screen.getByRole('img', { name: 'Jungle' })).toBeDefined();
  });

  it('n’a pas d’icône quand le rôle n’est pas connu', () => {
    render(<PlayerAvatar playerId={null} nickname="Lanterne" tier={null} />);

    expect(screen.queryByRole('img')).toBeNull();
  });
});
