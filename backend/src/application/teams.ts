import type { Division, KnownAs, KnownTeam, TeamFact, TeamIdentity } from '../domain/index.ts';
import { CommandRejected } from './command.ts';

/** Titulaire, remplaçant ou coach. */
export type RosterStatus = 'starter' | 'sub' | 'coach';

/** Une nouvelle équipe. */
export interface NewTeam {
  /** Son tag d'équipe, 2 à 4 majuscules (« ARK »). */
  readonly tag: string;
  readonly name: string;
  /** Ses divisions de ligue, peut-être aucune. */
  readonly divisions: readonly Division[];
}

/** Ce qu'une commande lit d'une équipe. */
export interface TeamState {
  /** Ses divisions de ligue, peut-être aucune. */
  readonly divisions: readonly Division[];
  readonly archived: boolean;
}

/** La place d'un joueur dans une équipe : quelle équipe, avec quel statut. */
export interface RosterPlace {
  readonly teamId: string;
  readonly status: RosterStatus;
}

/** Ce qu'une commande lit d'un joueur : sa place actuelle, null s'il est sans équipe. */
export interface PlayerPlace {
  readonly place: RosterPlace | null;
}

/**
 * Lit et écrit les équipes d'une organisation et leurs passages. Un passage
 * va de l'arrivée d'un joueur dans une équipe à son départ ; l'historique
 * d'équipes est la suite de ses passages (ADR 0033).
 */
export interface TeamRepository {
  /** L'équipe de cette organisation, ou `undefined` si elle n'y est pas. */
  find(organizationId: string, teamId: string): Promise<TeamState | undefined>;
  /** Toutes les équipes, archivées comprises, avec leurs anciens noms ; par identifiant. */
  all(organizationId: string): Promise<readonly TeamFact[]>;
  /** Crée l'équipe et rend son identifiant. */
  create(organizationId: string, team: NewTeam): Promise<string>;
  /** Donne à l'équipe ce tag et ce nom, et retient ces anciens (ADR 0068). */
  rename(organizationId: string, teamId: string, identity: TeamIdentity): Promise<void>;
  /** Donne sa couleur à l'équipe, ou la retire (null). */
  changeColor(organizationId: string, teamId: string, color: string | null): Promise<void>;
  /** Le nom de son logo ; null si elle n'en a pas. */
  logoFile(organizationId: string, teamId: string): Promise<string | null>;
  /** Donne à l'équipe ce logo, ou le retire (null) ; rend celui qu'elle avait. */
  changeLogo(organizationId: string, teamId: string, file: string | null): Promise<string | null>;
  /** Remplace ses divisions par celles-ci. */
  changeDivisions(
    organizationId: string,
    teamId: string,
    divisions: readonly Division[],
  ): Promise<void>;
  /**
   * L'archive à cet instant ISO, et termine ce jour-là (AAAA-MM-JJ) les
   * passages en cours de ses joueurs.
   */
  archive(organizationId: string, teamId: string, archivedAt: string, on: string): Promise<void>;
  /** Annule son archivage, sans rouvrir les passages qu'il a terminés. */
  restore(organizationId: string, teamId: string): Promise<void>;
  /**
   * Le joueur de cette organisation et son passage en cours, ou `undefined`,
   * aussi pour un profil fusionné : il n'est plus un joueur, mais un renvoi.
   */
  playerPlace(organizationId: string, playerId: string): Promise<PlayerPlace | undefined>;
  /**
   * Termine ce jour-là le passage en cours du joueur, s'il en a un, et en
   * commence un nouveau à cette place, sauf si `to` est null.
   */
  transfer(
    organizationId: string,
    playerId: string,
    to: RosterPlace | null,
    on: string,
  ): Promise<void>;
}

const KNOWN_AS: Readonly<Record<KnownAs, string>> = {
  tag: 'le tag',
  name: 'le nom',
  formerTag: 'un ancien tag',
  formerName: 'un ancien nom',
};

/** Le refus d'un texte qui désigne déjà une autre équipe (ADR 0068) : il dit laquelle. */
export const teamTextTaken = (text: string, { team, as }: KnownTeam): CommandRejected =>
  new CommandRejected(
    'conflict',
    `« ${text} » est déjà ${KNOWN_AS[as]} de l’équipe ${team.tag} · ${team.name}${team.archived ? ' (archivée)' : ''}.`,
  );
