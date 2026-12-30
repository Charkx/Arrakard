import {
  matchEntryFacts,
  RATING_RULES,
  type Career,
  type Facts,
  type MatchFact,
  type PerformanceFact,
  type Projections,
  type RatingRules,
  type RatingRulesName,
  type SeasonFact,
  type SeriesFact,
  type TeamFact,
} from '#domain/index.ts';
import {
  CommandRejected,
  type CommandLogEntry,
  type DesignatedEventMvp,
  type RecomputePorts,
  type TransactionPorts,
  type UnitOfWork,
} from '#application/index.ts';
import type {
  DiscordAccount,
  DiscordConfig,
  MemberRole,
  Registration,
  SeasonStatus,
  StoredPhoto,
} from '#application/index.ts';
import type {
  StoredCustomization,
  EditionRecord,
  PatchNoteRecord,
  PublicationRecord,
  RecordedMatch,
  EditionSnapshot,
  ProfileRecord,
  SeasonRecord,
  StintRecord,
  TeamRecord,
} from './command-harness.ts';

/** Un match en brouillon : enregistré, mais pas encore dans les faits que lit le recalcul. */
interface DraftMatch {
  readonly match: MatchFact;
  readonly performances: readonly PerformanceFact[];
}

/** Une inscription telle que la mémoire la garde, avec l'identifiant que donne la base. */
type StoredRegistration = Registration & { readonly id: string };

/** Une saison telle que la mémoire la garde. */
interface StoredSeason {
  readonly name: string;
  status: SeasonStatus;
  readonly startDate: string | null;
  endDate: string | null;
  plannedEndDate: string | null;
}

/** Une organisation telle que la mémoire la garde. */
interface StoredOrganization {
  readonly rules: RatingRules;
  discord: DiscordConfig | undefined;
  /** Les faits publiés : ce que lit le recalcul. */
  facts: Facts;
  readonly members: Map<string, MemberRole>;
  readonly editions: Map<string, EditionSnapshot>;
  /** Ce qu'un admin a saisi des éditions, hors faits de jeu. */
  readonly editionRecords: Map<string, EditionRecord>;
  readonly drafts: Map<string, DraftMatch>;
  /** Les séries ouvertes ; comme en base, une série sans manche n'est lue par personne. */
  readonly series: Map<string, SeriesFact>;
  readonly seasons: Map<string, StoredSeason>;
  readonly teams: Map<string, TeamRecord>;
  /** Les passages, par joueur, du plus ancien au plus récent. */
  readonly stints: Map<string, StintRecord[]>;
  /** Les profils fusionnés : absorbé → conservé. */
  readonly mergedInto: Map<string, string>;
  /** Les comptes Discord liés : joueur → compte. */
  readonly discordLinks: Map<string, string>;
  /** Les alias, par joueur. */
  readonly aliases: Map<string, Set<string>>;
  /** Les fichiers importés : lignes lues → édition. */
  readonly imports: Map<string, string>;
  /** Les personnalisations, par joueur. */
  readonly customizations: Map<string, StoredCustomization>;
  /** Les photos, par compte Discord. */
  readonly photos: Map<string, StoredPhoto>;
  /** Les images à supprimer, et à partir de quand. */
  readonly photoDeletions: Map<string, string>;
  /** Les notes de saison qu'un test impose, par joueur : elles priment sur les projections. */
  readonly forcedRatings: Map<string, Career['seasonRating']>;
  /** Les inscriptions, par ordre d'arrivée. */
  registrations: StoredRegistration[];
  readonly commandLog: CommandLogEntry[];
  /** Qui a publié : publication → admin. */
  readonly publishers: Map<string, string>;
  /** Les notes de patch, par ordre de publication. */
  readonly patchNotes: PatchNoteRecord[];
  /** Les noms des chaînes suivies, dans l'ordre. */
  followedChannels: readonly string[];
  projections?: Projections;
}

/** Les ports en mémoire, pour tester un cas d'usage sans base. */
export interface InMemoryStore extends RecomputePorts {
  /**
   * Crée une organisation avec ses règles, ses faits et peut-être son serveur
   * Discord ; ses éditions sont à la version 1.
   */
  addOrganization(
    organizationId: string,
    rules: RatingRules,
    facts: Facts,
    discord?: DiscordConfig,
  ): void;
  /** Ajoute un utilisateur à l'organisation, avec ce rôle. */
  addMember(organizationId: string, userId: string, role: MemberRole): void;
  /** Le rôle de l'utilisateur dans l'organisation, ou `undefined` s'il n'en est pas membre. */
  roleOf(organizationId: string, userId: string): MemberRole | undefined;
  /** L'utilisateur s'est connecté avec ce compte Discord. */
  addDiscordIdentity(userId: string, discordUserId: string, name?: string): void;
  /** Donne ce serveur Discord à l'organisation. */
  setDiscordServer(organizationId: string, discord: DiscordConfig): void;
  /** L'adresse de la photo de cet utilisateur chez Discord. */
  setDiscordAvatar(userId: string, url: string): void;
  /** Les photos que lirait le public : joueur → image. */
  shownPhotosOf(organizationId: string): ReadonlyMap<string, string>;
  /** Les inscriptions à une édition de l'organisation. */
  registrationsOf(organizationId: string, editionId: string): readonly StoredRegistration[];
  /** L'utilisateur n'a plus de compte Discord lié. */
  removeDiscordIdentity(userId: string): void;
  /** Ajoute un match en brouillon, avec ses performances. */
  addDraftMatch(
    organizationId: string,
    match: MatchFact,
    performances: readonly PerformanceFact[],
  ): void;
  /** Ses projections écrites, ou `undefined` si rien n'a été écrit. */
  projectionsOf(organizationId: string): Projections | undefined;
  /** L'état d'une saison de l'organisation. */
  seasonOf(organizationId: string, seasonId: string): SeasonRecord | undefined;
  /** Clôt la saison sans règle des récompenses, comme avant l'ADR 0083. */
  closeSeasonWithoutRewardRules(organizationId: string, seasonId: string): void;
  /** Une équipe de l'organisation. */
  teamOf(organizationId: string, teamId: string): TeamRecord | undefined;
  /** Ajoute un match publié, avec ses performances : le recalcul le lira. */
  addPublishedMatch(
    organizationId: string,
    match: MatchFact,
    performances: readonly PerformanceFact[],
  ): void;
  /** Remplace la note du joueur dans la saison active ; null : il n'en a pas. */
  setSeasonRating(organizationId: string, playerId: string, rating: Career['seasonRating']): void;
  /** La personnalisation d'un joueur, ou `undefined`. */
  customizationOf(organizationId: string, playerId: string): StoredCustomization | undefined;
  /** Écrit la personnalisation d'un joueur. */
  setCustomization(
    organizationId: string,
    playerId: string,
    customization: StoredCustomization,
  ): void;
  /** Un profil de l'organisation, ou `undefined`. */
  profileOf(organizationId: string, playerId: string): ProfileRecord | undefined;
  /** Les matchs où le joueur a une performance, publiée ou en brouillon. */
  performanceMatchIdsOf(organizationId: string, playerId: string): readonly string[];
  /** Ajoute des joueurs aux faits, sans match. */
  addPlayers(organizationId: string, players: readonly { id: string; nickname: string }[]): void;
  /** Un match de l'organisation, brouillon ou publié. */
  recordedMatchOf(organizationId: string, matchId: string): RecordedMatch | undefined;
  /** Désigne le MVP d'un match publié. */
  setMatchMvp(organizationId: string, matchId: string, playerId: string): void;
  /** Marque un profil comme fusionné dans un autre. */
  markMerged(organizationId: string, absorbedId: string, keptId: string): void;
  /** Ce qu'un admin a saisi d'une édition de l'organisation. */
  editionRecordOf(organizationId: string, editionId: string): EditionRecord | undefined;
  /** Les passages d'un joueur de l'organisation. */
  stintsOf(organizationId: string, playerId: string): readonly StintRecord[];
  /** La version et la clôture d'une édition de l'organisation. */
  editionOf(organizationId: string, editionId: string): EditionSnapshot | undefined;
  /** Les lignes du journal des commandes de l'organisation. */
  commandLogOf(organizationId: string): readonly CommandLogEntry[];
  /** Les publications de l'organisation. */
  publicationsOf(organizationId: string): readonly PublicationRecord[];
  /** Les notes de patch de l'organisation. */
  patchNotesOf(organizationId: string): readonly PatchNoteRecord[];
  /**
   * L'unité de travail, sans verrou ni annulation : les commandes refusent
   * avant d'écrire, et le verrou se teste sur Postgres. La fraîcheur du rôle
   * admin (ADR 0030) aussi : ici, un admin le reste.
   */
  readonly unitOfWork: UnitOfWork;
}

