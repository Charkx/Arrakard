import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuthSource } from '../../data/DataContext.tsx';
import { rememberReturnPath } from '../../data/discord-return.ts';
import { Button } from '../../shared/components/Button.tsx';
import { useI18n } from '../../shared/i18n/i18n.tsx';

/** Un message, et de quoi se reconnecter pour revenir à la même page. */
export function SignInAgain({ message }: { readonly message: string }) {
  const { t } = useI18n();
  const auth = useAuthSource();
  const { pathname, search } = useLocation();
  const [failed, setFailed] = useState(false);
  return (
    <div className="cc-group">
      <p className="reg-note reg-failure" role="alert">
        {failed ? t('registration.failure.signIn') : message}
      </p>
      <Button
        onClick={() => {
          rememberReturnPath(`${pathname}${search}`);
          auth.signIn().catch(() => {
            setFailed(true);
          });
        }}
      >
        {t('registration.signInAgain')}
      </Button>
    </div>
  );
}
