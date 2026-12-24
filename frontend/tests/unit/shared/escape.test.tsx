import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useEscape } from '#src/shared/escape.ts';

afterEach(cleanup);

function Closable({ onEscape }: { readonly onEscape: () => void }) {
  useEscape(true, onEscape);
  return null;
}
const escape = (init = {}) => fireEvent.keyDown(document.body, { key: 'Escape', ...init });

describe('la touche Échap', () => {
  it('ne ferme que la dernière chose ouverte, puis celle d’avant', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(<Closable key="1" onEscape={first} />);
    rerender(
      <>
        <Closable key="1" onEscape={first} />
        <Closable key="2" onEscape={second} />
      </>,
    );

    escape();
    expect(second).toHaveBeenCalledOnce();
    expect(first).not.toHaveBeenCalled();

    rerender(<Closable key="1" onEscape={first} />);
    escape();
    expect(first).toHaveBeenCalledOnce();
  });

  it('laisse finir une saisie composée', () => {
    const close = vi.fn();
    render(<Closable onEscape={close} />);

    escape({ isComposing: true });

    expect(close).not.toHaveBeenCalled();
  });
});
