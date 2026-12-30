import {
  CommandRejected,
  rulingOf,
  type CardRepository,
  toPublicationFact,
  type Clock,
  type CommandLog,
  type DesignatedEventMvp,
  type EditionDetails,
  type EditionRepository,
  type EditionGame,
  type FollowedChannelRepository,
  type IdentityRepository,
  type MembershipRepository,
  type PatchNoteRepository,
  type PhotoRepository,
  type PlayerRepository,
  type PublicationRow,
  type RegistrationRepository,
  type ScheduledMatchDetails,
  type ScheduledMatchRepository,
  type ScheduledMatchRow,
  type SeasonRepository,
  type RosterStatus,
  type SeasonStatus,
  type TeamRepository,
  type UnitOfWork,
} from '../application/index.ts';
import {
  matchEntryFacts,
  type BadgeKind,
  type Career,
  type Division,
  type EditionType,
  type PerformanceFact,
  type RatingRulesName,
} from '../domain/index.ts';
import type { Sql, TransactionSql } from 'postgres';
import { postgresRecomputePorts } from './ports.ts';
import { readTeams } from './read.ts';

/** L'heure du serveur. */
export const systemClock: Clock = { now: () => new Date() };

/**
 * L'unité de travail sur Postgres : une transaction qui commence par
 * verrouiller la ligne de l'organisation (ADR 0009). Une seconde commande de
 * la même organisation attend que la première ait fini.
 */
export function postgresUnitOfWork(sql: Sql): UnitOfWork {
  return {
    async run(organizationId, work) {
      // `begin` rend `UnwrapPromiseArray<T>`, qui vaut T pour un résultat qui n'est pas un tableau de promesses.
      return (await sql.begin(async (tx) => {
        await tx`select 1 from organizations where id = ${organizationId} for update`;
        return work({
          ...postgresRecomputePorts(tx),
          memberships: postgresMemberships(tx),
          identities: postgresIdentities(tx),
          editions: postgresEditions(tx),
          seasons: postgresSeasons(tx),
          scheduledMatches: postgresScheduledMatches(tx),
          teams: postgresTeams(tx),
          players: postgresPlayers(tx),
          registrations: postgresRegistrations(tx),
          cards: postgresCards(tx),
          photos: postgresPhotos(tx),
          patchNotes: postgresPatchNotes(tx),
          followedChannels: postgresFollowedChannels(tx),
          commandLog: postgresCommandLog(tx),
        });
      })) as Awaited<ReturnType<typeof work>>;
    },
  };
}

function postgresMemberships(tx: TransactionSql): MembershipRepository {
  return {
    async isAdmin(organizationId, userId) {
      // La même règle que les droits de la base, fraîcheur comprise (ADR 0030).
      const [result] = await tx<{ admin: boolean }[]>`
        select public.is_admin_of(${organizationId}, ${userId}) as admin`;
      return result?.admin === true;
    },
    async isMember(organizationId, userId) {
      const [membership] = await tx`
        select 1 from organization_members
        where organization_id = ${organizationId} and user_id = ${userId}`;
      return membership !== undefined;
    },
    async setRole(organizationId, userId, role, syncedAt) {
      if (role === null) {
        await tx`
          delete from organization_members
          where organization_id = ${organizationId} and user_id = ${userId}`;
        return;
      }
      await tx`
        insert into organization_members (organization_id, user_id, role, synced_at)
        values (${organizationId}, ${userId}, ${role}, ${syncedAt})
        on conflict (organization_id, user_id)
        do update set role = excluded.role, synced_at = excluded.synced_at`;
    },
  };
}

function postgresIdentities(tx: TransactionSql): IdentityRepository {
  return {
    async discordUserId(userId) {
      // L'identité Discord vient de Supabase Auth, jamais du site (ADR 0002).
      const [identity] = await tx<{ provider_id: string }[]>`
        select provider_id from auth.identities
        where user_id = ${userId} and provider = 'discord'`;
      return identity?.provider_id;
    },
    async discordAccount(userId) {
      // Le nom affiché, puis à défaut le nom d'utilisateur : comme l'en-tête du site.
      const [account] = await tx<{ id: string; name: string | null }[]>`
        select provider_id as id,
               left(coalesce(
                 nullif(btrim(identity_data -> 'custom_claims' ->> 'global_name'), ''),
                 nullif(btrim(identity_data ->> 'full_name'), ''),
                 nullif(btrim(identity_data ->> 'name'), '')), 80) as name
        from auth.identities
        where user_id = ${userId} and provider = 'discord'`;
      return account?.name ? { id: account.id, name: account.name } : undefined;
    },
    async discordAvatar(userId) {
      // Réécrite par Supabase Auth à chaque connexion ; un utilisateur ne peut pas la changer.
      const [avatar] = await tx<{ id: string; url: string | null }[]>`
        select provider_id as id, identity_data ->> 'avatar_url' as url
        from auth.identities
        where user_id = ${userId} and provider = 'discord'`;
      return avatar && { discordUserId: avatar.id, url: avatar.url };
    },
  };
}

