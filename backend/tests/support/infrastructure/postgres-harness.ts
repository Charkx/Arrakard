import type {
  CommandLogEntry,
  EditionDetails,
  Registration,
  RosterStatus,
  SeasonStatus,
} from '#application/index.ts';
import type {
  BadgeKind,
  Division,
  RatingRulesName,
  RiotAccount,
  Role,
  SeasonReward,
  SeriesFact,
  Tier,
} from '#domain/index.ts';
import { tierOf, V1_RATING_RULES } from '#domain/index.ts';
import { postgresUnitOfWork } from '#infrastructure/commands.ts';
import { readFacts, readProjectionRows } from '#infrastructure/read.ts';
import type { Sql } from 'postgres';
import {
  DRAFT_MATCH_NUMBER,
  NOW,
  PUBLISHED_MATCH_NUMBER,
  type CommandHarness,
} from '../application/command-harness.ts';
import { FIXTURE_ROWS, SIROCCO_ID, ZEPHYR_ID } from '../application/fixture.ts';
import {
  createOrganization,
  createUser,
  removeOrganization,
  removeUsers,
} from './organizations.ts';

/** Les organisations et utilisateurs d'essai d'un fichier de tests, à leurs noms à lui. */
export interface PostgresHarnessNames {
  readonly slug: string;
  readonly otherSlug: string;
  readonly usersDomain: string;
}

/** Supprime les organisations et les utilisateurs d'essai. */
export async function resetPostgresHarness(sql: Sql, names: PostgresHarnessNames): Promise<void> {
  await removeOrganization(sql, names.slug);
  await removeOrganization(sql, names.otherSlug);
  await removeUsers(sql, names.usersDomain);
}

/**
 * Le harnais des suites de contrat des commandes, sur la base locale. Les
 * identifiants du jeu d'essai sont fixes : une seule organisation d'essai à
 * la fois, recréée par `seed`.
 */