/** Le match dans cette série ; sans série, tel quel. */
function withSeries(
  { series }: StoredOrganization,
  match: MatchFact,
  seriesId: string | null,
): MatchFact {
  if (seriesId === null) return match;
  const found = series.get(seriesId);
  if (!found) throw new Error(`Série ${seriesId} introuvable.`);
  return { ...match, series: found };
}

export function inMemoryStore(): InMemoryStore {
  const organizations = new Map<string, StoredOrganization>();
  const discordIdentities = new Map<string, DiscordAccount>();
  const discordAvatars = new Map<string, string>();
  const find = (organizationId: string): StoredOrganization => {
    const found = organizations.get(organizationId);
    if (!found) throw new Error(`Organisation ${organizationId} introuvable.`);
    return found;
  };
  /** Avance la version d'une édition, si elle est encore à `version` ; sinon, un conflit. */
  const bump = (
    organization: StoredOrganization,
    editionId: string,
    version: number,
    change: Partial<EditionSnapshot> = {},
  ): number => {
    const current = organization.editions.get(editionId);
    if (current?.version !== version) {
      throw new CommandRejected('stale_version', `Édition ${editionId} : version périmée.`);
    }
    organization.editions.set(editionId, { ...current, ...change, version: version + 1 });
    return version + 1;
  };

  const recomputePorts: RecomputePorts = {
    facts: {
      readFacts: (organizationId) =>
        Promise.resolve(withParticipants(organizations.get(organizationId))),
      readDrafts(organizationId, editionId) {
        const drafts = [...(organizations.get(organizationId)?.drafts.values() ?? [])].filter(
          (d) => d.match.editionId === editionId,
        );
        return Promise.resolve({
          editionId,
          matches: drafts.map((d) => d.match),
          performances: drafts.flatMap((d) => d.performances),
        });
      },
    },
    organizations: {
      // En mémoire, une organisation n'a pas d'autre nom que son identifiant.
      slug: (organizationId) =>
        Promise.resolve().then(() => {
          find(organizationId);
          return organizationId;
        }),
      originRules: (organizationId) => Promise.resolve().then(() => find(organizationId).rules),
      discordConfig: (organizationId) =>
        Promise.resolve(organizations.get(organizationId)?.discord),
    },
    projections: {
      replaceAll(organizationId, projections) {
        return Promise.resolve().then(() => {
          find(organizationId).projections = projections;
        });
      },
    },
  };

  const transactionPorts: TransactionPorts = {
    ...recomputePorts,
    memberships: {
      isAdmin: (organizationId, userId) =>
        Promise.resolve(organizations.get(organizationId)?.members.get(userId) === 'admin'),
      isMember: (organizationId, userId) =>
        Promise.resolve(organizations.get(organizationId)?.members.has(userId) === true),
      setRole(organizationId, userId, role) {
        return Promise.resolve().then(() => {
          const { members } = find(organizationId);
          if (role === null) members.delete(userId);
          else members.set(userId, role);
        });
      },
    },
    editions: {
      find(organizationId, editionId) {
        const organization = organizations.get(organizationId);
        const meta = organization?.editions.get(editionId);
        if (!organization || !meta) return Promise.resolve(undefined);
        const draftMatchIds = [...organization.drafts.values()]
          .filter((d) => d.match.editionId === editionId)
          .map((d) => d.match.id);
        const seasonId = organization.facts.editions.find((e) => e.id === editionId)?.seasonId;
        const seasonClosed =
          seasonId != null && organization.seasons.get(seasonId)?.status === 'closed';
        const record = organization.editionRecords.get(editionId);
        if (!record) return Promise.resolve(undefined);
        const teamOf = (matchId: string, side: 'A' | 'B') =>
          (organization.drafts.get(matchId)?.performances ?? organization.facts.performances).find(
            (p) => p.matchId === matchId && p.side === side,
          )?.team ?? '';
        const matches = [
          ...organization.facts.matches,
          ...[...organization.drafts.values()].map((d) => d.match),
        ].filter((m) => m.editionId === editionId);
        return Promise.resolve({
          ...meta,
          name: record.name,
          draftMatchIds,
          seasonClosed,
          type: record.type,
          date: record.date,
          capacity: record.capacity,
          archived: record.archived,
          matchIds: matches.map((m) => m.id),
          games: matches.map((m) => ({
            matchId: m.id,
            matchNumber: m.matchNumber,
            winnerTeam: m.winnerTeam,
            teams: [teamOf(m.id, 'A'), teamOf(m.id, 'B')],
            isFinal: m.isFinal === true,
            series: m.series ?? null,
          })),
          playerIds: playerIdsOf(organization, editionId),
          publishedPlayerIds: playerIdsOf({ ...organization, drafts: new Map() }, editionId),
          publications: organization.facts.publications.filter((p) => p.editionId === editionId),
          eventMvpPlayerId:
            organization.facts.editions.find((e) => e.id === editionId)?.eventMvpPlayerId ?? null,
        });
      },
      close(organizationId, editionId, closedAt, version) {
        return Promise.resolve().then(() =>
          bump(find(organizationId), editionId, version, { closedAt }),
        );
      },
      importOf(organizationId, readRows) {
        const organization = find(organizationId);
        const editionId = organization.imports.get(readRows);
        if (editionId === undefined) return Promise.resolve(undefined);
        const editionName = organization.editionRecords.get(editionId)?.name ?? editionId;
        return Promise.resolve({ editionId, editionName });
      },
      recordImport(organizationId, editionId, readRows) {
        find(organizationId).imports.set(readRows, editionId);
        return Promise.resolve();
      },
      openSeries(organizationId, _editionId, { round, matchday, bestOf }) {
        const id = crypto.randomUUID();
        find(organizationId).series.set(id, { id, round, matchday, bestOf });
        return Promise.resolve(id);
      },
      correctSeries(organizationId, editionId, series, version) {
        return Promise.resolve().then(() => {
          const organization = find(organizationId);
          const newVersion = bump(organization, editionId, version);
          organization.series.set(series.id, series);
          const corrected = ({ isFinal: _isFinal, ...match }: MatchFact): MatchFact => ({
            ...match,
            series,
            ...(series.round === 'grandFinal' && { isFinal: true }),
          });
          const isOwn = (match: MatchFact) => match.series?.id === series.id;
          for (const [id, draft] of organization.drafts) {
            if (isOwn(draft.match)) {
              organization.drafts.set(id, { ...draft, match: corrected(draft.match) });
            }
          }
          organization.facts = {
            ...organization.facts,
            matches: organization.facts.matches.map((m) => (isOwn(m) ? corrected(m) : m)),
          };
          return newVersion;
        });
      },
      recordDraftMatch(organizationId, editionId, entry, seriesId, version) {
        return Promise.resolve().then(() => {
          const organization = find(organizationId);
          const newVersion = bump(organization, editionId, version);
          const numbers = [
            ...organization.facts.matches,
            ...[...organization.drafts.values()].map((d) => d.match),
          ]
            .filter((m) => m.editionId === editionId)
            .map((m) => m.matchNumber);
          const matchNumber = Math.max(0, ...numbers) + 1;
          const matchId = crypto.randomUUID();
          const { match, performances } = matchEntryFacts(entry, {
            matchId,
            editionId,
            matchNumber,
          });
          organization.drafts.set(matchId, {
            match: withSeries(organization, match, seriesId),
            performances,
          });
          return { matchId, matchNumber, version: newVersion };
        });
      },
      correctMatch(organizationId, editionId, matchId, entry, seriesId, version) {
        return Promise.resolve().then(() => {
          const organization = find(organizationId);
          const newVersion = bump(organization, editionId, version);
          const { facts, drafts } = organization;
          const draft = drafts.get(matchId);
          const current = draft?.match ?? facts.matches.find((m) => m.id === matchId);
          if (!current) throw new Error(`Match ${matchId} introuvable.`);
          const { matchNumber, mvpPlayerId } = current;
          const { match: sheet, performances } = matchEntryFacts(entry, {
            matchId,
            editionId,
            matchNumber,
          });
          const match = withSeries(organization, sheet, seriesId);
          const mvpStillPlays = performances.some((p) => p.playerId === mvpPlayerId);
          const corrected = {
            match: mvpPlayerId && mvpStillPlays ? { ...match, mvpPlayerId } : match,
            performances,
          };
          if (draft) {
            drafts.set(matchId, corrected);
          } else {
            organization.facts = {
              ...facts,
              matches: facts.matches.map((m) => (m.id === matchId ? corrected.match : m)),
              performances: [
                ...facts.performances.filter((p) => p.matchId !== matchId),
                ...corrected.performances,
              ],
            };
          }
          return newVersion;
        });
      },
      deleteMatch(organizationId, editionId, matchId, version) {
        return Promise.resolve().then(() => {
          const organization = find(organizationId);
          const newVersion = bump(organization, editionId, version);
          organization.drafts.delete(matchId);
          organization.facts = {
            ...organization.facts,
            matches: organization.facts.matches.filter((m) => m.id !== matchId),
            performances: organization.facts.performances.filter((p) => p.matchId !== matchId),
          };
          return newVersion;
        });
      },
      forgetImport(organizationId, editionId) {
        const { imports } = find(organizationId);
        for (const [rows, importedIn] of imports)
          if (importedIn === editionId) imports.delete(rows);
        return Promise.resolve();
      },
      changeEventMvp(organizationId, editionId, eventMvp, version) {
        return Promise.resolve().then(() => {
          const organization = find(organizationId);
          const newVersion = bump(organization, editionId, version);
          writeEventMvp(organization, editionId, eventMvp);
          return newVersion;
        });
      },
      setEventMvp(organizationId, editionId, eventMvp) {
        writeEventMvp(find(organizationId), editionId, eventMvp);
        return Promise.resolve();
      },
      create(organizationId, edition) {
        const organization = find(organizationId);
        const editionId = crypto.randomUUID();
        organization.editions.set(editionId, { version: 1, closedAt: null });
        organization.editionRecords.set(editionId, { ...edition, archived: false });
        setEditionFact(organization, editionId, edition);
        return Promise.resolve(editionId);
      },
      update(organizationId, editionId, edition, version) {
        return Promise.resolve().then(() => {
          const organization = find(organizationId);
          const newVersion = bump(organization, editionId, version);
          const { startTime = organization.editionRecords.get(editionId)?.startTime } = edition;
          organization.editionRecords.set(editionId, { ...edition, startTime, archived: false });
          setEditionFact(organization, editionId, edition);
          return newVersion;
        });
      },
      archive(organizationId, editionId, _archivedAt, version) {
        return Promise.resolve().then(() => {
          const organization = find(organizationId);
          const newVersion = bump(organization, editionId, version);
          const record = organization.editionRecords.get(editionId);
          if (record) organization.editionRecords.set(editionId, { ...record, archived: true });
          return newVersion;
        });
      },
      publish(organizationId, { eventMvpPlayerId, ...publication }, version) {
        return Promise.resolve().then(() => {
          const organization = find(organizationId);
          const newVersion = bump(organization, publication.editionId, version);
          const published = publication.matchIds.map((id) => {
            const draft = organization.drafts.get(id);
            if (!draft) throw new Error(`Brouillon ${id} introuvable.`);
            organization.drafts.delete(id);
            return draft;
          });
          const publicationId = crypto.randomUUID();
          const designatesEventMvp = eventMvpPlayerId !== null;
          organization.facts = {
            ...organization.facts,
            publications: [
              ...organization.facts.publications,
              {
                id: publicationId,
                editionId: publication.editionId,
                publishedAt: publication.publishedAt,
                matchIds: publication.matchIds,
                designatesEventMvp,
              },
            ],
            editions: organization.facts.editions.map((e) =>
              e.id === publication.editionId && designatesEventMvp ? { ...e, eventMvpPlayerId } : e,
            ),
            matches: [...organization.facts.matches, ...published.map((d) => d.match)],
            performances: [
              ...organization.facts.performances,
              ...published.flatMap((d) => d.performances),
            ],
          };
          organization.publishers.set(publicationId, publication.publishedBy);
          return { publicationId, version: newVersion };
        });
      },
    },
    identities: {
      discordUserId: (userId) => Promise.resolve(discordIdentities.get(userId)?.id),
      discordAccount: (userId) => Promise.resolve(discordIdentities.get(userId)),
      discordAvatar(userId) {
        const discordUserId = discordIdentities.get(userId)?.id;
        return Promise.resolve(
          discordUserId === undefined
            ? undefined
            : { discordUserId, url: discordAvatars.get(userId) ?? null },
        );
      },
    },
    seasons: {
      find(organizationId, seasonId) {
        const season = organizations.get(organizationId)?.seasons.get(seasonId);
        return Promise.resolve(season && { status: season.status, startDate: season.startDate });
      },
      activeSeasonId(organizationId) {
        const open = [...find(organizationId).seasons].find(([, s]) => s.status === 'open');
        return Promise.resolve(open?.[0]);
      },
      nameTaken(organizationId, name) {
        return Promise.resolve(
          [...find(organizationId).seasons.values()].some((s) => s.name === name),
        );
      },
      open(organizationId, { name, startDate, plannedEndDate }) {
        const seasonId = crypto.randomUUID();
        find(organizationId).seasons.set(seasonId, {
          name,
          status: 'open',
          startDate,
          endDate: null,
          plannedEndDate,
        });
        setSeasonFact(find(organizationId), { id: seasonId });
        return Promise.resolve(seasonId);
      },
      close(organizationId, seasonId, { endDate, closedAt, rewardRules }) {
        return Promise.resolve().then(() => {
          const season = find(organizationId).seasons.get(seasonId);
          if (!season) throw new Error(`Saison ${seasonId} introuvable.`);
          season.status = 'closed';
          season.endDate = endDate;
          setSeasonFact(find(organizationId), { id: seasonId, closedAt, rewardRules });
        });
      },
      planEnd(organizationId, seasonId, plannedEndDate) {
        return Promise.resolve().then(() => {
          const season = find(organizationId).seasons.get(seasonId);
          if (!season) throw new Error(`Saison ${seasonId} introuvable.`);
          season.plannedEndDate = plannedEndDate;
        });
      },
    },
    patchNotes: {
      latestRules(organizationId) {
        return Promise.resolve().then(() => {
          const { patchNotes, rules } = find(organizationId);
          const origin = Object.entries(RATING_RULES).find(([, known]) => known === rules)?.[0];
          return patchNotes.at(-1)?.rules ?? (origin as RatingRulesName);
        });
      },
      publish(organizationId, patchNote) {
        const organization = find(organizationId);
        const id = crypto.randomUUID();
        const { publishedAt, rules, seasonId } = patchNote;
        organization.patchNotes.push({ ...patchNote, id });
        organization.facts = {
          ...organization.facts,
          patchNotes: [...organization.facts.patchNotes, { id, publishedAt, rules, seasonId }],
        };
        return Promise.resolve(id);
      },
    },
    scheduledMatches: {
      find(organizationId, editionId, scheduledMatchId) {
        const { facts, projections } = find(organizationId);
        const found = facts.scheduledMatches.find(
          (s) => s.id === scheduledMatchId && s.editionId === editionId,
        );
        const played =
          projections?.scheduledMatchResults.some((r) => r.scheduledMatchId === scheduledMatchId) ??
          false;
        return Promise.resolve(
          found && { played, teamIds: found.teamIds, ruling: found.ruling ?? null },
        );
      },
      add(organizationId, editionId, match, enteredAt, version) {
        return Promise.resolve().then(() => {
          const organization = find(organizationId);
          const newVersion = bump(organization, editionId, version);
          const id = crypto.randomUUID();
          changeScheduledMatches(organization, (all) => [
            ...all,
            { id, editionId, ...match, enteredAt },
          ]);
          return { scheduledMatchId: id, version: newVersion };
        });
      },
      correct(organizationId, editionId, scheduledMatchId, match, version) {
        return Promise.resolve().then(() => {
          const organization = find(organizationId);
          const newVersion = bump(organization, editionId, version);
          changeScheduledMatches(organization, (all) =>
            all.map((s) => (s.id === scheduledMatchId ? { ...s, ...match } : s)),
          );
          return newVersion;
        });
      },
      rule(organizationId, editionId, scheduledMatchId, ruling, version) {
        return Promise.resolve().then(() => {
          const organization = find(organizationId);
          const newVersion = bump(organization, editionId, version);
          changeScheduledMatches(organization, (all) =>
            all.map((s) => {
              if (s.id !== scheduledMatchId) return s;
              const { ruling: _before, ...match } = s;
              return ruling === null ? match : { ...match, ruling };
            }),
          );
          return newVersion;
        });
      },
      remove(organizationId, editionId, scheduledMatchId, version) {
        return Promise.resolve().then(() => {
          const organization = find(organizationId);
          const newVersion = bump(organization, editionId, version);
          changeScheduledMatches(organization, (all) =>
            all.filter((s) => s.id !== scheduledMatchId),
          );
          return newVersion;
        });
      },
    },
    followedChannels: {
      list: (organizationId) => Promise.resolve(find(organizationId).followedChannels),
      replaceAll(organizationId, logins) {
        find(organizationId).followedChannels = logins;
        return Promise.resolve();
      },
    },
    teams: {
      find(organizationId, teamId) {
        const team = organizations.get(organizationId)?.teams.get(teamId);
        return Promise.resolve(
          team && { archived: team.archivedAt !== null, divisions: team.divisions },
        );
      },
      all: (organizationId) => Promise.resolve(teamFacts(find(organizationId))),
      rename(organizationId, teamId, identity) {
        return Promise.resolve().then(() => {
          const { teams } = find(organizationId);
          const team = teams.get(teamId);
          if (!team) throw new Error(`Équipe ${teamId} introuvable.`);
          teams.set(teamId, { ...team, ...identity });
        });
      },
      create(organizationId, { tag, name, divisions }) {
        const teamId = crypto.randomUUID();
        find(organizationId).teams.set(teamId, {
          tag,
          name,
          divisions,
          color: null,
          logoFile: null,
          archivedAt: null,
          formerTags: [],
          formerNames: [],
        });
        return Promise.resolve(teamId);
      },
      changeColor(organizationId, teamId, color) {
        return Promise.resolve().then(() => {
          const { teams } = find(organizationId);
          const team = teams.get(teamId);
          if (!team) throw new Error(`Équipe ${teamId} introuvable.`);
          teams.set(teamId, { ...team, color });
        });
      },
      logoFile: (organizationId, teamId) =>
        Promise.resolve(find(organizationId).teams.get(teamId)?.logoFile ?? null),
      changeLogo(organizationId, teamId, logoFile) {
        return Promise.resolve().then(() => {
          const { teams } = find(organizationId);
          const team = teams.get(teamId);
          if (!team) throw new Error(`Équipe ${teamId} introuvable.`);
          teams.set(teamId, { ...team, logoFile });
          return team.logoFile;
        });
      },
      changeDivisions(organizationId, teamId, divisions) {
        return Promise.resolve().then(() => {
          const { teams } = find(organizationId);
          const team = teams.get(teamId);
          if (!team) throw new Error(`Équipe ${teamId} introuvable.`);
          teams.set(teamId, { ...team, divisions });
        });
      },
      archive(organizationId, teamId, archivedAt, on) {
        return Promise.resolve().then(() => {
          const organization = find(organizationId);
          const team = organization.teams.get(teamId);
          if (!team) throw new Error(`Équipe ${teamId} introuvable.`);
          organization.teams.set(teamId, { ...team, archivedAt });
          for (const stints of organization.stints.values()) {
            const current = stints.at(-1);
            if (current?.teamId === teamId && current.leftOn === null) {
              stints[stints.length - 1] = { ...current, leftOn: on };
            }
          }
        });
      },
      restore(organizationId, teamId) {
        return Promise.resolve().then(() => {
          const { teams } = find(organizationId);
          const team = teams.get(teamId);
          if (!team) throw new Error(`Équipe ${teamId} introuvable.`);
          teams.set(teamId, { ...team, archivedAt: null });
        });
      },
      playerPlace(organizationId, playerId) {
        const organization = organizations.get(organizationId);
        if (
          !organization?.facts.players.some((p) => p.id === playerId) ||
          organization.mergedInto.has(playerId)
        ) {
          return Promise.resolve(undefined);
        }
        const current = organization.stints.get(playerId)?.find((s) => s.leftOn === null);
        return Promise.resolve({
          place: current ? { teamId: current.teamId, status: current.status } : null,
        });
      },
      transfer(organizationId, playerId, to, on) {
        return Promise.resolve().then(() => {
          const organization = find(organizationId);
          const stints = organization.stints.get(playerId) ?? [];
          const ended = stints.map((s) => (s.leftOn === null ? { ...s, leftOn: on } : s));
          if (to) ended.push({ ...to, joinedOn: on, leftOn: null });
          organization.stints.set(playerId, ended);
        });
      },
    },
    players: {
      find(organizationId, playerId) {
        const organization = organizations.get(organizationId);
        const player = organization?.facts.players.find((p) => p.id === playerId);
        if (!organization || !player || organization.mergedInto.has(playerId)) {
          return Promise.resolve(undefined);
        }
        return Promise.resolve({
          nickname: player.nickname,
          discordUserId: organization.discordLinks.get(playerId) ?? null,
        });
      },
      mergeFacts(organizationId, absorbedId, keptId) {
        const organization = find(organizationId);
        const ids = new Set([absorbedId, keptId]);
        const performances = [
          ...organization.facts.performances,
          ...[...organization.drafts.values()].flatMap((d) => d.performances),
        ];
        return Promise.resolve({
          players: organization.facts.players
            .filter((p) => ids.has(p.id))
            .map((p) => ({
              id: p.id,
              nickname: p.nickname,
              aliases: [...(organization.aliases.get(p.id) ?? [])],
              mergedInto: organization.mergedInto.get(p.id) ?? null,
              discordUserId: organization.discordLinks.get(p.id) ?? null,
            })),
          performances: performances
            .filter((p) => ids.has(p.playerId))
            .map((p) => ({ matchId: p.matchId, playerId: p.playerId })),
          eventMvps: organization.facts.editions
            .filter((e) => e.eventMvpPlayerId !== undefined && ids.has(e.eventMvpPlayerId))
            .flatMap((e) =>
              e.eventMvpPlayerId ? [{ editionId: e.id, playerId: e.eventMvpPlayerId }] : [],
            ),
          matchMvps: organization.facts.matches
            .filter((m) => m.mvpPlayerId !== undefined && ids.has(m.mvpPlayerId))
            .flatMap((m) => (m.mvpPlayerId ? [{ matchId: m.id, playerId: m.mvpPlayerId }] : [])),
          participations: [...organization.editionRecords].flatMap(([editionId, record]) =>
            record.participantIds
              .filter((playerId) => ids.has(playerId))
              .map((playerId) => ({ editionId, playerId })),
          ),
          memberships: [...ids].flatMap((playerId) =>
            (organization.stints.get(playerId) ?? []).map((st, i) => ({
              id: `${playerId}:${String(i)}`,
              playerId,
              current: st.leftOn === null,
            })),
          ),
          // La mémoire ne garde pas les personnalisations : leur sort se teste sur Postgres.
          customizedPlayerIds: [],
        });
      },
      applyMerge(organizationId, plan, on) {
        return Promise.resolve().then(() => {
          const { keepId: keptId, absorbId: absorbedId } = plan;
          const organization = find(organizationId);
          const follow = <T extends { playerId: string }>(p: T): T =>
            p.playerId === absorbedId ? { ...p, playerId: keptId } : p;
          organization.facts = {
            ...organization.facts,
            performances: organization.facts.performances.map(follow),
            matches: organization.facts.matches.map((m) =>
              m.mvpPlayerId === absorbedId ? { ...m, mvpPlayerId: keptId } : m,
            ),
            editions: organization.facts.editions.map((e) =>
              e.eventMvpPlayerId === absorbedId ? { ...e, eventMvpPlayerId: keptId } : e,
            ),
          };
          for (const [id, draft] of organization.drafts) {
            organization.drafts.set(id, { ...draft, performances: draft.performances.map(follow) });
          }
          for (const [editionId, record] of organization.editionRecords) {
            if (!record.participantIds.includes(absorbedId)) continue;
            const ids = new Set(
              record.participantIds.map((id) => (id === absorbedId ? keptId : id)),
            );
            organization.editionRecords.set(editionId, { ...record, participantIds: [...ids] });
          }
          const aliases = organization.aliases.get(keptId) ?? new Set<string>();
          for (const alias of plan.aliasesAdded) aliases.add(alias);
          organization.aliases.set(keptId, aliases);
          organization.aliases.delete(absorbedId);
          const absorbedStints = (organization.stints.get(absorbedId) ?? []).map((st, i) =>
            `${absorbedId}:${String(i)}` === plan.membershipClosed ? { ...st, leftOn: on } : st,
          );
          organization.stints.set(keptId, [
            ...(organization.stints.get(keptId) ?? []),
            ...absorbedStints,
          ]);
          organization.stints.delete(absorbedId);
          organization.discordLinks.delete(absorbedId);
          if (plan.discordUserIdTransferred !== null) {
            organization.discordLinks.set(keptId, plan.discordUserIdTransferred);
          }
          for (const [id, into] of organization.mergedInto) {
            if (into === absorbedId) organization.mergedInto.set(id, keptId);
          }
          organization.mergedInto.set(absorbedId, keptId);
        });
      },
      importDirectory(organizationId) {
        const organization = find(organizationId);
        return Promise.resolve({
          // La mémoire n'archive pas les joueurs.
          players: organization.facts.players
            .filter((p) => !organization.mergedInto.has(p.id))
            .map((p) => {
              const current = organization.stints.get(p.id)?.find((s) => s.leftOn === null);
              return {
                playerId: p.id,
                aliases: [p.nickname, ...(organization.aliases.get(p.id) ?? [])],
                teamTag: current ? (organization.teams.get(current.teamId)?.tag ?? null) : null,
                archived: false,
                status: current?.status ?? null,
              };
            }),
        });
      },
      create(organizationId, nickname) {
        const organization = find(organizationId);
        const id = crypto.randomUUID();
        organization.facts = {
          ...organization.facts,
          players: [...organization.facts.players, { id, nickname }],
        };
        return Promise.resolve(id);
      },
      rename(organizationId, playerId, nickname) {
        const organization = find(organizationId);
        organization.facts = {
          ...organization.facts,
          players: organization.facts.players.map((p) =>
            p.id === playerId ? { ...p, nickname } : p,
          ),
        };
        return Promise.resolve();
      },
      addAlias(organizationId, playerId, alias) {
        const { aliases } = find(organizationId);
        aliases.set(playerId, new Set([...(aliases.get(playerId) ?? []), alias]));
        return Promise.resolve();
      },
      discordOwner(organizationId, discordUserId) {
        const owner = [...find(organizationId).discordLinks].find(([, d]) => d === discordUserId);
        return Promise.resolve(owner?.[0]);
      },
      linkDiscord(organizationId, playerId, discordUserId) {
        return Promise.resolve().then(() => {
          const { discordLinks } = find(organizationId);
          if (discordUserId === null) discordLinks.delete(playerId);
          else discordLinks.set(playerId, discordUserId);
        });
      },
    },
    registrations: {
      count: (organizationId, editionId) =>
        Promise.resolve(
          find(organizationId).registrations.filter((r) => r.editionId === editionId).length,
        ),
      isRegistered: (organizationId, editionId, discordUserId) =>
        Promise.resolve(
          find(organizationId).registrations.some(
            (r) => r.editionId === editionId && r.discordUserId === discordUserId,
          ),
        ),
      save(organizationId, registration) {
        const organization = find(organizationId);
        const existing = organization.registrations.find((r) => sameRegistration(r, registration));
        organization.registrations = [
          ...organization.registrations.filter((r) => r !== existing),
          { ...registration, id: existing?.id ?? crypto.randomUUID() },
        ];
        return Promise.resolve();
      },
      remove(organizationId, editionId, discordUserId) {
        const organization = find(organizationId);
        organization.registrations = organization.registrations.filter(
          (r) => !sameRegistration(r, { editionId, discordUserId }),
        );
        return Promise.resolve();
      },
      removeById(organizationId, editionId, registrationId) {
        const organization = find(organizationId);
        const kept = organization.registrations.filter(
          (r) => r.id !== registrationId || r.editionId !== editionId,
        );
        const removed = kept.length < organization.registrations.length;
        organization.registrations = kept;
        return Promise.resolve(removed);
      },
    },
    cards: {
      ownCard(organizationId, discordUserId) {
        const organization = find(organizationId);
        // La mémoire n'archive pas les joueurs : ce refus se teste sur Postgres.
        const playerId = [...organization.discordLinks].find(([, d]) => d === discordUserId)?.[0];
        if (playerId === undefined || organization.mergedInto.has(playerId)) {
          return Promise.resolve(undefined);
        }
        return Promise.resolve({ playerId, career: careerOf(organization, playerId) });
      },
      ownBadges(organizationId, playerId) {
        const { facts, projections, editions } = find(organizationId);
        const own = projections?.badges.filter((badge) => badge.playerId === playerId) ?? [];
        return Promise.resolve(
          own.flatMap(({ kind, editionId }) => {
            const edition = facts.editions.find(({ id }) => id === editionId);
            if (!edition) return [];
            const matches = facts.matches.filter((match) => match.editionId === editionId);
            return {
              kind,
              edition: {
                type: edition.type,
                date: edition.date,
                closedAt: editions.get(editionId)?.closedAt ?? null,
                hasPublishedResults: matches.length > 0,
                hasPublishedFinal: matches.some(({ isFinal }) => isFinal === true),
              },
            };
          }),
        );
      },
      customize(organizationId, playerId, { title, background, badges, riotAccounts }) {
        const { customizations } = find(organizationId);
        const stored = customizations.get(playerId) ?? NO_CUSTOMIZATION;
        customizations.set(playerId, {
          ...stored,
          ...(title !== undefined && { title }),
          ...(background !== undefined && { background }),
          ...(badges && { selectedBadges: badges }),
          ...(riotAccounts && { riotAccounts }),
        });
        return Promise.resolve();
      },
    },
    photos: {
      find: (organizationId, discordUserId) =>
        Promise.resolve(find(organizationId).photos.get(discordUserId)),
      save(organizationId, discordUserId, photo) {
        find(organizationId).photos.set(discordUserId, photo);
        return Promise.resolve();
      },
      scheduleDeletion(organizationId, files, from) {
        for (const file of files) find(organizationId).photoDeletions.set(file, from);
        return Promise.resolve();
      },
      unscheduleDeletion(organizationId, files) {
        for (const file of files) find(organizationId).photoDeletions.delete(file);
        return Promise.resolve();
      },
      releaseUnlinked(organizationId, now) {
        // La mémoire n'archive pas les joueurs : ce cas se teste sur Postgres.
        const { photos, photoDeletions, discordLinks } = find(organizationId);
        const linked = new Set(discordLinks.values());
        for (const [discordUserId, photo] of photos) {
          if (linked.has(discordUserId) || photo.file === null) continue;
          photoDeletions.set(photo.file, now);
          photos.set(discordUserId, { ...photo, file: null, avatarHash: null });
        }
        return Promise.resolve();
      },
      dueForDeletion: (organizationId, now) =>
        Promise.resolve(
          [...find(organizationId).photoDeletions]
            .filter(([, from]) => from <= now)
            .map(([file]) => file),
        ),
    },
    commandLog: {
      append(entry) {
        return Promise.resolve().then(() => {
          find(entry.organizationId).commandLog.push(entry);
        });
      },
    },
  };

  return {
    ...recomputePorts,
    addOrganization(organizationId, rules, facts, discord) {
      organizations.set(organizationId, {
        rules,
        discord,
        facts,
        members: new Map(),
        editions: new Map(facts.editions.map((e) => [e.id, { version: 1, closedAt: null }])),
        editionRecords: new Map(
          facts.editions.map((e, i) => [
            e.id,
            {
              name: `Édition d’essai ${String(i + 1)}`,
              type: e.type,
              date: e.date,
              startTime: null,
              seasonId: e.seasonId,
              prestige: e.prestige,
              location: null,
              url: null,
              subtitle: null,
              description: null,
              bannerPattern: null,
              streamed: false,
              capacity: null,
              arrakisWon: e.arrakisWon ?? null,
              participantIds: e.participantIds ?? [],
              archived: false,
            },
          ]),
        ),
        drafts: new Map(),
        series: new Map(),
        imports: new Map(),
        seasons: new Map(
          facts.seasons.map((s, i) => [
            s.id,
            {
              name: `Saison ${String(i + 1)}`,
              status: 'open',
              startDate: null,
              endDate: null,
              plannedEndDate: null,
            },
          ]),
        ),
        teams: new Map(
          facts.teams.map((t) => [
            t.id,
            {
              tag: t.tag,
              name: t.name,
              divisions: [],
              color: null,
              logoFile: null,
              archivedAt: t.archived ? '2026-01-01T00:00:00.000Z' : null,
              formerTags: t.formerTags,
              formerNames: t.formerNames,
            },
          ]),
        ),
        stints: new Map(),
        mergedInto: new Map(),
        discordLinks: new Map(),
        aliases: new Map(),
        customizations: new Map(),
        photos: new Map(),
        photoDeletions: new Map(),
        forcedRatings: new Map(),
        registrations: [],
        commandLog: [],
        publishers: new Map(),
        patchNotes: [],
        followedChannels: [],
      });
    },
    addMember(organizationId, userId, role) {
      find(organizationId).members.set(userId, role);
    },
    roleOf: (organizationId, userId) => organizations.get(organizationId)?.members.get(userId),
    registrationsOf: (organizationId, editionId) =>
      find(organizationId).registrations.filter((r) => r.editionId === editionId),
    addDiscordIdentity(userId, id, name = 'Compte d’essai') {
      discordIdentities.set(userId, { id, name });
    },
    setDiscordServer(organizationId, discord) {
      find(organizationId).discord = discord;
    },
    setDiscordAvatar(userId, url) {
      discordAvatars.set(userId, url);
    },
    shownPhotosOf(organizationId) {
      const { discordLinks, photos } = find(organizationId);
      return new Map(
        [...discordLinks].flatMap(([playerId, discordUserId]) => {
          const file = photos.get(discordUserId)?.file;
          return file == null ? [] : [[playerId, file] as const];
        }),
      );
    },
    removeDiscordIdentity(userId) {
      discordIdentities.delete(userId);
    },
    addDraftMatch(organizationId, match, performances) {
      find(organizationId).drafts.set(match.id, { match, performances });
    },
    patchNotesOf: (organizationId) => find(organizationId).patchNotes,
    projectionsOf: (organizationId) => organizations.get(organizationId)?.projections,
    seasonOf: (organizationId, seasonId) =>
      organizations.get(organizationId)?.seasons.get(seasonId),
    closeSeasonWithoutRewardRules(organizationId, seasonId) {
      const season = find(organizationId).seasons.get(seasonId);
      if (!season) throw new Error(`Saison ${seasonId} introuvable.`);
      season.status = 'closed';
      setSeasonFact(find(organizationId), { id: seasonId, closedAt: null });
    },
    teamOf: (organizationId, teamId) => organizations.get(organizationId)?.teams.get(teamId),
    addPublishedMatch(organizationId, match, performances) {
      const organization = find(organizationId);
      organization.facts = {
        ...organization.facts,
        matches: [...organization.facts.matches, match],
        performances: [...organization.facts.performances, ...performances],
      };
    },
    setSeasonRating(organizationId, playerId, rating) {
      find(organizationId).forcedRatings.set(playerId, rating);
    },
    customizationOf: (organizationId, playerId) =>
      find(organizationId).customizations.get(playerId),
    setCustomization(organizationId, playerId, customization) {
      find(organizationId).customizations.set(playerId, customization);
    },
    profileOf(organizationId, playerId) {
      const organization = organizations.get(organizationId);
      const player = organization?.facts.players.find((p) => p.id === playerId);
      if (!organization || !player) return undefined;
      return {
        nickname: player.nickname,
        mergedInto: organization.mergedInto.get(playerId) ?? null,
        discordUserId: organization.discordLinks.get(playerId) ?? null,
        aliases: [...(organization.aliases.get(playerId) ?? [])].sort(),
      };
    },
    performanceMatchIdsOf(organizationId, playerId) {
      const organization = organizations.get(organizationId);
      if (!organization) return [];
      return [
        ...organization.facts.performances,
        ...[...organization.drafts.values()].flatMap((d) => d.performances),
      ]
        .filter((p) => p.playerId === playerId)
        .map((p) => p.matchId)
        .sort();
    },
    editionRecordOf(organizationId, editionId) {
      const record = organizations.get(organizationId)?.editionRecords.get(editionId);
      return record && { ...record, participantIds: [...record.participantIds].sort() };
    },
    addPlayers(organizationId, players) {
      const organization = find(organizationId);
      organization.facts = {
        ...organization.facts,
        players: [...organization.facts.players, ...players],
      };
    },
    recordedMatchOf(organizationId, matchId) {
      const organization = organizations.get(organizationId);
      if (!organization) return undefined;
      const draft = organization.drafts.get(matchId);
      const match = draft?.match ?? organization.facts.matches.find((m) => m.id === matchId);
      if (!match) return undefined;
      const performances = (
        draft?.performances ?? organization.facts.performances.filter((p) => p.matchId === matchId)
      )
        .map(({ matchId: _id, ...p }) => p)
        .sort((x, y) => x.line - y.line || x.side.localeCompare(y.side));
      return {
        editionId: match.editionId,
        matchNumber: match.matchNumber,
        winnerTeam: match.winnerTeam,
        durationSeconds: match.durationSeconds,
        draft: draft !== undefined,
        isFinal: match.isFinal === true,
        series: match.series ?? null,
        mvpPlayerId: match.mvpPlayerId ?? null,
        performances,
      };
    },
    setMatchMvp(organizationId, matchId, mvpPlayerId) {
      const organization = find(organizationId);
      organization.facts = {
        ...organization.facts,
        matches: organization.facts.matches.map((m) =>
          m.id === matchId ? { ...m, mvpPlayerId } : m,
        ),
      };
    },
    markMerged(organizationId, absorbedId, keptId) {
      find(organizationId).mergedInto.set(absorbedId, keptId);
    },
    // Dans l'ordre de la base : par arrivée, le passage en cours en dernier.
    stintsOf: (organizationId, playerId) =>
      [...(organizations.get(organizationId)?.stints.get(playerId) ?? [])].sort(
        (a, b) =>
          a.joinedOn.localeCompare(b.joinedOn) ||
          (a.leftOn ?? '9999-12-31').localeCompare(b.leftOn ?? '9999-12-31'),
      ),
    editionOf: (organizationId, editionId) =>
      organizations.get(organizationId)?.editions.get(editionId),
    commandLogOf: (organizationId) => organizations.get(organizationId)?.commandLog ?? [],
    publicationsOf: (organizationId) => {
      const { facts, publishers } = find(organizationId);
      return facts.publications.map(({ id, designatesEventMvp = false, ...publication }) => ({
        ...publication,
        publishedBy: publishers.get(id) ?? '',
        designatesEventMvp,
      }));
    },
    unitOfWork: { run: (_organizationId, work) => work(transactionPorts) },
  };
}