function postgresEditions(tx: TransactionSql): EditionRepository {
  return {
    async find(organizationId, editionId) {
      const [edition] = await tx<
        {
          name: string;
          version: number;
          closed_at: Date | null;
          draft_match_ids: string[];
          season_closed: boolean;
          type: EditionType;
          date: string;
          capacity: number | null;
          archived: boolean;
          match_ids: string[];
          games: EditionGame[];
          player_ids: string[];
          published_player_ids: string[];
          event_mvp_player_id: string | null;
        }[]
      >`
        select e.name, e.version, e.closed_at, e.type, e.date::text, e.capacity, e.event_mvp_player_id,
               e.archived_at is not null as archived,
               array(select m.id from matches m where m.edition_id = e.id and m.draft order by m.id)
                 as draft_match_ids,
               array(select m.id from matches m where m.edition_id = e.id order by m.id) as match_ids,
               (select coalesce(json_agg(
                          json_build_object(
                            'matchId', m.id, 'matchNumber', m.match_number,
                            'winnerTeam', m.winner_team, 'isFinal', m.is_final,
                            'teams', json_build_array(coalesce(t.team_a, ''), coalesce(t.team_b, '')),
                            'series', case when se.id is not null then json_build_object(
                              'id', se.id, 'round', se.round, 'matchday', se.matchday,
                              'bestOf', se.best_of) end)
                          order by m.match_number), '[]')
                from matches m
                left join series se on se.id = m.series_id
                left join lateral (
                  select min(p.team) filter (where p.side = 'A') as team_a,
                         min(p.team) filter (where p.side = 'B') as team_b
                  from performances p where p.match_id = m.id
                ) t on true
                where m.edition_id = e.id) as games,
               array(select distinct p.player_id from matches m join performances p on p.match_id = m.id
                     where m.edition_id = e.id order by p.player_id) as player_ids,
               array(select distinct p.player_id from matches m join performances p on p.match_id = m.id
                     where m.edition_id = e.id and not m.draft order by p.player_id)
                 as published_player_ids,
               coalesce(s.status = 'closed', false) as season_closed
        from editions e
        left join seasons s on s.id = e.season_id
        where e.organization_id = ${organizationId} and e.id = ${editionId}`;
      if (!edition) return undefined;
      const publications = await tx<PublicationRow[]>`
        select id, edition_id, published_at, match_ids, designates_event_mvp from publications
        where organization_id = ${organizationId} and edition_id = ${editionId}`;
      return {
        name: edition.name,
        version: edition.version,
        closedAt: toIso(edition.closed_at),
        draftMatchIds: edition.draft_match_ids,
        seasonClosed: edition.season_closed,
        type: edition.type,
        date: edition.date,
        capacity: edition.capacity,
        archived: edition.archived,
        matchIds: edition.match_ids,
        games: edition.games,
        playerIds: edition.player_ids,
        publishedPlayerIds: edition.published_player_ids,
        publications: publications.map(toPublicationFact),
        eventMvpPlayerId: edition.event_mvp_player_id,
      };
    },
    async close(organizationId, editionId, closedAt, version) {
      const newVersion = await bumpVersion(tx, organizationId, editionId, version);
      await tx`
        update editions set closed_at = ${closedAt}
        where organization_id = ${organizationId} and id = ${editionId}`;
      return newVersion;
    },
    async importOf(organizationId, readRows) {
      const [found] = await tx<{ id: string; name: string }[]>`
        select id, name from editions
        where organization_id = ${organizationId}
          and source_file_hash = encode(sha256(convert_to(${readRows}, 'UTF8')), 'hex')`;
      return found && { editionId: found.id, editionName: found.name };
    },
    async recordImport(organizationId, editionId, readRows) {
      await tx`
        -- L'empreinte SHA-256 des lignes lues (ADR 0039) ; la v1 hachait le fichier même.
        update editions set source_file_hash = encode(sha256(convert_to(${readRows}, 'UTF8')), 'hex')
        where organization_id = ${organizationId} and id = ${editionId}`;
    },
    async openSeries(organizationId, editionId, { round, matchday, bestOf }) {
      const [opened] = await tx<{ id: string }[]>`
        insert into series (organization_id, edition_id, round, matchday, best_of)
        values (${organizationId}, ${editionId}, ${round}, ${matchday}, ${bestOf})
        returning id`;
      if (!opened) throw new Error('Série : écriture impossible.');
      return opened.id;
    },
    async correctSeries(organizationId, editionId, { id, round, matchday, bestOf }, version) {
      const newVersion = await bumpVersion(tx, organizationId, editionId, version);
      await tx`
        update series set round = ${round}, matchday = ${matchday}, best_of = ${bestOf}
        where organization_id = ${organizationId} and id = ${id}`;
      await tx`
        update matches set is_final = ${round === 'grandFinal'}
        where organization_id = ${organizationId} and series_id = ${id}`;
      return newVersion;
    },
    async recordDraftMatch(organizationId, editionId, entry, seriesId, version) {
      const newVersion = await bumpVersion(tx, organizationId, editionId, version);
      const [next] = await tx<{ match_number: number }[]>`
        select coalesce(max(match_number), 0) + 1 as match_number
        from matches where organization_id = ${organizationId} and edition_id = ${editionId}`;
      const matchNumber = next?.match_number ?? 1;
      const matchId = crypto.randomUUID();
      const { match, performances } = matchEntryFacts(entry, { matchId, editionId, matchNumber });
      await tx`
        insert into matches (id, organization_id, edition_id, match_number, winner_team, duration_seconds,
                             is_final, series_id, draft)
        values (${matchId}, ${organizationId}, ${editionId}, ${matchNumber}, ${match.winnerTeam},
                ${match.durationSeconds}, ${match.isFinal === true}, ${seriesId}, true)`;
      await insertPerformances(tx, organizationId, performances);
      return { matchId, matchNumber, version: newVersion };
    },
    async correctMatch(organizationId, editionId, matchId, entry, seriesId, version) {
      const newVersion = await bumpVersion(tx, organizationId, editionId, version);
      // Le numéro ne s'écrit pas ici : une correction ne le change pas.
      const { match, performances } = matchEntryFacts(entry, {
        matchId,
        editionId,
        matchNumber: 1,
      });
      const playerIds = performances.map((p) => p.playerId);
      // Un MVP du match, venu de la v1, qui n'y joue plus perd aussi son titre.
      await tx`
        update matches
        set winner_team = ${match.winnerTeam}, duration_seconds = ${match.durationSeconds},
            is_final = ${match.isFinal === true}, series_id = ${seriesId},
            mvp_player_id = case when mvp_player_id = any(${playerIds}::uuid[]) then mvp_player_id end
        where organization_id = ${organizationId} and id = ${matchId}`;
      await tx`
        delete from performances
        where organization_id = ${organizationId} and match_id = ${matchId}`;
      await insertPerformances(tx, organizationId, performances);
      await deleteEmptySeries(tx, organizationId, editionId);
      return newVersion;
    },
    async deleteMatch(organizationId, editionId, matchId, version) {
      const newVersion = await bumpVersion(tx, organizationId, editionId, version);
      // Ses performances partent avec lui (`on delete cascade`).
      await tx`delete from matches where organization_id = ${organizationId} and id = ${matchId}`;
      await deleteEmptySeries(tx, organizationId, editionId);
      return newVersion;
    },
    async forgetImport(organizationId, editionId) {
      await tx`
        update editions set source_file_hash = null
        where organization_id = ${organizationId} and id = ${editionId}`;
    },
    async changeEventMvp(organizationId, editionId, eventMvp, version) {
      const newVersion = await bumpVersion(tx, organizationId, editionId, version);
      await writeEventMvp(tx, organizationId, editionId, eventMvp);
      return newVersion;
    },
    async setEventMvp(organizationId, editionId, eventMvp) {
      await writeEventMvp(tx, organizationId, editionId, eventMvp);
    },
    async create(organizationId, edition) {
      const [created] = await tx<{ id: string }[]>`
        insert into editions ${tx(editionColumns(organizationId, edition))}
        returning id`;
      if (!created) throw new Error(`Édition ${edition.name} : écriture impossible.`);
      await setParticipants(tx, organizationId, created.id, edition.participantIds);
      return created.id;
    },
    async update(organizationId, editionId, edition, version) {
      const newVersion = await bumpVersion(tx, organizationId, editionId, version);
      await tx`
        update editions set ${tx(editionColumns(organizationId, edition))}
        where organization_id = ${organizationId} and id = ${editionId}`;
      await setParticipants(tx, organizationId, editionId, edition.participantIds);
      return newVersion;
    },
    async archive(organizationId, editionId, archivedAt, version) {
      const newVersion = await bumpVersion(tx, organizationId, editionId, version);
      await tx`
        update editions set archived_at = ${archivedAt}
        where organization_id = ${organizationId} and id = ${editionId}`;
      return newVersion;
    },
    async publish(
      organizationId,
      { editionId, matchIds, publishedAt, publishedBy, eventMvpPlayerId },
      version,
    ) {
      const newVersion = await bumpVersion(tx, organizationId, editionId, version);
      await tx`
        update matches set draft = false
        where organization_id = ${organizationId} and id = any(${matchIds as string[]}::uuid[])`;
      if (eventMvpPlayerId !== null) {
        await tx`
          update editions set event_mvp_player_id = ${eventMvpPlayerId}
          where organization_id = ${organizationId} and id = ${editionId}`;
      }
      const [publication] = await tx<{ id: string }[]>`
        insert into publications (organization_id, edition_id, published_by, published_at, match_ids,
                                  designates_event_mvp)
        values (${organizationId}, ${editionId}, ${publishedBy}, ${publishedAt},
                ${matchIds as string[]}::uuid[], ${eventMvpPlayerId !== null})
        returning id`;
      if (!publication) throw new Error('Publication : écriture impossible.');
      return { publicationId: publication.id, version: newVersion };
    },
  };
}