export function postgresCommandHarness(sql: Sql, names: PostgresHarnessNames): CommandHarness {
  return {
    services: { unitOfWork: postgresUnitOfWork(sql), clock: { now: () => NOW } },
    async seed() {
      await resetPostgresHarness(sql, names);
      const organizationId = await createOrganization(
        sql,
        names.slug,
        V1_RATING_RULES,
        FIXTURE_ROWS,
      );
      const otherOrganizationId = await createOrganization(sql, names.otherSlug, V1_RATING_RULES, {
        seasons: [],
        editions: [],
        matches: [],
        performances: [],
        players: [],
        publications: [],
        patch_notes: [],
        teams: [],
        scheduled_matches: [],
        edition_participants: [],
      });
      const adminId = await createUser(sql, `admin@${names.usersDomain}`);
      const memberId = await createUser(sql, `membre@${names.usersDomain}`);
      const otherAdminId = await createUser(sql, `autre@${names.usersDomain}`);
      await sql`
        insert into organization_members (organization_id, user_id, role) values
          (${organizationId}, ${adminId}, 'admin'),
          (${organizationId}, ${memberId}, 'member'),
          (${otherOrganizationId}, ${otherAdminId}, 'admin')`;
      return { organizationId, adminId, memberId, otherOrganizationId, otherAdminId };
    },
    async connectDiscord(userId, { id, name }) {
      // Comme Supabase Auth range un compte Discord.
      const data = {
        sub: id,
        provider_id: id,
        name: 'nom.d.utilisateur',
        custom_claims: { global_name: name },
      };
      await sql`
        insert into auth.identities (provider_id, user_id, identity_data, provider)
        values (${id}, ${userId}, ${sql.json(data)}, 'discord')`;
    },
    async setDiscordServer(organizationId, { guildId, adminRoleId }) {
      await sql`
        update organizations set discord_guild_id = ${guildId}, discord_admin_role_id = ${adminRoleId}
        where id = ${organizationId}`;
    },
    async setDiscordAvatar(userId, url) {
      await sql`
        update auth.identities set identity_data = identity_data || ${sql.json({ avatar_url: url })}
        where user_id = ${userId} and provider = 'discord'`;
    },
    async shownPhotos(organizationId) {
      const rows = await sql<{ player_id: string; file: string }[]>`
        select player_id, file from player_photos(${organizationId})`;
      return new Map(rows.map((r) => [r.player_id, r.file]));
    },
    async registrations(organizationId, editionId) {
      const rows = await sql<
        { discord_user_id: string; pseudo: string; role: Registration['role'] }[]
      >`
        select discord_user_id, pseudo, role from registrations
        where organization_id = ${organizationId} and edition_id = ${editionId}
        order by pseudo`;
      return rows.map((r) => ({
        discordUserId: r.discord_user_id,
        pseudo: r.pseudo,
        role: r.role,
      }));
    },
    async registrationIds(organizationId, editionId) {
      const rows = await sql<{ id: string }[]>`
        select id from registrations
        where organization_id = ${organizationId} and edition_id = ${editionId}
        order by pseudo`;
      return rows.map((r) => r.id);
    },
    async edition(organizationId, editionId) {
      const [edition] = await sql<{ version: number; closed_at: Date | null }[]>`
        select version, closed_at from editions
        where organization_id = ${organizationId} and id = ${editionId}`;
      return (
        edition && { version: edition.version, closedAt: edition.closed_at?.toISOString() ?? null }
      );
    },
    async editionRecord(organizationId, editionId) {
      const [e] = await sql<
        {
          name: string;
          subtitle: string | null;
          type: EditionDetails['type'];
          date: string;
          start_time: string | null;
          season_id: string | null;
          prestige: EditionDetails['prestige'];
          location: string | null;
          url: string | null;
          description: string | null;
          banner_pattern: EditionDetails['bannerPattern'];
          streamed: boolean;
          capacity: number | null;
          arrakis_won: boolean | null;
          participant_ids: string[];
          archived: boolean;
        }[]
      >`
        select name, subtitle, type, date::text, to_char(start_time, 'HH24:MI') as start_time, season_id, prestige, location, url, description,
               banner_pattern, streamed, capacity, arrakis_won, archived_at is not null as archived,
               array(select player_id from edition_participants p
                     where p.edition_id = e.id order by player_id) as participant_ids
        from editions e where organization_id = ${organizationId} and id = ${editionId}`;
      return (
        e && {
          name: e.name,
          subtitle: e.subtitle,
          type: e.type,
          date: e.date,
          startTime: e.start_time,
          seasonId: e.season_id,
          prestige: e.prestige,
          location: e.location,
          url: e.url,
          description: e.description,
          bannerPattern: e.banner_pattern,
          streamed: e.streamed,
          capacity: e.capacity,
          arrakisWon: e.arrakis_won,
          participantIds: e.participant_ids,
          archived: e.archived,
        }
      );
    },
    async commandLog(organizationId) {
      const rows = await sql<
        {
          organization_id: string;
          command: string;
          actor_user_id: string;
          input: unknown;
          outcome: unknown;
          created_at: Date;
        }[]
      >`
        select organization_id, command, actor_user_id, input, outcome, created_at
        from command_log where organization_id = ${organizationId} order by created_at, id`;
      return rows.map((row): CommandLogEntry => ({
        organizationId: row.organization_id,
        command: row.command,
        actorUserId: row.actor_user_id,
        input: row.input,
        outcome: row.outcome,
        createdAt: row.created_at.toISOString(),
      }));
    },
    async hasProjections(organizationId) {
      const [found] = await sql`
        select 1 from player_season_ratings where organization_id = ${organizationId} limit 1`;
      return found !== undefined;
    },
    async addDraftMatch(organizationId, editionId) {
      const [match] = await sql<{ id: string }[]>`
        insert into matches (organization_id, edition_id, match_number, winner_team, duration_seconds, draft)
        values (${organizationId}, ${editionId}, ${DRAFT_MATCH_NUMBER}, 'ARK', 1500, true)
        returning id`;
      if (!match) throw new Error('Brouillon : écriture impossible.');
      const performances = FIXTURE_ROWS.performances
        .filter((p) => p.player_id === ZEPHYR_ID || p.player_id === SIROCCO_ID)
        .map((p) => ({ ...p, match_id: match.id, organization_id: organizationId }));
      await sql`insert into performances ${sql(performances)}`;
      return match.id;
    },
    publishedMatchIds: async (organizationId) =>
      (await readFacts(sql, organizationId)).matches.map((m) => m.id),
    eventMvp: async (organizationId, editionId) =>
      (await readFacts(sql, organizationId)).editions.find((e) => e.id === editionId)
        ?.eventMvpPlayerId ?? null,
    async season(organizationId, seasonId) {
      const [season] = await sql<
        { status: SeasonStatus; end_date: string | null; planned_end_date: string | null }[]
      >`
        select status, end_date::text, planned_end_date::text from seasons
        where organization_id = ${organizationId} and id = ${seasonId}`;
      return (
        season && {
          status: season.status,
          endDate: season.end_date,
          plannedEndDate: season.planned_end_date,
        }
      );
    },
    async addPublishedMatch(organizationId, editionId, playerId) {
      const [match] = await sql<{ id: string }[]>`
        insert into matches (organization_id, edition_id, match_number, winner_team, duration_seconds)
        select ${organizationId}, ${editionId},
               -- Le numéro d'essai, ou le suivant : une édition n'a pas deux fois le même.
               case when bool_or(match_number = ${PUBLISHED_MATCH_NUMBER}) then max(match_number) + 1
                    else ${PUBLISHED_MATCH_NUMBER} end,
               'ARK', 1600
        from matches where edition_id = ${editionId}
        returning id`;
      if (!match) throw new Error('Match : écriture impossible.');
      await sql`
        insert into performances (organization_id, match_id, line, side, player_id, team, role,
                                  champion, result, kills, deaths, assists, gold)
        values (${organizationId}, ${match.id}, 2, 'A', ${playerId}, 'ARK', 'MID',
                'Ahri', 'win', 5, 2, 6, 11000)`;
      return match.id;
    },
    async profile(organizationId, playerId) {
      const [player] = await sql<
        {
          nickname: string;
          merged_into: string | null;
          discord_user_id: string | null;
          aliases: string[];
        }[]
      >`
        select nickname, merged_into, discord_user_id,
               array(select alias from player_aliases a
                     where a.player_id = p.id order by alias) as aliases
        from players p where organization_id = ${organizationId} and id = ${playerId}`;
      return (
        player && {
          nickname: player.nickname,
          mergedInto: player.merged_into,
          discordUserId: player.discord_user_id,
          aliases: player.aliases,
        }
      );
    },
    async performanceMatchIds(organizationId, playerId) {
      const rows = await sql<{ match_id: string }[]>`
        select match_id from performances
        where organization_id = ${organizationId} and player_id = ${playerId}
        order by match_id`;
      return rows.map((r) => r.match_id);
    },
    async addPlayers(organizationId, count) {
      const rows = await sql<{ id: string }[]>`
        insert into players ${sql(
          Array.from({ length: count }, (_, i) => ({
            organization_id: organizationId,
            nickname: `Joueur ${String(i + 1)}`,
          })),
        )}
        returning id`;
      return rows.map((r) => r.id);
    },
    async recordedMatch(organizationId, matchId) {
      const [match] = await sql<
        {
          edition_id: string;
          match_number: number;
          winner_team: string;
          duration_seconds: number;
          draft: boolean;
          is_final: boolean;
          series: SeriesFact | null;
          mvp_player_id: string | null;
        }[]
      >`
        select m.edition_id, m.match_number, m.winner_team, m.duration_seconds, m.draft, m.is_final,
               m.mvp_player_id,
               case when se.id is not null then json_build_object(
                 'id', se.id, 'round', se.round, 'matchday', se.matchday, 'bestOf', se.best_of)
               end as series
        from matches m left join series se on se.id = m.series_id
        where m.organization_id = ${organizationId} and m.id = ${matchId}`;
      if (!match) return undefined;
      const performances = await sql<
        {
          line: number;
          side: 'A' | 'B';
          player_id: string;
          team: string;
          role: Role;
          champion: string;
          result: 'win' | 'loss';
          kills: number;
          deaths: number;
          assists: number;
          gold: number;
        }[]
      >`
        select line, side, player_id, team, role, champion, result, kills, deaths, assists, gold
        from performances where match_id = ${matchId} order by line, side`;
      return {
        editionId: match.edition_id,
        matchNumber: match.match_number,
        winnerTeam: match.winner_team,
        durationSeconds: match.duration_seconds,
        draft: match.draft,
        isFinal: match.is_final,
        series: match.series,
        mvpPlayerId: match.mvp_player_id,
        performances: performances.map(({ player_id: playerId, ...p }) => ({ ...p, playerId })),
      };
    },
    async setMatchMvp(organizationId, matchId, playerId) {
      await sql`
        update matches set mvp_player_id = ${playerId}
        where organization_id = ${organizationId} and id = ${matchId}`;
    },
    async markMerged(organizationId, absorbedId, keptId) {
      await sql`
        update players set merged_into = ${keptId}
        where organization_id = ${organizationId} and id = ${absorbedId}`;
    },
    async setSeasonRating(organizationId, seasonId, playerId, rating) {
      await sql`
        delete from player_season_ratings
        where organization_id = ${organizationId} and season_id = ${seasonId}
          and player_id = ${playerId}`;
      if (rating === null) return;
      await sql`
        insert into player_season_ratings (
          organization_id, season_id, player_id, dominant_role, rating, impact, consistency, clutch,
          tier, games, wins, losses, winrate, kda, kills, deaths, assists, avg_gold, avg_gpm,
          recent_form, breakdown)
        values (${organizationId}, ${seasonId}, ${playerId}, 'TOP', ${rating.rating},
                ${rating.impact}, ${rating.consistency}, ${rating.clutch}, ${tierOf(rating.rating)},
                1, 1, 0, 100, 10, 3, 1, 7, 12000, 400, 'stable', '{}')`;
    },
    async customization(organizationId, playerId) {
      const [stored] = await sql<
        {
          title: string | null;
          background: string | null;
          selected_badges: string[];
          riot_accounts: RiotAccount[];
        }[]
      >`
        select title, background, selected_badges, riot_accounts from card_customizations
        where organization_id = ${organizationId} and player_id = ${playerId}`;
      return (
        stored && {
          title: stored.title,
          background: stored.background,
          selectedBadges: stored.selected_badges,
          riotAccounts: stored.riot_accounts,
        }
      );
    },
    async setCustomization(organizationId, playerId, c) {
      await sql`
        insert into card_customizations
          (organization_id, player_id, title, background, selected_badges, riot_accounts)
        values (${organizationId}, ${playerId}, ${c.title}, ${c.background},
                ${[...c.selectedBadges]}, ${sql.json(c.riotAccounts as never)})`;
    },
    scheduledMatches: async (organizationId) =>
      (await readFacts(sql, organizationId)).scheduledMatches,
    async scheduledMatchResults(organizationId) {
      const { scheduled_match_results: rows } = await readProjectionRows(sql, organizationId);
      return rows.map((r) => ({
        matchId: String(r.match_id),
        scheduledMatchId: String(r.scheduled_match_id),
      }));
    },
    async team(organizationId, teamId) {
      const [team] = await sql<
        {
          tag: string;
          name: string;
          divisions: Division[];
          color: string | null;
          logo_file: string | null;
          archived_at: Date | null;
          former_tags: string[];
          former_names: string[];
        }[]
      >`
        select tag, name, divisions, color, logo_file, archived_at, former_tags, former_names from teams
        where organization_id = ${organizationId} and id = ${teamId}`;
      return (
        team && {
          tag: team.tag,
          name: team.name,
          divisions: team.divisions,
          color: team.color,
          logoFile: team.logo_file,
          archivedAt: team.archived_at?.toISOString() ?? null,
          formerTags: team.former_tags,
          formerNames: team.former_names,
        }
      );
    },
    async stints(organizationId, playerId) {
      const rows = await sql<
        { team_id: string; status: RosterStatus; joined_on: string; left_on: string | null }[]
      >`
        select team_id, status, joined_on::text, left_on::text from team_memberships
        where organization_id = ${organizationId} and player_id = ${playerId}
        order by joined_on, left_on nulls last, id`;
      return rows.map((r) => ({
        teamId: r.team_id,
        status: r.status,
        joinedOn: r.joined_on,
        leftOn: r.left_on,
      }));
    },
    async seasonRatings(organizationId, seasonId) {
      const rows = await sql<{ player_id: string; rating: number }[]>`
        select player_id, rating from player_season_ratings
        where organization_id = ${organizationId} and season_id = ${seasonId}`;
      return new Map(rows.map((r) => [r.player_id, r.rating]));
    },
    async seasonRewards(organizationId, seasonId) {
      const { season_rewards } = await readProjectionRows(sql, organizationId);
      return season_rewards
        .filter((r) => r.season_id === seasonId)
        .map(
          (r) =>
            [
              r.kind as SeasonReward['kind'],
              String(r.player_id),
              ...(r.partner_id == null ? [] : [String(r.partner_id)]),
            ] as const,
        );
    },
    async closeSeasonWithoutRewardRules(organizationId, seasonId) {
      await sql`
        update seasons set status = 'closed'
        where organization_id = ${organizationId} and id = ${seasonId}`;
    },
    async recaps(organizationId) {
      const rows = await readProjectionRows(sql, organizationId);
      return rows.publication_recaps.map((r) => ({
        publicationId: String(r.publication_id),
        editionId: String(r.edition_id),
        winnerTeam: r.winner_team === null ? null : String(r.winner_team),
        eventMvpPlayerId: r.event_mvp_player_id === null ? null : String(r.event_mvp_player_id),
        riserIds: rows.recap_risers
          .filter((riser) => riser.publication_id === r.publication_id)
          .map((riser) => String(riser.player_id)),
        tierChangeCount: Number(r.tier_change_count),
        newcomerIds: rows.recap_newcomers
          .filter((newcomer) => newcomer.publication_id === r.publication_id)
          .map((newcomer) => String(newcomer.player_id)),
      }));
    },
    async badges(organizationId) {
      const { player_badges } = await readProjectionRows(sql, organizationId);
      return player_badges.map((b) => ({
        playerId: String(b.player_id),
        kind: b.kind as BadgeKind,
        editionId: String(b.edition_id),
        count: Number(b.count),
      }));
    },
    async patchNotes(organizationId) {
      const rows = await sql<
        {
          id: string;
          season_id: string | null;
          rules: RatingRulesName;
          title: string;
          reason: string;
          change_before: string;
          change_after: string;
          published_by: string;
          published_at: Date;
        }[]
      >`
        select id, season_id, rules, title, reason, change_before, change_after, published_by,
               published_at
        from patch_notes where organization_id = ${organizationId} order by published_at, id`;
      return rows.map((row) => ({
        id: row.id,
        seasonId: row.season_id,
        rules: row.rules,
        title: row.title,
        reason: row.reason,
        changeBefore: row.change_before,
        changeAfter: row.change_after,
        publishedBy: row.published_by,
        publishedAt: row.published_at.toISOString(),
      }));
    },
    async patchNoteShifts(organizationId) {
      const { patch_note_shifts: rows } = await readProjectionRows(sql, organizationId);
      return rows.map((r) => ({
        patchNoteId: String(r.patch_note_id),
        playerId: String(r.player_id),
        dominantRole: r.dominant_role as Role,
        ratingBefore: r.rating_before as number | null,
        ratingAfter: r.rating_after as number | null,
        tierBefore: r.tier_before as Tier | null,
        tierAfter: r.tier_after as Tier | null,
      }));
    },
    async publications(organizationId) {
      const rows = await sql<
        {
          edition_id: string;
          match_ids: string[];
          published_at: Date;
          published_by: string;
          designates_event_mvp: boolean;
        }[]
      >`
        select edition_id, match_ids, published_at, published_by, designates_event_mvp
        from publications
        where organization_id = ${organizationId} order by published_at, id`;
      return rows.map((row) => ({
        editionId: row.edition_id,
        matchIds: row.match_ids,
        publishedAt: row.published_at.toISOString(),
        publishedBy: row.published_by,
        designatesEventMvp: row.designates_event_mvp,
      }));
    },
  };
}