/** La même inscription : un compte n'en a qu'une par édition. */
const sameRegistration = (
  a: Pick<Registration, 'editionId' | 'discordUserId'>,
  b: Pick<Registration, 'editionId' | 'discordUserId'>,
): boolean => a.editionId === b.editionId && a.discordUserId === b.discordUserId;

/** Les joueurs des matchs d'une édition, publiés ou en brouillon, triés par identifiant. */
function playerIdsOf({ facts, drafts }: StoredOrganization, editionId: string): string[] {
  const matchIds = new Set(facts.matches.filter((m) => m.editionId === editionId).map((m) => m.id));
  const performances = [
    ...facts.performances.filter((p) => matchIds.has(p.matchId)),
    ...[...drafts.values()]
      .filter((d) => d.match.editionId === editionId)
      .flatMap((d) => d.performances),
  ];
  return [...new Set(performances.map((p) => p.playerId))].sort();
}

/** Écrit le MVP de soirée d'une édition, et quelle publication le désigne (ADR 0050). */
function writeEventMvp(
  organization: StoredOrganization,
  editionId: string,
  eventMvp: DesignatedEventMvp | null,
): void {
  const { facts } = organization;
  organization.facts = {
    ...facts,
    editions: facts.editions.map((e) => {
      if (e.id !== editionId) return e;
      const { eventMvpPlayerId: _replaced, ...withoutMvp } = e;
      return eventMvp ? { ...withoutMvp, eventMvpPlayerId: eventMvp.playerId } : withoutMvp;
    }),
    publications: facts.publications.map((p) =>
      p.editionId === editionId
        ? { ...p, designatesEventMvp: p.id === eventMvp?.publicationId }
        : p,
    ),
  };
}

