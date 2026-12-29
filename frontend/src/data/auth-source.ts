import type { DesiredRole, Tier } from '@arrakis/backend/domain';
import type { CustomizationChange, MyCustomization } from '../features/player/customization.ts';
import { loadOnce } from './load-once.ts';
import { hasSavedSession } from './saved-session.ts';

/** Le rôle d'un utilisateur dans l'organisation (ADR 0008). */
export type MemberRole = 'admin' | 'member';

/** L'utilisateur connecté, et son rôle ; `null` s'il n'est pas sur le serveur Discord. */
export interface SignedInUser {
  /** L'identifiant du compte sur le site, pour distinguer deux comptes. Ce n'est pas celui de Discord. */
  readonly accountId: string;
  readonly name: string;
  readonly role: MemberRole | null;
  /** Son rôle admin n'a pas été revérifié depuis 7 jours : il doit se reconnecter (ADR 0030). */
  readonly adminExpired: boolean;
}

/** La carte liée au compte Discord de l'utilisateur connecté (ADR 0053). */
export interface MyCard {
  readonly playerId: string;
  readonly nickname: string;
  /** Sa note de la saison active ; null s'il n'y a pas joué, ou entre deux saisons. */
  readonly seasonRating: { readonly rating: number; readonly tier: Tier } | null;
}

/** Ce que devient sa photo : montrée, retirée, absente chez Discord, ou pas copiée à cause d'une panne. */
export type PhotoStatus = 'shown' | 'removed' | 'none' | 'unavailable';

/** Discord a renvoyé le site ici, et la connexion n'a pas abouti. */
export class SignInFailed extends Error {}

/** La connexion. Le site passe par Supabase Auth ; les tests, par une connexion simulée. */
export interface AuthSource {
  /**
   * Une session est-elle enregistrée dans ce navigateur ? Répond sans réseau et
   * sans charger la bibliothèque de connexion (ADR 0024). Elle peut être périmée :
   * seul `currentUser` le sait.
   */
  hasSavedSession(): boolean;
  /**
   * L'utilisateur connecté, ou null. Au retour de Discord, termine la
   * connexion et fait revérifier son rôle par le serveur (ADR 0030) ; si elle
   * n'aboutit pas, échoue une fois avec `SignInFailed`, puis rend l'état réel.
   */
  currentUser(): Promise<SignedInUser | null>;
  /** Sa carte, ou null si aucune n'est liée à son compte. Échoue si on ne peut pas le savoir. */
  myCard(): Promise<MyCard | null>;
  /**
   * Le rôle qu'il a choisi en s'inscrivant à cette édition, ou null s'il n'y est
   * pas inscrit (ADR 0054). Échoue si on ne peut pas le savoir.
   */
  myRegistration(editionId: string): Promise<DesiredRole | null>;
  /** L'inscrit à cette édition, ou change son rôle. Un refus est un `CommandFailed`. */
  register(editionId: string, role: DesiredRole): Promise<void>;
  /** Annule son inscription. */
  unregister(editionId: string): Promise<void>;
  /** Ses choix pour sa carte, comptes Riot privés compris (ADR 0055). Échoue si on ne peut pas le savoir. */
  myCustomization(): Promise<MyCustomization>;
  /** Personnalise sa carte. Un refus est un `CommandFailed`. */
  customizeCard(change: CustomizationChange): Promise<void>;
  /** Remet sa photo Discord sur le site, ou l'en retire (ADR 0075). Un refus est un `CommandFailed`. */
  changePhoto(shown: boolean): Promise<PhotoStatus>;
  /** Part se connecter chez Discord ; le site revient ensuite sur `/login`. */
  signIn(): Promise<void>;
  signOut(): Promise<void>;
}

/**
 * Une connexion chargée au premier usage : la bibliothèque de connexion
 * n'alourdit pas les pages publiques (ADR 0024).
 */
export function lazyAuthSource(load: () => Promise<AuthSource>): AuthSource {
  const source = loadOnce(load);
  return {
    hasSavedSession,
    currentUser: async () => (await source()).currentUser(),
    myCard: async () => (await source()).myCard(),
    myRegistration: async (editionId) => (await source()).myRegistration(editionId),
    register: async (editionId, role) => (await source()).register(editionId, role),
    unregister: async (editionId) => (await source()).unregister(editionId),
    myCustomization: async () => (await source()).myCustomization(),
    customizeCard: async (change) => (await source()).customizeCard(change),
    changePhoto: async (shown) => (await source()).changePhoto(shown),
    signIn: async () => (await source()).signIn(),
    signOut: async () => (await source()).signOut(),
  };
}
