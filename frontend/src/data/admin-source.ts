import type {
  Division,
  ImportDecisions,
  NumberedRow,
  RatingRulesName,
  ScheduledMatchRuling,
  SeriesChoice,
  SeriesDetails,
} from '@arrakis/backend/domain';
import type { ImportDirectoryView } from '../features/admin/import-review.ts';
import type {
  AdminEdition,
  DraftMatch,
  EditionChange,
  LatestRules,
} from '../features/admin/admin.ts';
import type {
  EditionMatch,
  MatchChange,
  SheetInSeries,
} from '../features/admin/edition-matches.ts';
import type { ScheduledEntry, ScheduledForm } from '../features/admin/scheduled.ts';
import type { AdminRegistration } from '../features/admin/registrations.ts';
import type { EditionDetails, EditionForm } from '../features/admin/edition-form.ts';
import type { AdminProfile } from '../features/admin/profiles.ts';
import type { NamedPreview, PublicationResult } from '../features/admin/preview.ts';
import type { NamedSimulation, PatchNoteText } from '../features/admin/simulation.ts';
import type { RosterPlace, Rosters } from '../features/admin/teams.ts';
import { loadOnce } from './load-once.ts';

/** La saison ouverte de l'organisation (ADR 0014). */
export interface ActiveSeason {
  readonly id: string;
  readonly name: string;
}

/**
 * Une commande refusée par le serveur, avec l'explication qu'il donne et sa
 * raison (le champ `error`, ADR 0026), quand il en donne une.
 */
export class CommandFailed extends Error {
  constructor(
    message: string,
    readonly reason?: string,
  ) {
    super(message);
    this.name = 'CommandFailed';
  }

  /** L'édition, ou la liste des chaînes, a changé depuis sa lecture : il faut la relire. */
  get staleVersion(): boolean {
    return this.reason === 'stale_version';
  }
}

/**
 * Ce que l'espace admin lit et envoie, avec les droits de l'admin connecté :
 * ce que le public ne voit pas (ADR 0031), et les commandes (ADR 0026).
 */
