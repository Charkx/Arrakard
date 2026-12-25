const MARK = '**';

/** Une phrase du dictionnaire : ce qui est entre deux « ** » est en gras. */
export function Sentence({ text }: { readonly text: string }) {
  return text.split(MARK).map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part));
}

/** La même, en texte simple. */
export const withoutMarks = (text: string): string => text.replaceAll(MARK, '');