/** Écrit le MVP de soirée d'une édition, et quelle publication le désigne (ADR 0050). */
async function writeEventMvp(
  tx: TransactionSql,
  organizationId: string,
  editionId: string,
  eventMvp: DesignatedEventMvp | null,
): Promise<void> {
  await tx`
    update editions set event_mvp_player_id = ${eventMvp?.playerId ?? null}
    where organization_id = ${organizationId} and id = ${editionId}`;
  // Sans publication à désigner, la comparaison avec null est fausse pour toutes.
  await tx`
    update publications
    set designates_event_mvp = (id is not distinct from ${eventMvp?.publicationId ?? null}::uuid)
    where organization_id = ${organizationId} and edition_id = ${editionId}`;
}

/** Supprime les séries de l'édition qui n'ont plus de manche (ADR 0074). */
async function deleteEmptySeries(
  tx: TransactionSql,
  organizationId: string,
  editionId: string,
): Promise<void> {
  await tx`
    delete from series se
    where se.organization_id = ${organizationId} and se.edition_id = ${editionId}
      and not exists (select 1 from matches m where m.series_id = se.id)`;
}

/** Écrit les performances d'un match. */
async function insertPerformances(
  tx: TransactionSql,
  organizationId: string,
  performances: readonly PerformanceFact[],
): Promise<void> {
  await tx`
    insert into performances ${tx(
      performances.map((p) => ({
        organization_id: organizationId,
        match_id: p.matchId,
        line: p.line,
        side: p.side,
        player_id: p.playerId,
        team: p.team,
        role: p.role,
        champion: p.champion,
        result: p.result,
        kills: p.kills,
        deaths: p.deaths,
        assists: p.assists,
        gold: p.gold,
      })),
    )}`;
}

