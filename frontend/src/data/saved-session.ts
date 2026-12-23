/** Où la bibliothèque de connexion range la session, dans le navigateur. */
export const SESSION_KEY = 'arrakis_auth';

/** Une session est-elle enregistrée ? On regarde si la clé existe, sans lire ce qu'elle contient. */
export function hasSavedSession(): boolean {
  try {
    return SESSION_KEY in localStorage;
  } catch {
    // Le navigateur refuse le stockage : aucune session n'a pu y être gardée.
    return false;
  }
}
