import type {
  CommandLogEntry,
  DiscordAccount,
  DiscordConfig,
  EditionDetails,
  NewPatchNote,
  CommandServices,
  Registration,
  RosterStatus,
  SeasonStatus,
} from '#application/index.ts';
import type {
  BadgeAward,
  Career,
  Division,
  PatchNoteShift,
  PerformanceFact,
  RiotAccount,
  ScheduledMatchFact,
  ScheduledMatchResult,
  SeasonReward,
  SeriesFact,
} from '#domain/index.ts';

/** L'heure que donne l'horloge des tests. */
export const NOW = new Date('2026-11-22T20:00:00.000Z');

/** Ce qu'une organisation d'essai contient, une fois créée par le harnais. */
export interface SeededOrganizations {
  /** L'organisation du jeu d'essai, dont `LEAGUE_ID` est une édition. */
  readonly organizationId: string;
  /** Un admin de cette organisation. */
  readonly adminId: string;
  /** Un simple membre de cette organisation. */
  readonly memberId: string;
  /** Une autre organisation, sans édition, et son admin. */
  readonly otherOrganizationId: string;
  readonly otherAdminId: string;
}

/** Une publication telle qu'écrite : la base ne garde pas qui elle a désigné, l'édition le dit. */
export interface PublicationRecord {
  readonly editionId: string;
  readonly matchIds: readonly string[];
  readonly publishedAt: string;
  readonly publishedBy: string;
  readonly designatesEventMvp: boolean;
}