/** Les colonnes d'une édition que saisit un admin. */
function editionColumns(
  organizationId: string,
  e: EditionDetails,
): Record<string, string | number | boolean | null> {
  return {
    organization_id: organizationId,
    name: e.name,
    subtitle: e.subtitle,
    type: e.type,
    date: e.date,
    ...(e.startTime !== undefined && { start_time: e.startTime }),
    season_id: e.seasonId,
    prestige: e.prestige,
    location: e.location,
    url: e.url,
    description: e.description,
    banner_pattern: e.bannerPattern,
    streamed: e.streamed,
    capacity: e.capacity,
    arrakis_won: e.arrakisWon,
  };
}

/** Remplace les participants d'une édition. */
async function setParticipants(
  tx: TransactionSql,
  organizationId: string,
  editionId: string,
  playerIds: readonly string[],
): Promise<void> {
  await tx`delete from edition_participants where edition_id = ${editionId}`;
  if (playerIds.length === 0) return;
  await tx`
    insert into edition_participants ${tx(
      playerIds.map((playerId) => ({
        organization_id: organizationId,
        edition_id: editionId,
        player_id: playerId,
      })),
    )}`;
}

/**
 * Augmente la version d'une édition encore à `version` ; sinon, un conflit
 * (ADR 0005). La commande a déjà comparé les versions sous le verrou de
 * l'organisation : la condition reste le garde de la base.
 */
async function bumpVersion(
  tx: TransactionSql,
  organizationId: string,
  editionId: string,
  version: number,
): Promise<number> {
  const [edition] = await tx<{ version: number }[]>`
    update editions set version = version + 1
    where organization_id = ${organizationId} and id = ${editionId} and version = ${version}
    returning version`;
  if (!edition)
    throw new CommandRejected('stale_version', `Édition ${editionId} : version périmée.`);
  return edition.version;
}

function postgresSeasons(tx: TransactionSql): SeasonRepository {
  return {
    async find(organizationId, seasonId) {
      const [season] = await tx<{ status: SeasonStatus; start_date: string | null }[]>`
        select status, start_date::text from seasons
        where organization_id = ${organizationId} and id = ${seasonId}`;
      return season && { status: season.status, startDate: season.start_date };
    },
    async activeSeasonId(organizationId) {
      const [season] = await tx<{ id: string }[]>`
        select id from seasons where organization_id = ${organizationId} and status = 'open'`;
      return season?.id;
    },
    async nameTaken(organizationId, name) {
      const [season] = await tx`
        select 1 from seasons where organization_id = ${organizationId} and name = ${name}`;
      return season !== undefined;
    },
    async open(organizationId, { name, year, startDate, plannedEndDate }) {
      const [season] = await tx<{ id: string }[]>`
        insert into seasons (organization_id, name, year, start_date, planned_end_date, status)
        values (${organizationId}, ${name}, ${year}, ${startDate}, ${plannedEndDate}, 'open')
        returning id`;
      if (!season) throw new Error(`Saison ${name} : écriture impossible.`);
      return season.id;
    },
    async close(organizationId, seasonId, { endDate, closedAt, rewardRules }) {
      await tx`
        update seasons set status = 'closed', end_date = ${endDate}, closed_at = ${closedAt},
          reward_rules = ${rewardRules}
        where organization_id = ${organizationId} and id = ${seasonId}`;
    },
    async planEnd(organizationId, seasonId, plannedEndDate) {
      await tx`
        update seasons set planned_end_date = ${plannedEndDate}
        where organization_id = ${organizationId} and id = ${seasonId}`;
    },
  };
}

function postgresPatchNotes(tx: TransactionSql): PatchNoteRepository {
  return {
    async latestRules(organizationId) {
      const [organization] = await tx<{ rules: RatingRulesName }[]>`
        select coalesce(
                 (select n.rules from patch_notes n where n.organization_id = o.id
                  order by n.published_at desc, n.id desc limit 1),
                 o.rating_rules) as rules
        from organizations o where o.id = ${organizationId}`;
      if (!organization) throw new Error(`Organisation ${organizationId} introuvable.`);
      return organization.rules;
    },
    async publish(organizationId, n) {
      const [patchNote] = await tx<{ id: string }[]>`
        insert into patch_notes (organization_id, season_id, rules, title, reason, change_before,
                                 change_after, published_by, published_at)
        values (${organizationId}, ${n.seasonId}, ${n.rules}, ${n.title}, ${n.reason},
                ${n.changeBefore}, ${n.changeAfter}, ${n.publishedBy}, ${n.publishedAt})
        returning id`;
      if (!patchNote) throw new Error('Note de patch : écriture impossible.');
      return patchNote.id;
    },
  };
}

