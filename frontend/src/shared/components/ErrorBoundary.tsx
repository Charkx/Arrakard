import { Component, type ReactNode } from 'react';
import { useI18n } from '../i18n/i18n.tsx';
import { Block } from '../layout/Block.tsx';

/**
 * Une page qui plante à l'affichage laisse un message, pas un écran blanc. React
 * n'attrape ces erreurs que dans une classe. `resetKey` : une autre adresse repart de zéro.
 */
export class ErrorBoundary extends Component<
  { readonly resetKey?: string; readonly children: ReactNode },
  { readonly failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidUpdate(before: { readonly resetKey?: string }) {
    if (this.state.failed && before.resetKey !== this.props.resetKey) {
      this.setState({ failed: false });
    }
  }

  override render() {
    return this.state.failed ? <Crashed /> : this.props.children;
  }
}

/** Recharger, et pas relire : après une mise en ligne, c'est le code de la page qui a pu changer. */
function Crashed() {
  const { t } = useI18n();
  return (
    <div className="ak-crashed">
      <h1 className="page-title">{t('crash.title')}</h1>
      <Block>
        <div className="empty-state">
          <p role="alert">{t('crash.message')}</p>
          <button
            type="button"
            className="ak-retry"
            onClick={() => {
              window.location.reload();
            }}
          >
            {t('crash.reload')}
          </button>
        </div>
      </Block>
    </div>
  );
}
