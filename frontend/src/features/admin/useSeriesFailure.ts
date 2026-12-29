import { CommandFailed } from '../../data/admin-source.ts';
import { useI18n } from '../../shared/i18n/i18n.tsx';

/**
 * Envoie une commande qui parle de séries. Un serveur qui n'a pas encore leur mise à jour refuse
 * ce qu'il ne connaît pas, sans phrase pour l'admin : on lui dit ce qu'il en est.
 */
export function useSeriesFailure(): <T>(command: () => Promise<T>) => Promise<T> {
  const { t } = useI18n();
  return async (command) => {
    try {
      return await command();
    } catch (error) {
      if (error instanceof CommandFailed && error.reason === 'invalid_input') {
        throw new CommandFailed(t('admin.series.notUnderstood'), error.reason);
      }
      throw error;
    }
  };
}