/** Change les matchs à venir, que le recalcul lit dans les faits. */
function changeScheduledMatches(
  organization: StoredOrganization,
  change: (all: Facts['scheduledMatches']) => Facts['scheduledMatches'],
): void {
  const { facts } = organization;
  organization.facts = { ...facts, scheduledMatches: change(facts.scheduledMatches) };
}

/** Écrit dans les faits ce que le recalcul lit d'une saison. */
function setSeasonFact(organization: StoredOrganization, season: SeasonFact): void {
  const others = organization.facts.seasons.filter((s) => s.id !== season.id);
  organization.facts = { ...organization.facts, seasons: [...others, season] };
}

/** Écrit dans les faits ce que le recalcul lit d'une édition. */
function setEditionFact(
  organization: StoredOrganization,
  editionId: string,
  { type, date, seasonId, prestige }: EditionRecord | Omit<EditionRecord, 'archived'>,
): void {
  const others = organization.facts.editions.filter((e) => e.id !== editionId);
  const previous = organization.facts.editions.find((e) => e.id === editionId);
  organization.facts = {
    ...organization.facts,
    editions: [...others, { ...previous, id: editionId, type, date, seasonId, prestige }],
  };
}

/** Ses équipes, comme le recalcul et l'import les lisent. */
const teamFacts = ({ teams }: StoredOrganization): readonly TeamFact[] =>
  [...teams]
    .map(([id, { tag, name, archivedAt, formerTags, formerNames }]) => ({
      id,
      tag,
      name,
      archived: archivedAt !== null,
      formerTags,
      formerNames,
    }))
    .sort((a, b) => (a.id < b.id ? -1 : 1));