/** Ce qu'une implémentation des ports fournit à la suite de contrat des commandes. */
export interface CommandHarness {
  /** Les services, avec une horloge arrêtée à `NOW`. */
  readonly services: CommandServices;
  /** Crée les organisations d'essai, avec le jeu d'essai, leurs admins et un membre. */
  readonly seed: () => Promise<SeededOrganizations>;
  /** L'utilisateur s'est connecté avec ce compte Discord. */
  readonly connectDiscord: (userId: string, account: DiscordAccount) => Promise<void>;
  /** Donne ce serveur Discord à l'organisation. */
  readonly setDiscordServer: (organizationId: string, discord: DiscordConfig) => Promise<void>;
  /** L'adresse de la photo que Discord a donnée à la dernière connexion de cet utilisateur. */
  readonly setDiscordAvatar: (userId: string, url: string) => Promise<void>;
  /** Les photos que lit le public : joueur → image. */
  readonly shownPhotos: (organizationId: string) => Promise<ReadonlyMap<string, string>>;
  /** Les inscriptions à une édition, triées par pseudo. */
  readonly registrations: (
    organizationId: string,
    editionId: string,
  ) => Promise<readonly Omit<Registration, 'editionId'>[]>;
  /** Les identifiants des inscriptions à une édition, dans le même ordre. */
  readonly registrationIds: (
    organizationId: string,
    editionId: string,
  ) => Promise<readonly string[]>;
  /** La version et la clôture d'une édition, telles qu'écrites. */
  readonly edition: (
    organizationId: string,
    editionId: string,
  ) => Promise<EditionSnapshot | undefined>;
  /** Ce qu'un admin a saisi d'une édition, et son archivage. */
  readonly editionRecord: (
    organizationId: string,
    editionId: string,
  ) => Promise<EditionRecord | undefined>;
  /** Les lignes du journal des commandes de l'organisation. */
  readonly commandLog: (organizationId: string) => Promise<readonly CommandLogEntry[]>;
  /** L'organisation a-t-elle des projections écrites ? */
  readonly hasProjections: (organizationId: string) => Promise<boolean>;
  /** Ajoute à l'édition un match en brouillon, Zéphyr contre Sirocco, et rend son identifiant. */
  readonly addDraftMatch: (organizationId: string, editionId: string) => Promise<string>;
  /**
   * Ajoute à l'édition un match publié où ce joueur seul gagne, au MID, et
   * rend son identifiant. Rien n'est recalculé.
   */
  readonly addPublishedMatch: (
    organizationId: string,
    editionId: string,
    playerId: string,
  ) => Promise<string>;
  /** Un profil tel qu'écrit : son pseudo, son renvoi, son compte Discord, ses alias triés. */
  readonly profile: (
    organizationId: string,
    playerId: string,
  ) => Promise<ProfileRecord | undefined>;
  /** Les performances du joueur, publiées ou en brouillon : leurs matchs, triés. */
  readonly performanceMatchIds: (
    organizationId: string,
    playerId: string,
  ) => Promise<readonly string[]>;
  /** Crée autant de joueurs, sans match, et rend leurs identifiants. */
  readonly addPlayers: (organizationId: string, count: number) => Promise<readonly string[]>;
  /** Un match tel qu'écrit, brouillon ou publié, ses performances triées par ligne puis côté. */
  readonly recordedMatch: (
    organizationId: string,
    matchId: string,
  ) => Promise<RecordedMatch | undefined>;
  /** Désigne le MVP d'un match publié, comme la v1 le faisait. */
  readonly setMatchMvp: (
    organizationId: string,
    matchId: string,
    playerId: string,
  ) => Promise<void>;
  /** Marque le profil `absorbedId` comme fusionné dans `keptId`, sans rien déplacer. */
  readonly markMerged: (
    organizationId: string,
    absorbedId: string,
    keptId: string,
  ) => Promise<void>;
  /** Les matchs que lit le recalcul : les publiés seulement. */
  readonly publishedMatchIds: (organizationId: string) => Promise<readonly string[]>;
  /** Les publications de l'organisation, telles qu'écrites. */
  readonly publications: (organizationId: string) => Promise<readonly PublicationRecord[]>;
  /** Les notes de patch de l'organisation, telles qu'écrites, de la plus ancienne à la plus récente. */
  readonly patchNotes: (organizationId: string) => Promise<readonly PatchNoteRecord[]>;
  /** L'avant/après de chaque note de patch, tel que le recalcul l'a écrit. */
  readonly patchNoteShifts: (organizationId: string) => Promise<readonly PatchNoteShift[]>;
  /** Le MVP de soirée d'une édition, tel que le recalcul le lit ; null sans MVP. */
  readonly eventMvp: (organizationId: string, editionId: string) => Promise<string | null>;
  /** Les récaps des publications, tels que le recalcul les a écrits. */
  readonly recaps: (organizationId: string) => Promise<readonly RecapRecord[]>;
  /** Les badges de tous les joueurs, tels que le recalcul les a écrits. */
  readonly badges: (organizationId: string) => Promise<readonly BadgeAward[]>;
  /** L'état d'une saison : ouverte ou clôturée, et sa date de fin. */
  readonly season: (organizationId: string, seasonId: string) => Promise<SeasonRecord | undefined>;
  /** Les notes de la saison, par joueur, telles que le recalcul les a écrites. */
  readonly seasonRatings: (
    organizationId: string,
    seasonId: string,
  ) => Promise<ReadonlyMap<string, number>>;
  /** Les récompenses de la saison, telles que le recalcul les a écrites : la récompense et ses gagnants. */
  readonly seasonRewards: (
    organizationId: string,
    seasonId: string,
  ) => Promise<readonly (readonly [SeasonReward['kind'], ...string[]])[]>;
  /**
   * Clôt la saison comme les fonctions d'avant l'ADR 0083, qui ne gardent pas de règle des
   * récompenses. Rien n'est recalculé.
   */
  readonly closeSeasonWithoutRewardRules: (
    organizationId: string,
    seasonId: string,
  ) => Promise<void>;
  /**
   * Remplace la note du joueur dans la saison, ou la retire (null) : pour
   * tester un palier sans jouer les matchs qui y mènent.
   */
  readonly setSeasonRating: (
    organizationId: string,
    seasonId: string,
    playerId: string,
    rating: Career['seasonRating'],
  ) => Promise<void>;
  /** La personnalisation d'un joueur telle qu'écrite. */
  readonly customization: (
    organizationId: string,
    playerId: string,
  ) => Promise<StoredCustomization | undefined>;
  /** Écrit une personnalisation, comme la reprise de la v1. */
  readonly setCustomization: (
    organizationId: string,
    playerId: string,
    customization: StoredCustomization,
  ) => Promise<void>;
  /** Les matchs à venir de l'organisation, tels que le recalcul les lit. */
  readonly scheduledMatches: (organizationId: string) => Promise<readonly ScheduledMatchFact[]>;
  /** Quel match publié a joué quel match à venir, tel que le recalcul l'a écrit. */
  readonly scheduledMatchResults: (
    organizationId: string,
  ) => Promise<readonly ScheduledMatchResult[]>;
  /** Une équipe telle qu'écrite. */
  readonly team: (organizationId: string, teamId: string) => Promise<TeamRecord | undefined>;
  /** Les passages du joueur dans des équipes, du plus ancien au plus récent. */
  readonly stints: (organizationId: string, playerId: string) => Promise<readonly StintRecord[]>;
}