export interface AdminSource {
  /** Les éditions de l'organisation, brouillons comptés. Refusé à qui n'est pas admin. */
  editions(): Promise<AdminEdition[]>;
  /** Les matchs en brouillon d'une édition, par numéro. Refusé à qui n'est pas admin. */
  draftMatches(editionId: string): Promise<DraftMatch[]>;
  /** Tous les matchs d'une édition, publiés ou en brouillon, par numéro, avec leur feuille. */
  editionMatches(editionId: string): Promise<EditionMatch[]>;
  /** Ses inscrits, avec de quoi les retirer ; null si la base n'a pas encore la fonction. */
  registrations(editionId: string): Promise<readonly AdminRegistration[] | null>;
  /** Retire un inscrit, jusqu'aux premiers résultats publiés (ADR 0054). */
  removeRegistration(editionId: string, registrationId: string): Promise<void>;
  /** La dernière commande sur l'édition, d'après le journal ; null s'il n'en a aucune. */
  lastEditionChange(editionId: string): Promise<EditionChange | null>;
  /** La dernière formule (glossaire, ADR 0060). */
  latestRules(): Promise<LatestRules>;
  /** La saison ouverte, ou null entre deux saisons. */
  activeSeason(): Promise<ActiveSeason | null>;
  /** Ouvre une saison ; refuse (`CommandFailed`) tant qu'une autre est ouverte. */
  openSeason(name: string, year: number): Promise<void>;
  /** Clôture une saison : ses notes sont figées. */
  closeSeason(seasonId: string): Promise<void>;
  /** Les équipes, les archivées à part, et tous les joueurs avec leur passage en cours. */
  rosters(): Promise<Rosters>;
  /** Crée une équipe ; refuse un tag déjà pris. */
  createTeam(tag: string, name: string, divisions: readonly Division[]): Promise<void>;
  /** Transfère un joueur à cette place, ou hors de toute équipe (null). */
  transferPlayer(playerId: string, to: RosterPlace | null): Promise<void>;
  /** Donne sa couleur (#rrggbb) à l'écu d'une équipe, ou la retire (null). */
  changeTeamColor(teamId: string, color: string | null): Promise<void>;
  /** Donne son logo à une équipe (une image en base64), ou le retire (null). */
  changeTeamLogo(teamId: string, image: string | null): Promise<void>;
  /** Change les divisions d'une équipe : elle a désormais celles-ci, et elles seules. */
  changeTeamDivisions(teamId: string, divisions: readonly Division[]): Promise<void>;
  /** Change le tag et le nom d'une équipe ; ses matchs restent les siens (ADR 0068). */
  renameTeam(teamId: string, tag: string, name: string): Promise<void>;
  /** Archive une équipe : ses joueurs la quittent. */
  archiveTeam(teamId: string): Promise<void>;
  /** Restaure une équipe archivée, sans ses anciens joueurs. */
  restoreTeam(teamId: string): Promise<void>;
  /** Les profils non fusionnés, par pseudo, avec leur compte Discord. */
  profiles(): Promise<AdminProfile[]>;
  /** Fusionne le profil en double dans celui qui reste. */
  mergePlayers(absorbedId: string, keptId: string): Promise<void>;
  /** Lie la carte à ce compte Discord, ou la délie (null). */
  linkDiscordAccount(playerId: string, discordUserId: string | null): Promise<void>;
  /**
   * Renomme un joueur : son ancien pseudo devient un alias. Refuse avec la raison `homonym` si un
   * autre joueur est connu sous ce pseudo, sauf si l'admin l'accepte.
   */
  renamePlayer(playerId: string, nickname: string, homonymAccepted: boolean): Promise<void>;
  /** Le formulaire d'une édition : elle (ou null pour en créer une), les saisons, les joueurs. */
  editionForm(editionId: string | null): Promise<EditionForm>;
  /** Crée une édition et rend son identifiant. */
  createEdition(details: EditionDetails): Promise<string>;
  /** Modifie une édition, à la version que l'admin a sous les yeux. */
  updateEdition(editionId: string, version: number, details: EditionDetails): Promise<void>;
  /** Clôture une édition que les faits ne suffisent pas à terminer (ADR 0013). */
  closeEdition(editionId: string, version: number): Promise<void>;
  /** Saisit un match en brouillon ; rend son numéro dans l'édition. */
  recordMatch(
    editionId: string,
    version: number,
    match: SheetInSeries<SeriesChoice>,
  ): Promise<number>;
  /** Remplace la feuille d'un match, publié ou en brouillon (ADR 0049). */
  correctMatch(
    editionId: string,
    version: number,
    matchId: string,
    match: SheetInSeries,
  ): Promise<MatchChange>;
  /** Change le tour, la journée et le format d'une série, pour toutes ses manches (ADR 0074). */
  correctSeries(
    editionId: string,
    version: number,
    seriesId: string,
    details: SeriesDetails,
  ): Promise<void>;
  /** Supprime un match, publié ou en brouillon (ADR 0049). */
  deleteMatch(editionId: string, version: number, matchId: string): Promise<MatchChange>;
  /** Change le MVP de soirée sans rien publier, ou le retire (null) (ADR 0050). */
  changeEventMvp(
    editionId: string,
    version: number,
    eventMvpPlayerId: string | null,
  ): Promise<void>;
  /** Les matchs à venir d'une ligue, joués ou non ; null si la base n'a pas encore la vue. */
  scheduledMatches(editionId: string): Promise<ScheduledForm | null>;
  /** Saisit un match à venir, public tout de suite (ADR 0062). */
  scheduleMatch(editionId: string, version: number, match: ScheduledEntry): Promise<void>;
  /** Corrige un match à venir, même déjà joué. */
  correctScheduledMatch(
    editionId: string,
    version: number,
    scheduledMatchId: string,
    match: ScheduledEntry,
  ): Promise<void>;
  /** Le marque annulé ou perdu par forfait ; null : il est de nouveau à jouer (ADR 0064). */
  ruleScheduledMatch(
    editionId: string,
    version: number,
    scheduledMatchId: string,
    ruling: ScheduledMatchRuling | null,
  ): Promise<void>;
  /** Supprime un match à venir qui n'a pas été joué. */
  deleteScheduledMatch(editionId: string, version: number, scheduledMatchId: string): Promise<void>;
  /** Les joueurs et les équipes connus, pour montrer ce qu'un import devra décider. */
  importDirectory(): Promise<ImportDirectoryView>;
  /** Le nom de l'édition où ces lignes ont déjà été importées, ou null (ADR 0039). */
  importedIn(rows: readonly NumberedRow[]): Promise<string | null>;
  /** Importe les lignes du fichier Excel d'une édition sans match, avec les décisions de l'admin. */
  importEdition(
    editionId: string,
    version: number,
    rows: readonly NumberedRow[],
    decisions: ImportDecisions,
  ): Promise<ImportSummary>;
  /** Ce que publier les brouillons d'une édition changera (ADR 0042). */
  publicationPreview(editionId: string): Promise<NamedPreview>;
  /**
   * Publie les brouillons de l'édition, puis l'annonce ; rend le récap et le
   * sort de l'annonce (ADR 0046). Sans MVP choisi, l'édition garde le sien.
   */
  publishEdition(
    editionId: string,
    version: number,
    eventMvpPlayerId: string | null,
  ): Promise<PublicationResult>;
  /** Ce que cette formule changerait aux notes de la saison active, sans rien écrire (ADR 0042). */
  simulateRules(rules: RatingRulesName): Promise<NamedSimulation>;
  /** Publie une note de patch : cette formule entre en vigueur (ADR 0060). */
  publishPatchNote(rules: RatingRulesName, text: PatchNoteText): Promise<void>;
  /** Les noms des chaînes Twitch suivies, dans l'ordre ; null si la base n'a pas encore la table. */
  followedChannels(): Promise<readonly string[] | null>;
  /** Suit une chaîne, par son nom ou son adresse ; refusé si Twitch ne la connaît pas ou se tait. */
  followChannel(channel: string): Promise<void>;
  /** Ne suit plus une chaîne. */
  unfollowChannel(login: string): Promise<void>;
  /** Change l'ordre des chaînes : la liste que l'admin a lue, puis la nouvelle. */
  reorderFollowedChannels(before: readonly string[], after: readonly string[]): Promise<void>;
  /** Archive une édition sans match. */
  archiveEdition(editionId: string, version: number): Promise<void>;
}

