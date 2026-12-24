import { screen } from '@testing-library/react';

/** Ce que la page annonce ; l'adresse, affichée par `openSite`, n'en est pas. */
export const announced = () =>
  screen
    .queryAllByRole('status')
    .filter((status) => !status.matches('output'))
    .map((status) => status.textContent);

export const pageTitle = () => screen.getByRole('heading', { level: 1 }).textContent;
export const retryButton = () => screen.findByRole('button', { name: 'Réessayer' });

/** Une lecture sans réponse, et une lecture refusée. */
export const forever = () => new Promise<never>(() => undefined);
export const down = () => Promise.reject(new Error('Base injoignable'));