function postgresScheduledMatches(tx: TransactionSql): ScheduledMatchRepository {
  const columns = ({ matchday, teamIds, startsAt }: ScheduledMatchDetails) => ({
    matchday,
    team_a_id: teamIds[0],
    team_b_id: teamIds[1],
    starts_at: startsAt,
  });
  return {
    async find(organizationId, editionId, scheduledMatchId) {
      const [found] = await tx<
        (Pick<ScheduledMatchRow, 'team_a_id' | 'team_b_id' | 'cancelled' | 'forfeit_team_id'> & {
          readonly played: boolean;
        })[]
      >`
        select s.team_a_id, s.team_b_id, s.cancelled, s.forfeit_team_id,
               exists (select 1 from scheduled_match_results r where r.scheduled_match_id = s.id)
                 as played
        from scheduled_matches s
        where s.organization_id = ${organizationId} and s.edition_id = ${editionId}
          and s.id = ${scheduledMatchId}`;
      if (!found) return undefined;
      return {
        played: found.played,
        teamIds: [found.team_a_id, found.team_b_id],
        ruling: rulingOf(found),
      };
    },
    async add(organizationId, editionId, match, enteredAt, version) {
      const newVersion = await bumpVersion(tx, organizationId, editionId, version);
      const row = {
        organization_id: organizationId,
        edition_id: editionId,
        created_at: enteredAt,
        ...columns(match),
      };
      const [added] = await tx<{ id: string }[]>`
        insert into scheduled_matches ${tx(row)} returning id`;
      if (!added) throw new Error('Match à venir : écriture impossible.');
      return { scheduledMatchId: added.id, version: newVersion };
    },
    async correct(organizationId, editionId, scheduledMatchId, match, version) {
      const newVersion = await bumpVersion(tx, organizationId, editionId, version);
      await tx`
        update scheduled_matches set ${tx(columns(match))}
        where organization_id = ${organizationId} and id = ${scheduledMatchId}`;
      return newVersion;
    },
    async rule(organizationId, editionId, scheduledMatchId, ruling, version) {
      const newVersion = await bumpVersion(tx, organizationId, editionId, version);
      const row = {
        cancelled: ruling?.kind === 'cancelled',
        forfeit_team_id: ruling?.kind === 'forfeit' ? ruling.teamId : null,
      };
      await tx`
        update scheduled_matches set ${tx(row)}
        where organization_id = ${organizationId} and id = ${scheduledMatchId}`;
      return newVersion;
    },
    async remove(organizationId, editionId, scheduledMatchId, version) {
      const newVersion = await bumpVersion(tx, organizationId, editionId, version);
      await tx`
        delete from scheduled_matches
        where organization_id = ${organizationId} and id = ${scheduledMatchId}`;
      return newVersion;
    },
  };
}

function postgresFollowedChannels(tx: TransactionSql): FollowedChannelRepository {
  return {
    async list(organizationId) {
      const rows = await tx<{ login: string }[]>`
        select login from followed_channels
        where organization_id = ${organizationId} order by position`;
      return rows.map((row) => row.login);
    },
    async replaceAll(organizationId, logins) {
      await tx`delete from followed_channels where organization_id = ${organizationId}`;
      await tx`
        insert into followed_channels (organization_id, login, position)
        select ${organizationId}::uuid, c.login, c.position::int
        from unnest(${[...logins]}::text[]) with ordinality as c (login, position)`;
    },
  };
}

function postgresTeams(tx: TransactionSql): TeamRepository {
  const logoFile = async (organizationId: string, teamId: string) => {
    const [team] = await tx<{ logo_file: string | null }[]>`
      select logo_file from teams
      where organization_id = ${organizationId} and id = ${teamId}`;
    return team?.logo_file ?? null;
  };
  return {
    async find(organizationId, teamId) {
      const [team] = await tx<{ archived: boolean; divisions: Division[] }[]>`
        select archived_at is not null as archived, divisions from teams
        where organization_id = ${organizationId} and id = ${teamId}`;
      return team && { archived: team.archived, divisions: team.divisions };
    },
    all: (organizationId) => readTeams(tx, organizationId),
    async rename(organizationId, teamId, { tag, name, formerTags, formerNames }) {
      await tx`
        update teams
        set tag = ${tag}, name = ${name}, former_tags = ${[...formerTags]}::text[],
            former_names = ${[...formerNames]}::text[]
        where organization_id = ${organizationId} and id = ${teamId}`;
    },
    async create(organizationId, { tag, name, divisions }) {
      const [team] = await tx<{ id: string }[]>`
        insert into teams (organization_id, tag, name, divisions)
        values (${organizationId}, ${tag}, ${name}, ${divisions as string[]}::text[])
        returning id`;
      if (!team) throw new Error(`Équipe ${tag} : écriture impossible.`);
      return team.id;
    },
    async changeColor(organizationId, teamId, color) {
      await tx`
        update teams set color = ${color}
        where organization_id = ${organizationId} and id = ${teamId}`;
    },
    logoFile,
    async changeLogo(organizationId, teamId, file) {
      const previous = await logoFile(organizationId, teamId);
      await tx`
        update teams set logo_file = ${file}
        where organization_id = ${organizationId} and id = ${teamId}`;
      return previous;
    },
    async changeDivisions(organizationId, teamId, divisions) {
      await tx`
        update teams set divisions = ${divisions as string[]}::text[]
        where organization_id = ${organizationId} and id = ${teamId}`;
    },
    async archive(organizationId, teamId, archivedAt, on) {
      await tx`
        update teams set archived_at = ${archivedAt}
        where organization_id = ${organizationId} and id = ${teamId}`;
      await tx`
        update team_memberships set left_on = ${on}
        where organization_id = ${organizationId} and team_id = ${teamId} and left_on is null`;
    },
    async restore(organizationId, teamId) {
      await tx`
        update teams set archived_at = null
        where organization_id = ${organizationId} and id = ${teamId}`;
    },
    async playerPlace(organizationId, playerId) {
      const [player] = await tx<{ team_id: string | null; status: RosterStatus | null }[]>`
        select m.team_id, m.status from players p
        left join team_memberships m on m.player_id = p.id and m.left_on is null
        where p.organization_id = ${organizationId} and p.id = ${playerId} and p.merged_into is null`;
      if (!player) return undefined;
      const { team_id: teamId, status } = player;
      return { place: teamId === null || status === null ? null : { teamId, status } };
    },
    async transfer(organizationId, playerId, to, on) {
      await tx`
        update team_memberships set left_on = ${on}
        where organization_id = ${organizationId} and player_id = ${playerId} and left_on is null`;
      if (to === null) return;
      await tx`
        insert into team_memberships (organization_id, player_id, team_id, status, joined_on)
        values (${organizationId}, ${playerId}, ${to.teamId}, ${to.status}, ${on})`;
    },
  };
}

