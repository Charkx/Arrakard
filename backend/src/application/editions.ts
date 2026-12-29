import type {
  BannerPattern,
  EditionType,
  MatchEntry,
  Matchup,
  Prestige,
  PublicationFact,
  SeriesFact,
} from '../domain/index.ts';

/** Ce qu'une commande change d'une édition, hors faits de jeu. */
export interface EditionState {
  readonly name: string;
  readonly version: number;
  readonly type: EditionType;
  /** Date ISO (AAAA-MM-JJ). */
  readonly date: string;
  /** Le nombre maximal d'inscriptions, ou null s'il n'y en a pas. */
  readonly capacity: number | null;
  /** L'édition est archivée : elle n'est plus sur les pages publiques. */
  readonly archived: boolean;
  /** Ses matchs, publiés ou en brouillon. */
  readonly matchIds: readonly string[];
  /** Les mêmes matchs, vus comme des manches (ADR 0074). */
  readonly games: readonly EditionGame[];
  /** Date ISO de la clôture, ou null si l'édition n'est pas clôturée (ADR 0013). */
  readonly closedAt: string | null;
  /** Les matchs de l'édition encore en brouillon (ADR 0012). */
  readonly draftMatchIds: readonly string[];
  /** Les joueurs de ses matchs, publiés ou en brouillon, triés par identifiant. */
  readonly playerIds: readonly string[];
  /** Les joueurs de ses matchs publiés, triés par identifiant. */
  readonly publishedPlayerIds: readonly string[];
  /** Ses publications, sans ordre garanti. */
  readonly publications: readonly PublicationFact[];
  /** Son MVP de soirée, ou null si elle n'en a pas. */
  readonly eventMvpPlayerId: string | null;
  /** Sa saison est clôturée : elle ne reçoit plus de match (ADR 0014). */
  readonly seasonClosed: boolean;
}

/** Un match de l'édition, vu comme une manche : son affiche, son vainqueur et sa série. */
export interface EditionGame {
  readonly matchId: string;
  readonly matchNumber: number;
  readonly teams: Matchup;
  readonly winnerTeam: string;
  /** Une manche de la finale. */
  readonly isFinal: boolean;
  /** Null pour un match saisi sans série. */
  readonly series: SeriesFact | null;
}

/** Un MVP de soirée choisi sans publier (ADR 0050). */
export interface DesignatedEventMvp {
  readonly playerId: string;
  /** La publication qui le désigne désormais ; null si l'édition n'en a aucune. */
  readonly publicationId: string | null;
}

/** Une publication : quelle édition, quels matchs, quand, par qui (ADR 0012). */
export interface Publication {
  readonly editionId: string;
  readonly matchIds: readonly string[];
  readonly publishedAt: string;
  readonly publishedBy: string;
  /** Le MVP de soirée qu'elle désigne ; null si elle n'en désigne pas (ADR 0048). */
  readonly eventMvpPlayerId: string | null;
}

/** Ce qu'un admin saisit d'une édition, à la création comme à la modification. */
export interface EditionDetails {
  readonly name: string;
  /** Son thème, affiché sous le nom : « Nuit de Bilgewater ». */
  readonly subtitle: string | null;
  readonly type: EditionType;
  /** Date ISO (AAAA-MM-JJ). */
  readonly date: string;
  /**
   * Son heure de début à Paris (HH:MM), ou null. Absente, elle reste ce qu'elle est (ADR 0067).
   */
  readonly startTime?: string | null | undefined;
  /** Sa saison, ou null pour une édition hors saison. */
  readonly seasonId: string | null;
  readonly prestige: Prestige;
  readonly location: string | null;
  readonly url: string | null;
  readonly description: string | null;
  /** Le motif de sa bannière, ou null pour celui de son type (`bannerPatternOf`). */
  readonly bannerPattern: BannerPattern | null;
  /** L'édition est diffusée sur Twitch. */
  readonly streamed: boolean;
  /** Le nombre maximal d'inscriptions, ou null s'il n'y en a pas. */
  readonly capacity: number | null;
  /** Pour un événement externe : Arrakis l'a-t-il gagné ? null si on ne sait pas. */
  readonly arrakisWon: boolean | null;
  /** Pour un événement externe : les joueurs qui y ont participé. */
  readonly participantIds: readonly string[];
}