/** Une note de patch telle qu'écrite. */
export interface PatchNoteRecord extends NewPatchNote {
  readonly id: string;
}

/** Une édition telle qu'une commande la laisse ; participants triés. */
export interface EditionRecord extends EditionDetails {
  readonly archived: boolean;
}

/** Un récap tel que le recalcul le laisse ; `riserIds` de la plus grosse hausse à la plus petite. */
export interface RecapRecord {
  readonly publicationId: string;
  readonly editionId: string;
  readonly winnerTeam: string | null;
  readonly eventMvpPlayerId: string | null;
  readonly riserIds: readonly string[];
  readonly tierChangeCount: number;
  /** De la meilleure première note à la plus basse. */
  readonly newcomerIds: readonly string[];
}

/** Un match tel qu'une commande le laisse. */
export interface RecordedMatch {
  readonly editionId: string;
  readonly matchNumber: number;
  readonly winnerTeam: string;
  readonly durationSeconds: number;
  readonly draft: boolean;
  readonly isFinal: boolean;
  /** Sa série ; null s'il a été saisi sans. */
  readonly series: SeriesFact | null;
  /** Le MVP du match, que seule la v1 désignait ; null sans MVP. */
  readonly mvpPlayerId: string | null;
  readonly performances: readonly Omit<PerformanceFact, 'matchId'>[];
}

/** Une personnalisation telle que la base la garde : la v1 y a laissé des valeurs libres. */
export interface StoredCustomization {
  readonly title: string | null;
  readonly background: string | null;
  readonly selectedBadges: readonly string[];
  readonly riotAccounts: readonly RiotAccount[];
}

/** Un profil de joueur tel qu'une commande le laisse. */
export interface ProfileRecord {
  readonly nickname: string;
  readonly mergedInto: string | null;
  readonly discordUserId: string | null;
  readonly aliases: readonly string[];
}

/** Le numéro du match qu'ajoute `addPublishedMatch`. */
export const PUBLISHED_MATCH_NUMBER = 3;

/** Une équipe telle qu'une commande la laisse. */
export interface TeamRecord {
  readonly tag: string;
  readonly name: string;
  readonly divisions: readonly Division[];
  readonly color: string | null;
  readonly logoFile: string | null;
  /** Instant ISO de son archivage, ou null. */
  readonly archivedAt: string | null;
  readonly formerTags: readonly string[];
  readonly formerNames: readonly string[];
}

/** Un passage d'un joueur dans une équipe : dates ISO (AAAA-MM-JJ), départ null s'il est en cours. */
export interface StintRecord {
  readonly teamId: string;
  readonly status: RosterStatus;
  readonly joinedOn: string;
  readonly leftOn: string | null;
}

/** Une saison telle qu'une commande la laisse. */
export interface SeasonRecord {
  readonly status: SeasonStatus;
  /** Date ISO (AAAA-MM-JJ) de la clôture, ou null. */
  readonly endDate: string | null;
  /** Date ISO de la fin prévue, ou null. */
  readonly plannedEndDate: string | null;
}

/** Une édition telle qu'une commande la laisse : sa version et sa clôture. */
export interface EditionSnapshot {
  readonly version: number;
  readonly closedAt: string | null;
}

/** Le match en brouillon qu'ajoute `addDraftMatch` : le numéro 2 de l'édition. */
export const DRAFT_MATCH_NUMBER = 2;