function postgresPlayers(tx: TransactionSql): PlayerRepository {
  return {
    async find(organizationId, playerId) {
      const [player] = await tx<{ nickname: string; discord_user_id: string | null }[]>`
        select nickname, discord_user_id from players
        where organization_id = ${organizationId} and id = ${playerId} and merged_into is null`;
      return player && { nickname: player.nickname, discordUserId: player.discord_user_id };
    },
    async mergeFacts(organizationId, absorbedId, keptId) {
      const ids = [absorbedId, keptId];
      const players = await tx<
        {
          id: string;
          nickname: string;
          aliases: string[];
          merged_into: string | null;
          discord_user_id: string | null;
        }[]
      >`
        select p.id, p.nickname, p.merged_into, p.discord_user_id,
               array(select alias from player_aliases a where a.player_id = p.id) as aliases
        from players p
        where p.organization_id = ${organizationId} and p.id = any(${ids}::uuid[])`;
      const performances = await tx<{ match_id: string; player_id: string }[]>`
        select match_id, player_id from performances
        where organization_id = ${organizationId} and player_id = any(${ids}::uuid[])`;
      const eventMvps = await tx<{ id: string; event_mvp_player_id: string }[]>`
        select id, event_mvp_player_id from editions
        where organization_id = ${organizationId} and event_mvp_player_id = any(${ids}::uuid[])`;
      const matchMvps = await tx<{ id: string; mvp_player_id: string }[]>`
        select id, mvp_player_id from matches
        where organization_id = ${organizationId} and mvp_player_id = any(${ids}::uuid[])`;
      const participations = await tx<{ edition_id: string; player_id: string }[]>`
        select edition_id, player_id from edition_participants
        where organization_id = ${organizationId} and player_id = any(${ids}::uuid[])`;
      const memberships = await tx<{ id: string; player_id: string; current: boolean }[]>`
        select id, player_id, left_on is null as current from team_memberships
        where organization_id = ${organizationId} and player_id = any(${ids}::uuid[])`;
      const customized = await tx<{ player_id: string }[]>`
        select player_id from card_customizations
        where organization_id = ${organizationId} and player_id = any(${ids}::uuid[])`;
      return {
        players: players.map((p) => ({
          id: p.id,
          nickname: p.nickname,
          aliases: p.aliases,
          mergedInto: p.merged_into,
          discordUserId: p.discord_user_id,
        })),
        performances: performances.map((p) => ({ matchId: p.match_id, playerId: p.player_id })),
        eventMvps: eventMvps.map((e) => ({ editionId: e.id, playerId: e.event_mvp_player_id })),
        matchMvps: matchMvps.map((m) => ({ matchId: m.id, playerId: m.mvp_player_id })),
        participations: participations.map((p) => ({
          editionId: p.edition_id,
          playerId: p.player_id,
        })),
        memberships: memberships.map((m) => ({
          id: m.id,
          playerId: m.player_id,
          current: m.current,
        })),
        customizedPlayerIds: customized.map((c) => c.player_id),
      };
    },
    async applyMerge(organizationId, plan, on) {
      const { keepId, absorbId } = plan;
      await tx`
        update performances set player_id = ${keepId}
        where organization_id = ${organizationId} and player_id = ${absorbId}`;
      await tx`
        update matches set mvp_player_id = ${keepId}
        where organization_id = ${organizationId} and mvp_player_id = ${absorbId}`;
      await tx`
        update editions set event_mvp_player_id = ${keepId}
        where organization_id = ${organizationId} and event_mvp_player_id = ${absorbId}`;
      // Une participation que le conservé avait déjà tombe (`participationsDropped`).
      await tx`
        insert into edition_participants (organization_id, edition_id, player_id)
        select organization_id, edition_id, ${keepId}::uuid from edition_participants
        where organization_id = ${organizationId} and player_id = ${absorbId}
        on conflict do nothing`;
      await tx`
        delete from edition_participants
        where organization_id = ${organizationId} and player_id = ${absorbId}`;
      if (plan.aliasesAdded.length > 0) {
        await tx`
          insert into player_aliases ${tx(
            plan.aliasesAdded.map((alias) => ({
              organization_id: organizationId,
              player_id: keepId,
              alias,
            })),
          )}
          on conflict do nothing`;
      }
      // Ses graphies sont celles du conservé désormais : un import ne doit plus viser l'absorbé.
      await tx`
        delete from player_aliases
        where organization_id = ${organizationId} and player_id = ${absorbId}`;
      if (plan.membershipClosed !== null) {
        await tx`
          update team_memberships set left_on = ${on}
          where organization_id = ${organizationId} and id = ${plan.membershipClosed}`;
      }
      await tx`
        update team_memberships set player_id = ${keepId}
        where organization_id = ${organizationId} and player_id = ${absorbId}`;
      if (plan.absorbedCustomization === 'transferred') {
        await tx`
          update card_customizations set player_id = ${keepId}
          where organization_id = ${organizationId} and player_id = ${absorbId}`;
      } else if (plan.absorbedCustomization === 'dropped') {
        await tx`
          delete from card_customizations
          where organization_id = ${organizationId} and player_id = ${absorbId}`;
      }
      // Le compte Discord passe au conservé : il faut d'abord le retirer à l'absorbé (unicité).
      await tx`
        update players set merged_into = ${keepId}, discord_user_id = null
        where organization_id = ${organizationId} and id = ${absorbId}`;
      if (plan.discordUserIdTransferred !== null) {
        await tx`
          update players set discord_user_id = ${plan.discordUserIdTransferred}
          where organization_id = ${organizationId} and id = ${keepId}`;
      }
      await tx`
        update players set merged_into = ${keepId}
        where organization_id = ${organizationId} and merged_into = ${absorbId}`;
    },
    async importDirectory(organizationId) {
      const players = await tx<
        {
          player_id: string;
          archived: boolean;
          aliases: string[];
          team_tag: string | null;
          status: RosterStatus | null;
        }[]
      >`
        select player_id, archived, aliases, team_tag, status
        from import_directory where organization_id = ${organizationId}`;
      return {
        players: players.map((p) => ({
          playerId: p.player_id,
          aliases: p.aliases,
          teamTag: p.team_tag,
          archived: p.archived,
          status: p.status,
        })),
      };
    },
    async create(organizationId, nickname) {
      const [created] = await tx<{ id: string }[]>`
        insert into players (organization_id, nickname)
        values (${organizationId}, ${nickname})
        returning id`;
      if (!created) throw new Error(`Joueur ${nickname} : écriture impossible.`);
      return created.id;
    },
    async rename(organizationId, playerId, nickname) {
      await tx`
        update players set nickname = ${nickname}
        where organization_id = ${organizationId} and id = ${playerId}`;
    },
    async addAlias(organizationId, playerId, alias) {
      await tx`
        insert into player_aliases (organization_id, player_id, alias)
        values (${organizationId}, ${playerId}, ${alias})
        on conflict do nothing`;
    },
    async discordOwner(organizationId, discordUserId) {
      const [player] = await tx<{ id: string }[]>`
        select id from players
        where organization_id = ${organizationId} and discord_user_id = ${discordUserId}`;
      return player?.id;
    },
    async linkDiscord(organizationId, playerId, discordUserId) {
      await tx`
        update players set discord_user_id = ${discordUserId}
        where organization_id = ${organizationId} and id = ${playerId}`;
    },
  };
}