/** Lit et écrit une édition d'une organisation, avec sa version (ADR 0005). */
export interface EditionRepository {
  /** L'édition de cette organisation, ou `undefined` si elle n'y est pas. */
  find(organizationId: string, editionId: string): Promise<EditionState | undefined>;
  /**
   * La clôture, si l'édition est encore à la version `version`. Rend la
   * nouvelle version ; refuse par un conflit si la version a changé.
   */
  close(
    organizationId: string,
    editionId: string,
    closedAt: string,
    version: number,
  ): Promise<number>;
  /**
   * Rend publics ces brouillons et enregistre la publication, si l'édition est
   * encore à la version `version`. Un MVP désigné remplace celui de l'édition ;
   * sinon, elle garde le sien. Rend l'identifiant de la publication et la
   * nouvelle version ; refuse par un conflit si la version a changé.
   */
  publish(
    organizationId: string,
    publication: Publication,
    version: number,
  ): Promise<{ readonly publicationId: string; readonly version: number }>;
  /**
   * Enregistre ce match en brouillon (ADR 0012), après les autres matchs de
   * l'édition, dans cette série s'il en a une, si elle est encore à `version`. Rend
   * le match, son numéro et la nouvelle version.
   */
  recordDraftMatch(
    organizationId: string,
    editionId: string,
    match: MatchEntry,
    seriesId: string | null,
    version: number,
  ): Promise<{ readonly matchId: string; readonly matchNumber: number; readonly version: number }>;
  /**
   * Remplace la feuille et la série de ce match de l'édition, si elle est encore à
   * `version` : il garde son identifiant, son numéro et sa publication, et son
   * MVP du match (v1) si celui-ci y joue encore (ADR 0049). La série qu'il quitte
   * disparaît si c'était sa dernière manche. Rend la nouvelle version.
   */
  correctMatch(
    organizationId: string,
    editionId: string,
    matchId: string,
    match: MatchEntry,
    seriesId: string | null,
    version: number,
  ): Promise<number>;
  /**
   * Ouvre une série dans l'édition, sans manche encore, et rend son identifiant. La version
   * ne change pas : la manche écrite ensuite l'avance.
   */
  openSeries(
    organizationId: string,
    editionId: string,
    series: Omit<SeriesFact, 'id'>,
  ): Promise<string>;
  /**
   * Remplace le tour, la journée et le format de cette série, si l'édition est encore à
   * `version`, et marque ou démarque ses manches comme finale. Rend la nouvelle version.
   */
  correctSeries(
    organizationId: string,
    editionId: string,
    series: SeriesFact,
    version: number,
  ): Promise<number>;
  /**
   * Supprime ce match de l'édition et ses performances, et sa série si c'était sa
   * dernière manche, si l'édition est encore à `version`. Les autres matchs et les
   * publications ne changent pas. Rend la nouvelle version.
   */
  deleteMatch(
    organizationId: string,
    editionId: string,
    matchId: string,
    version: number,
  ): Promise<number>;
  /**
   * Remplace le MVP de soirée, si l'édition est encore à `version` : seule la
   * publication donnée le désigne désormais. null le retire, et aucune n'en
   * désigne plus. Rend la nouvelle version.
   */
  changeEventMvp(
    organizationId: string,
    editionId: string,
    eventMvp: DesignatedEventMvp | null,
    version: number,
  ): Promise<number>;
  /**
   * Comme `changeEventMvp`, mais sans toucher à la version : le changement de
   * match qui l'impose l'a déjà avancée (ADR 0052).
   */
  setEventMvp(
    organizationId: string,
    editionId: string,
    eventMvp: DesignatedEventMvp | null,
  ): Promise<void>;
  /**
   * L'édition où ce fichier a déjà été importé, s'il l'a été. `readRows` sont
   * les lignes lues du fichier, sérialisées ; l'entrepôt n'en garde qu'une
   * empreinte.
   */
  importOf(organizationId: string, readRows: string): Promise<ImportedIn | undefined>;
  /** Retient que ce fichier a été importé dans cette édition. */
  recordImport(organizationId: string, editionId: string, readRows: string): Promise<void>;
  /** Oublie le fichier importé dans cette édition, s'il y en a un : il peut l'être de nouveau. */
  forgetImport(organizationId: string, editionId: string): Promise<void>;
  /** Crée l'édition, à la version 1, et rend son identifiant. */
  create(organizationId: string, edition: EditionDetails): Promise<string>;
  /** Remplace ce qu'un admin saisit, si l'édition est encore à `version` ; rend la nouvelle version. */
  update(
    organizationId: string,
    editionId: string,
    edition: EditionDetails,
    version: number,
  ): Promise<number>;
  /** L'archive à cet instant ISO, si elle est encore à `version` ; rend la nouvelle version. */
  archive(
    organizationId: string,
    editionId: string,
    archivedAt: string,
    version: number,
  ): Promise<number>;
}

/** L'édition où un fichier a été importé. */
export interface ImportedIn {
  readonly editionId: string;
  readonly editionName: string;
}
