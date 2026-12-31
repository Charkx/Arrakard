import { useEffect, useRef, useState } from 'react';
import { focusArea } from '../focus.ts';
import { useI18n } from '../i18n/i18n.tsx';
import './layout.css';

/** Une partie de la page : l'`id` de sa section, qui porte aussi `ak-jump-target`. */
export interface JumpPart {
  readonly id: string;
  readonly label: string;
}

/** On lit la dernière partie qui commence au-dessus de cette hauteur, en px (maquette). */
const READING_LINE = 190;

/** Sur un petit écran, une barre qui suit le défilement et mène aux parties de la page. */
export function Jumps({
  parts,
  className = '',
}: {
  readonly parts: readonly JumpPart[];
  /** Pour ses marges : chaque page a son propre écart entre les blocs. */
  readonly className?: string;
}) {
  const { t } = useI18n();
  const { bar, current } = useCurrentPart(parts);
  // Pour une ou deux parties, la page se parcourt aussi vite sans barre.
  if (parts.length < 3) return null;
  return (
    <nav ref={bar} className={`ak-jumps ${className}`} aria-label={t('jump.label')}>
      {parts.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-current={id === current ? 'true' : undefined}
          onClick={() => {
            const section = document.getElementById(id);
            section?.scrollIntoView();
            focusArea(section, { preventScroll: true });
          }}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}

/** La partie qu'on lit, et son bouton amené dans la barre ; null au-dessus de la première. */
function useCurrentPart(parts: readonly JumpPart[]) {
  const bar = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState<string | null>(null);
  // En texte : la liste est refaite à chaque affichage, ses `id` ne changent presque jamais.
  const ids = parts.map(({ id }) => id).join(' ');

  useEffect(() => {
    const look = () => {
      // Cachée sur grand écran, ou absente : rien à mesurer.
      if (!bar.current?.offsetHeight) return;
      const all = ids.split(' ');
      // Quatre pixels de marge : le navigateur arrondit ces mesures.
      const isAtEnd =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      const read = all.findLast((id) => {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        return isAtEnd || (top !== undefined && top < READING_LINE);
      });
      setCurrent(read ?? null);
    };
    look();
    window.addEventListener('scroll', look, { passive: true });
    return () => {
      window.removeEventListener('scroll', look);
    };
  }, [ids]);

  useEffect(() => {
    const button = bar.current?.querySelector<HTMLElement>('[aria-current]');
    if (!bar.current || !button) return;
    // Seule la barre défile, jamais la page, et sans animation.
    bar.current.scrollLeft = button.offsetLeft - (bar.current.clientWidth - button.offsetWidth) / 2;
  }, [current]);

  return { bar, current };
}
