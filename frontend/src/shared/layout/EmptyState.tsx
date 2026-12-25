import type { ReactNode } from 'react';
import { Block } from './Block.tsx';

/** Le bloc d'une page ou d'une liste qui n'a rien à montrer : quoi, puis pourquoi. */
export function EmptyState({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <Block>
      <div className="empty-state">
        <strong>{title}</strong>
        {children}
      </div>
    </Block>
  );
}