function postgresRegistrations(tx: TransactionSql): RegistrationRepository {
  return {
    async count(organizationId, editionId) {
      const [result] = await tx<{ count: number }[]>`
        select count(*)::int as count from registrations
        where organization_id = ${organizationId} and edition_id = ${editionId}`;
      return result?.count ?? 0;
    },
    async isRegistered(organizationId, editionId, discordUserId) {
      const [registration] = await tx`
        select 1 from registrations
        where organization_id = ${organizationId} and edition_id = ${editionId}
          and discord_user_id = ${discordUserId}`;
      return registration !== undefined;
    },
    async save(organizationId, { editionId, discordUserId, pseudo, role }) {
      await tx`
        insert into registrations (organization_id, edition_id, discord_user_id, pseudo, role)
        values (${organizationId}, ${editionId}, ${discordUserId}, ${pseudo}, ${role})
        on conflict (edition_id, discord_user_id)
        do update set pseudo = excluded.pseudo, role = excluded.role`;
    },
    async remove(organizationId, editionId, discordUserId) {
      await tx`
        delete from registrations
        where organization_id = ${organizationId} and edition_id = ${editionId}
          and discord_user_id = ${discordUserId}`;
    },
    async removeById(organizationId, editionId, registrationId) {
      const removed = await tx`
        delete from registrations
        where organization_id = ${organizationId} and edition_id = ${editionId}
          and id = ${registrationId}
        returning id`;
      return removed.length > 0;
    },
  };
}

