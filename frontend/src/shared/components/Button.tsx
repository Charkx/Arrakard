import type { ComponentPropsWithRef } from 'react';
import { Link } from 'react-router-dom';
import './button.css';

interface Look {
  /** L'action de la page, une action à côté d'elle, ou une action qui se lit comme un lien. */
  readonly variant?: 'primary' | 'quiet' | 'text';
}

type ButtonProps = Look &
  (
    | ComponentPropsWithRef<typeof Link>
    | (ComponentPropsWithRef<'a'> & { readonly href: string; readonly to?: never })
    | (ComponentPropsWithRef<'button'> & { readonly href?: never; readonly to?: never })
  );

/**
 * Le bouton du site. Avec `to`, c'est un lien vers une page ; avec `href`, un lien vers un
 * autre site. `aria-disabled` le grise sans lui prendre le focus du clavier : la page refuse
 * alors le clic elle-même.
 */
export function Button({ variant = 'primary', className, ...props }: ButtonProps) {
  const look = `ak-button ak-button--${variant}${className === undefined ? '' : ` ${className}`}`;
  if (props.to !== undefined) return <Link {...props} className={look} />;
  if (props.href !== undefined) return <a {...props} className={look} />;
  return <button type="button" {...props} className={look} />;
}
