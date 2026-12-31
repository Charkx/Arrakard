import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { useDialog } from '#src/shared/components/dialog.ts';

afterEach(cleanup);

function Window({ canClose }: { readonly canClose: boolean }) {
  const { props } = useDialog(
    () => undefined,
    () => canClose,
  );
  return <dialog {...props} />;
}

it.each([
  ['retient', false],
  ['laisse faire', true],
])('%s le navigateur qui veut fermer la fenêtre (canClose : %s)', (_case, canClose) => {
  render(<Window canClose={canClose} />);

  const goesOn = fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));

  expect(goesOn).toBe(canClose);
});