/** Ses faits, avec les participants et la victoire saisis ; ceux d'une édition archivée tombent. */
function withParticipants(organization: StoredOrganization | undefined): Facts {
  if (!organization) return EMPTY;
  const { facts, editionRecords } = organization;
  return {
    ...facts,
    teams: teamFacts(organization),
    editions: facts.editions.map(({ participantIds: _ids, arrakisWon: _won, ...edition }) => {
      const record = editionRecords.get(edition.id);
      const arrakisWon = record?.arrakisWon ?? null;
      const participantIds = record?.archived === false ? record.participantIds : [];
      return {
        ...edition,
        ...(participantIds.length > 0 && { participantIds }),
        ...(arrakisWon !== null && { arrakisWon }),
      };
    }),
  };
}

/** Le parcours d'un joueur, comme la vue `player_card_view` le compte. */
function careerOf(organization: StoredOrganization, playerId: string): Career {
  const { facts, seasons, editionRecords, projections, forcedRatings } = organization;
  const played = facts.performances.filter((p) => p.playerId === playerId);
  const total = (stat: 'kills' | 'deaths' | 'assists') => played.reduce((n, p) => n + p[stat], 0);
  const projected = projections?.seasonRatings.find(
    (r) => r.playerId === playerId && seasons.get(r.seasonId)?.status === 'open',
  )?.rating;
  const forced = forcedRatings.get(playerId);
  return {
    games: played.length,
    wins: played.filter((p) => p.result === 'win').length,
    kills: total('kills'),
    deaths: total('deaths'),
    assists: total('assists'),
    roles: played.map((p) => p.role),
    teams: played.map((p) => p.team),
    eventMvps: facts.editions.filter(
      (e) => e.eventMvpPlayerId === playerId && editionRecords.get(e.id)?.archived !== true,
    ).length,
    seasonRating: forced === undefined ? (projected ?? null) : forced,
  };
}

const NO_CUSTOMIZATION: StoredCustomization = {
  title: null,
  background: null,
  selectedBadges: [],
  riotAccounts: [],
};

const EMPTY: Facts = {
  seasons: [],
  editions: [],
  matches: [],
  performances: [],
  players: [],
  publications: [],
  patchNotes: [],
  teams: [],
  scheduledMatches: [],
};