/** Une source chargée au premier usage, avec la connexion (ADR 0024). */
export function lazyAdminSource(load: () => Promise<AdminSource>): AdminSource {
  const source = loadOnce(load);
  return {
    editions: async () => (await source()).editions(),
    draftMatches: async (editionId) => (await source()).draftMatches(editionId),
    editionMatches: async (editionId) => (await source()).editionMatches(editionId),
    registrations: async (editionId) => (await source()).registrations(editionId),
    removeRegistration: async (editionId, registrationId) =>
      (await source()).removeRegistration(editionId, registrationId),
    lastEditionChange: async (editionId) => (await source()).lastEditionChange(editionId),
    latestRules: async () => (await source()).latestRules(),
    activeSeason: async () => (await source()).activeSeason(),
    openSeason: async (name, year) => (await source()).openSeason(name, year),
    closeSeason: async (seasonId) => (await source()).closeSeason(seasonId),
    rosters: async () => (await source()).rosters(),
    createTeam: async (tag, name, divisions) => (await source()).createTeam(tag, name, divisions),
    transferPlayer: async (playerId, to) => (await source()).transferPlayer(playerId, to),
    changeTeamColor: async (teamId, color) => (await source()).changeTeamColor(teamId, color),
    changeTeamLogo: async (teamId, image) => (await source()).changeTeamLogo(teamId, image),
    changeTeamDivisions: async (teamId, divisions) =>
      (await source()).changeTeamDivisions(teamId, divisions),
    renameTeam: async (teamId, tag, name) => (await source()).renameTeam(teamId, tag, name),
    archiveTeam: async (teamId) => (await source()).archiveTeam(teamId),
    restoreTeam: async (teamId) => (await source()).restoreTeam(teamId),
    profiles: async () => (await source()).profiles(),
    mergePlayers: async (absorbedId, keptId) => (await source()).mergePlayers(absorbedId, keptId),
    linkDiscordAccount: async (playerId, discordUserId) =>
      (await source()).linkDiscordAccount(playerId, discordUserId),
    renamePlayer: async (playerId, nickname, homonymAccepted) =>
      (await source()).renamePlayer(playerId, nickname, homonymAccepted),
    editionForm: async (editionId) => (await source()).editionForm(editionId),
    createEdition: async (details) => (await source()).createEdition(details),
    updateEdition: async (editionId, version, details) =>
      (await source()).updateEdition(editionId, version, details),
    closeEdition: async (editionId, version) => (await source()).closeEdition(editionId, version),
    recordMatch: async (editionId, version, match) =>
      (await source()).recordMatch(editionId, version, match),
    correctMatch: async (editionId, version, matchId, match) =>
      (await source()).correctMatch(editionId, version, matchId, match),
    correctSeries: async (editionId, version, seriesId, details) =>
      (await source()).correctSeries(editionId, version, seriesId, details),
    deleteMatch: async (editionId, version, matchId) =>
      (await source()).deleteMatch(editionId, version, matchId),
    changeEventMvp: async (editionId, version, eventMvpPlayerId) =>
      (await source()).changeEventMvp(editionId, version, eventMvpPlayerId),
    scheduledMatches: async (editionId) => (await source()).scheduledMatches(editionId),
    scheduleMatch: async (editionId, version, match) =>
      (await source()).scheduleMatch(editionId, version, match),
    correctScheduledMatch: async (editionId, version, scheduledMatchId, match) =>
      (await source()).correctScheduledMatch(editionId, version, scheduledMatchId, match),
    ruleScheduledMatch: async (editionId, version, scheduledMatchId, ruling) =>
      (await source()).ruleScheduledMatch(editionId, version, scheduledMatchId, ruling),
    deleteScheduledMatch: async (editionId, version, scheduledMatchId) =>
      (await source()).deleteScheduledMatch(editionId, version, scheduledMatchId),
    importDirectory: async () => (await source()).importDirectory(),
    importedIn: async (rows) => (await source()).importedIn(rows),
    importEdition: async (editionId, version, rows, decisions) =>
      (await source()).importEdition(editionId, version, rows, decisions),
    publicationPreview: async (editionId) => (await source()).publicationPreview(editionId),
    publishEdition: async (editionId, version, eventMvpPlayerId) =>
      (await source()).publishEdition(editionId, version, eventMvpPlayerId),
    simulateRules: async (rules) => (await source()).simulateRules(rules),
    publishPatchNote: async (rules, text) => (await source()).publishPatchNote(rules, text),
    followedChannels: async () => (await source()).followedChannels(),
    followChannel: async (channel) => (await source()).followChannel(channel),
    unfollowChannel: async (login) => (await source()).unfollowChannel(login),
    reorderFollowedChannels: async (before, after) =>
      (await source()).reorderFollowedChannels(before, after),
    archiveEdition: async (editionId, version) =>
      (await source()).archiveEdition(editionId, version),
  };
}

/** Ce qu'un import a écrit : des matchs en brouillon, des joueurs, des équipes, des transferts. */
export interface ImportSummary {
  readonly matches: number;
  readonly createdPlayers: number;
  readonly createdTeams: number;
  readonly transfers: number;
}
