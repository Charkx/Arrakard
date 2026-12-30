import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from '#src/shared/components/Button.tsx';

afterEach(cleanup);

describe('le bouton', () => {
  it('n’envoie pas le formulaire qui l’entoure, sauf si on le demande', () => {
    render(
      <>
        <Button>Annuler</Button>
        <Button type="submit">Enregistrer</Button>
      </>,
    );

    expect(screen.getByRole('button', { name: 'Annuler' }).getAttribute('type')).toBe('button');
    expect(screen.getByRole('button', { name: 'Enregistrer' }).getAttribute('type')).toBe('submit');
  });

  it('est un lien du site quand il mène à une page', () => {
    render(
      <MemoryRouter initialEntries={['/admin/teams']}>
        <Button to="/admin">Ouvrir l’admin</Button>
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Ouvrir l’admin' }).getAttribute('href')).toBe(
      '/admin',
    );
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('est un lien ordinaire quand il mène hors du site', () => {
    render(
      <Button href="https://discord.gg/exemple" rel="noreferrer">
        Rejoindre le Discord
      </Button>,
    );

    const link = screen.getByRole('link', { name: 'Rejoindre le Discord' });
    expect(link.getAttribute('href')).toBe('https://discord.gg/exemple');
    expect(link.getAttribute('rel')).toBe('noreferrer');
  });

  it('donne son élément, pour lui rendre le focus', () => {
    const button = createRef<HTMLButtonElement>();
    const link = createRef<HTMLAnchorElement>();
    render(
      <MemoryRouter>
        <Button ref={button}>Archiver</Button>
        <Button ref={link} to="/login">
          Se connecter
        </Button>
      </MemoryRouter>,
    );

    button.current?.focus();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Archiver' }));
    link.current?.focus();
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Se connecter' }));
  });

  it('désactivé, ne répond plus au clic', () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Complet
      </Button>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Complet' }));

    expect(onClick).not.toHaveBeenCalled();
  });

  it('avec `aria-disabled`, garde le focus et laisse la page décider du clic', () => {
    const onClick = vi.fn();
    render(
      <Button aria-disabled onClick={onClick}>
        Enregistrer
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Enregistrer' });

    button.focus();
    fireEvent.click(button);

    expect(document.activeElement).toBe(button);
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('est principal par défaut, et garde la classe de la page qui le place', () => {
    render(
      <>
        <Button>Publier</Button>
        <Button variant="quiet" className="admin-registration-remove">
          Retirer
        </Button>
      </>,
    );

    expect(screen.getByRole('button', { name: 'Publier' }).className).toBe(
      'ak-button ak-button--primary',
    );
    expect(screen.getByRole('button', { name: 'Retirer' }).className).toBe(
      'ak-button ak-button--quiet admin-registration-remove',
    );
  });
});
