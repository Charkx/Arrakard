import { fireEvent } from '@testing-library/react';

/** Active un bouton comme un vrai navigateur : il prend le focus, puis reçoit le clic. */
export function press(button: HTMLElement): void {
  button.focus();
  fireEvent.click(button);
}