function postgresCards(tx: TransactionSql): CardRepository {
  return {
    async ownCard(organizationId, discordUserId) {
      // Le parcours vient de la vue que lit le site : la page et le serveur
      // jugent les options sur les mêmes chiffres (ADR 0055).
      const [card] = await tx<
        {
          player_id: string;
          games: number;
          wins: number;
          kills: number;
          deaths: number;
          assists: number;
          roles: Career['roles'];
          teams: string[];
          event_mvps: number;
          rating: number | null;
          impact: number;
          consistency: number;
          clutch: number;
        }[]
      >`
        select v.player_id, v.games, v.wins, v.kills, v.deaths, v.assists, v.roles, v.teams,
               v.event_mvps, v.rating, v.impact, v.consistency, v.clutch
        from players p
        join player_card_view v on v.organization_id = p.organization_id and v.player_id = p.id
        where p.organization_id = ${organizationId} and p.discord_user_id = ${discordUserId}`;
      if (!card) return undefined;
      const { player_id: playerId, event_mvps: eventMvps, ...row } = card;
      const { rating, impact, consistency, clutch, ...totals } = row;
      const seasonRating = rating === null ? null : { rating, impact, consistency, clutch };
      return { playerId, career: { ...totals, eventMvps, seasonRating } };
    },
    async ownBadges(organizationId, playerId) {
      const rows = await tx<
        {
          kind: BadgeKind;
          type: EditionType;
          date: string;
          closed_at: Date | null;
          has_published_results: boolean;
          has_published_final: boolean;
        }[]
      >`
        select kind, edition_type as type, edition_date::text as date, closed_at,
               has_published_results, has_published_final
        from player_badges_view
        where organization_id = ${organizationId} and player_id = ${playerId}`;
      return rows.map((row) => ({
        kind: row.kind,
        edition: {
          type: row.type,
          date: row.date,
          closedAt: toIso(row.closed_at),
          hasPublishedResults: row.has_published_results,
          hasPublishedFinal: row.has_published_final,
        },
      }));
    },
    async customize(organizationId, playerId, { title, background, badges, riotAccounts }) {
      const changes = {
        ...(title !== undefined && { title }),
        ...(background !== undefined && { background }),
        ...(badges && { selected_badges: [...badges] }),
        ...(riotAccounts && { riot_accounts: tx.json(riotAccounts as never) }),
      };
      await tx`
        insert into card_customizations (organization_id, player_id)
        values (${organizationId}, ${playerId})
        on conflict (player_id) do nothing`;
      await tx`
        update card_customizations set ${tx(changes)}
        where organization_id = ${organizationId} and player_id = ${playerId}`;
    },
  };
}

function postgresPhotos(tx: TransactionSql): PhotoRepository {
  return {
    async find(organizationId, discordUserId) {
      const [photo] = await tx<
        { file: string | null; avatar_hash: string | null; withdrawn: boolean }[]
      >`
        select file, avatar_hash, withdrawn from discord_photos
        where organization_id = ${organizationId} and discord_user_id = ${discordUserId}`;
      return (
        photo && { file: photo.file, avatarHash: photo.avatar_hash, withdrawn: photo.withdrawn }
      );
    },
    async save(organizationId, discordUserId, { file, avatarHash, withdrawn }) {
      await tx`
        insert into discord_photos (organization_id, discord_user_id, file, avatar_hash, withdrawn)
        values (${organizationId}, ${discordUserId}, ${file}, ${avatarHash}, ${withdrawn})
        on conflict (organization_id, discord_user_id)
        do update set file = excluded.file, avatar_hash = excluded.avatar_hash,
                      withdrawn = excluded.withdrawn`;
    },
    async scheduleDeletion(organizationId, files, from) {
      await tx`
        insert into photo_deletions (organization_id, file, delete_from)
        select ${organizationId}::uuid, f.file, ${from}::timestamptz
        from unnest(${[...files]}::text[]) as f (file)
        on conflict (organization_id, file) do update set delete_from = excluded.delete_from`;
    },
    async unscheduleDeletion(organizationId, files) {
      await tx`
        delete from photo_deletions
        where organization_id = ${organizationId} and file = any(${[...files]}::text[])`;
    },
    async releaseUnlinked(organizationId, now) {
      const unlinked = await tx<{ discord_user_id: string; file: string }[]>`
        select ph.discord_user_id, ph.file from discord_photos ph
        where ph.organization_id = ${organizationId} and ph.file is not null
          and not exists (
            select 1 from players p
            where p.organization_id = ph.organization_id
              and p.discord_user_id = ph.discord_user_id
              and p.merged_into is null and not p.archived)`;
      if (unlinked.length === 0) return;
      await this.scheduleDeletion(
        organizationId,
        unlinked.map((photo) => photo.file),
        now,
      );
      await tx`
        update discord_photos set file = null, avatar_hash = null
        where organization_id = ${organizationId}
          and discord_user_id = any(${unlinked.map((photo) => photo.discord_user_id)}::text[])`;
    },
    async dueForDeletion(organizationId, now) {
      const rows = await tx<{ file: string }[]>`
        select file from photo_deletions
        where organization_id = ${organizationId} and delete_from <= ${now}::timestamptz
        order by delete_from, file`;
      return rows.map((row) => row.file);
    },
  };
}

function postgresCommandLog(tx: TransactionSql): CommandLog {
  return {
    async append(entry) {
      await tx`
        insert into command_log (organization_id, command, actor_user_id, input, outcome, created_at)
        values (${entry.organizationId}, ${entry.command}, ${entry.actorUserId},
                ${tx.json(entry.input as never)}, ${tx.json(entry.outcome as never)}, ${entry.createdAt})`;
    },
  };
}

function toIso(date: Date | null): string | null {
  return date === null ? null : date.toISOString();
}
