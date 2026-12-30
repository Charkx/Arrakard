import { Button } from '../components/Button.tsx';
import { Block } from './Block.tsx';
import './layout.css';

/** Un échec dit en une phrase, avec le bouton qui permet d'en sortir. */
export function Failure({
  message,
  action,
  onAction,
  inBlock = true,
}: {
  readonly message: string;
  readonly action: string;
  readonly onAction: () => void;
  /** Faux quand il est déjà dans un bloc. */
  readonly inBlock?: boolean;
}) {
  const content = (
    <div className="empty-state">
      <p role="alert">{message}</p>
      <Button variant="quiet" onClick={onAction}>
        {action}
      </Button>
    </div>
  );
  return inBlock ? <Block>{content}</Block> : content;
}
