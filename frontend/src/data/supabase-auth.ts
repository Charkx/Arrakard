import { AuthClient, type Session } from '@supabase/auth-js';
import { PostgrestClient } from '@supabase/postgrest-js';
import type {
  BannerPattern,
  BestOf,
  DesiredRole,
  Division,
  EditionType,
  Prestige,
  PublicationPreview,
  RatingRulesName,
  RatingShift,
  RiotAccount,
  Round,
  Tier,
} from '@arrakis/backend/domain';
import type { AdminEdition, SeasonStatus } from '../features/admin/admin.ts';
import type { EditionMatch, MatchChange } from '../features/admin/edition-matches.ts';
import type { AdminRegistration } from '../features/admin/registrations.ts';
import type { PublicationResult } from '../features/admin/preview.ts';
import type { RosterStatus } from '../features/admin/teams.ts';
import { CommandFailed, type AdminSource } from './admin-source.ts';
import {
  SignInFailed,
  type AuthSource,
  type MemberRole,
  type MyCard,
  type PhotoStatus,
  type SignedInUser,
} from './auth-source.ts';
import { hasDiscordCode } from './discord-return.ts';
import { hasSavedSession, SESSION_KEY } from './saved-session.ts';
import { supabaseConfig } from './supabase-config.ts';
import {
  organizationId,
  UNKNOWN_COLUMN,
  UNKNOWN_FUNCTION,
  UNKNOWN_VIEW,
  UUID,
} from './supabase/common/api.ts';
import { seriesField, toStartTime } from './supabase/common/editions.ts';
import { toLook, type LookRow } from './supabase/common/players.ts';
import { loadShiftPlayers, toPlayerShifts } from './supabase/common/rating-shifts.ts';
import { toScheduledMatch, type ScheduledMatchRow } from './supabase/common/scheduled-matches.ts';

/**
 * Ce que Discord permet au site de lire : le compte (`identify`), et ses rôles
 * sur le serveur, sans bot (`guilds.members.read`, ADR 0030).
 */
const DISCORD_SCOPES = 'identify guilds.members.read';

/** La connexion, et ce qu'un admin lit avec sa session (ADR 0031). */
export interface SupabaseSession {
  readonly auth: AuthSource;
  readonly admin: AdminSource;
}

/**
 * La connexion par Supabase Auth et Discord. Ce module n'est chargé qu'au
 * premier usage (`lazyAuthSource`), avec `@supabase/auth-js`.
 */
export function supabaseSession(
  { api, key, organizationSlug } = supabaseConfig(),
): SupabaseSession {
  // À lire avant que la bibliothèque ne nettoie l'adresse : revient-on de Discord ?
  const params = new URLSearchParams(window.location.search);
  // Un refus arrive après « ? », ou après « # » si Supabase n'a pas retrouvé la demande.
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const refusal =
    params.get('error_description') ??
    params.get('error') ??
    hash.get('error_description') ??
    hash.get('error');
  let returningFromDiscord = refusal !== null || hasDiscordCode(window.location.search);
  /** La fin de la connexion, partagée par les appels qui l'attendent. */
  let finishing: Promise<SignedInUser | null> | undefined;

  const client = new AuthClient({
    url: `${api}/auth/v1`,
    headers: { apikey: key },
    storageKey: SESSION_KEY,
    flowType: 'pkce',
    detectSessionInUrl: true,
    persistSession: true,
    autoRefreshToken: true,
  });
  const rest = (token: string) =>
    new PostgrestClient(`${api}/rest/v1`, {
      headers: { apikey: key, Authorization: `Bearer ${token}` },
    });

  /** Le serveur revérifie le rôle Discord et met l'adhésion à jour (ADR 0030). */
  async function syncRole(session: Session, providerToken: string): Promise<MemberRole | null> {
    const response = await fetch(`${api}/functions/v1/sync-discord-role`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        organizationId: await organizationId(rest(key), organizationSlug),
        providerToken,
      }),
    });
    if (!response.ok) throw new Error(`Synchronisation du rôle : ${String(response.status)}.`);
    return ((await response.json()) as { role: MemberRole | null }).role;
  }

  /**
   * Le rôle enregistré, lu avec les droits de l'utilisateur. Pour un admin,
   * la base dit aussi si son rôle compte encore (`is_org_admin`, ADR 0030).
   */
  async function savedRole(session: Session): Promise<Pick<SignedInUser, 'role' | 'adminExpired'>> {
    const db = rest(session.access_token);
    const organization = await organizationId(db, organizationSlug);
    const { data, error } = await db
      .from('organization_members')
      .select('role')
      .eq('organization_id', organization)
      .eq('user_id', session.user.id)
      .maybeSingle<{ role: MemberRole }>();
    if (error) throw error;
    const role = data?.role ?? null;
    if (role !== 'admin') return { role, adminExpired: false };
    const admin = await db.rpc('is_org_admin', { org: organization });
    if (admin.error) throw admin.error;
    return { role, adminExpired: admin.data !== true };
  }

  async function load(sync: boolean): Promise<SignedInUser | null> {
    const { data, error } = await client.getSession();
    if (error) throw error;
    const { session } = data;
    if (!session) {
      // La bibliothèque tait un code refusé ou périmé : sans session, c'est un échec.
      if (sync) throw new Error('Retour de Discord : aucune session ouverte.');
      return null;
    }
    const providerToken = session.provider_token;
    const role =
      sync && typeof providerToken === 'string'
        ? { role: await syncRole(session, providerToken), adminExpired: false }
        : await savedRole(session);
    return { accountId: session.user.id, name: displayName(session), ...role };
  }

  /** Termine la connexion au retour de Discord. Le retour ne sert qu'une fois, réussi ou non. */
  async function finishSignIn(): Promise<SignedInUser | null> {
    try {
      // La bibliothèque lit l'adresse et échange le code ; elle rend l'erreur sans la lever.
      const { error } = await client.initialize();
      if (refusal !== null) throw new Error(refusal);
      if (error) throw error;
      return await load(true);
    } catch (error) {
      throw new SignInFailed(error instanceof Error ? error.message : String(error), {
        cause: error,
      });
    } finally {
      returningFromDiscord = false;
      finishing = undefined;
    }
  }

  const auth: AuthSource = {
    hasSavedSession,
    currentUser() {
      // En développement, React lance deux fois l'affichage : les deux attendent
      // la même fin de connexion, donc apprennent le même échec.
      if (returningFromDiscord) return (finishing ??= finishSignIn());
      return load(false);
    },
    async myCard() {
      // Le lien entre un compte et une carte est privé : une fonction le lit (ADR 0053).
      const db = rest(await accessToken());
      const rows = await db.rpc('my_card', { org: await organizationId(db, organizationSlug) });
      if (rows.error) throw rows.error;
      const [row] = rows.data as readonly MyCardRow[];
      return row ? toMyCard(row) : null;
    },
    async myRegistration(editionId) {
      // La fonction reconnaît l'appelant : elle ne reçoit que l'édition (ADR 0054).
      const rows = await rest(await accessToken()).rpc('my_registration', { edition: editionId });
      if (rows.error) throw rows.error;
      const [row] = rows.data as readonly { role: DesiredRole }[];
      return row?.role ?? null;
    },
    register: async (editionId, role) => {
      await command('register', { editionId, role });
    },
    unregister: async (editionId) => {
      await command('unregister', { editionId });
    },
    async myCustomization() {
      // La fonction reconnaît l'appelant : personne ne lit les comptes d'un autre (ADR 0055).
      const db = rest(await accessToken());
      const rows = await db.rpc('my_customization', {
        org: await organizationId(db, organizationSlug),
      });
      if (rows.error) throw rows.error;
      const [row] = rows.data as readonly MyCustomizationRow[];
      if (!row) throw new Error('Aucune carte n’est liée à ce compte.');
      return { look: toLook(row), riotAccounts: row.riot_accounts };
    },
    customizeCard: async (change) => {
      await command('customize-card', change);
    },
    changePhoto: async (shown) =>
      ((await command('change-photo', { shown })) as { photo: PhotoStatus }).photo,
    async signIn() {
      const { error } = await client.signInWithOAuth({
        provider: 'discord',
        options: { redirectTo: `${window.location.origin}/login`, scopes: DISCORD_SCOPES },
      });
      if (error) throw error;
    },
    async signOut() {
      returningFromDiscord = false;
      const { error } = await client.signOut();
      if (error) throw error;
    },
  };

  /** La session de l'utilisateur connecté ; sans elle, rien ne se lit ni ne s'envoie. */
  async function accessToken(): Promise<string> {
    const { data, error } = await client.getSession();
    if (error) throw error;
    // La même raison que le serveur : l'écran propose alors de se reconnecter.
    if (!data.session) throw new CommandFailed('Personne n’est connecté.', 'unauthenticated');
    return data.session.access_token;
  }

  /** Envoie une commande à son Edge Function (ADR 0026), et rend son résultat. */
  async function command(name: string, input: object): Promise<unknown> {
    const token = await accessToken();
    const response = await fetch(`${api}/functions/v1/${name}`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        organizationId: await organizationId(rest(token), organizationSlug),
        ...input,
      }),
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      throw new CommandFailed(body.message ?? String(response.status), body.error);
    }
    return response.json();
  }

  const admin: AdminSource = {
    async editions() {
      const db = rest(await accessToken());
      const rows = await db.rpc('admin_editions', {
        org: await organizationId(db, organizationSlug),
      });
      if (rows.error) throw rows.error;
      return (rows.data as readonly AdminEditionRow[]).map(toAdminEdition);
    },
    async draftMatches(editionId) {
      // Les brouillons ne se lisent pas par les tables (ADR 0028) : une fonction réservée.
      const db = rest(await accessToken());
      const rows = await db.rpc('admin_draft_matches', {
        org: await organizationId(db, organizationSlug),
        edition: editionId,
      });
      if (rows.error) throw rows.error;
      return (rows.data as readonly DraftMatchRow[]).map((r) => ({
        matchNumber: r.match_number,
        matchday: r.matchday,
        isFinal: r.is_final,
        teamA: r.team_a,
        teamB: r.team_b,
        winnerTeam: r.winner_team,
      }));
    },
    async editionMatches(editionId) {
      if (!UUID.test(editionId)) return [];
      const db = rest(await accessToken());
      const rows = await db.rpc('admin_edition_matches', {
        org: await organizationId(db, organizationSlug),
        edition: editionId,
      });
      if (rows.error) throw rows.error;
      return (rows.data as readonly EditionMatchRow[]).map((r) => ({
        matchId: r.match_id,
        matchNumber: r.match_number,
        draft: r.draft,
        isFinal: r.is_final,
        durationSeconds: r.duration_seconds,
        winnerTeam: r.winner_team,
        matchday: r.matchday ?? null,
        ...seriesField(r),
        performances: r.performances.map(({ player_id: playerId, ...p }) => ({ ...p, playerId })),
      }));
    },
    async registrations(editionId) {
      // L'identifiant d'une inscription n'est pas public (ADR 0054) : une fonction réservée.
      const db = rest(await accessToken());
      const rows = await db.rpc('admin_registrations', {
        org: await organizationId(db, organizationSlug),
        edition: editionId,
      });
      // Le site déployé ne doit pas devancer la base (ticket #38).
      if (rows.error?.code === UNKNOWN_FUNCTION) return null;
      if (rows.error) throw rows.error;
      return (rows.data as readonly AdminRegistrationRow[]).map((r) => ({
        registrationId: r.registration_id,
        playerId: r.player_id,
        nickname: r.nickname,
        role: r.role,
        rating: r.rating,
        tier: r.tier,
      }));
    },
    removeRegistration: async (editionId, registrationId) => {
      await command('remove-registration', { editionId, registrationId });
    },
    async lastEditionChange(editionId) {
      // Le journal ne se lit que par les admins de l'organisation (ADR 0009).
      const db = rest(await accessToken());
      const rows = await db.rpc('admin_last_edition_change', {
        org: await organizationId(db, organizationSlug),
        edition: editionId,
      });
      if (rows.error) throw rows.error;
      const [row] = rows.data as readonly EditionChangeRow[];
      return row ? { byMe: row.by_me, adminName: row.admin_name, changedAt: row.changed_at } : null;
    },
    async latestRules() {
      const db = rest(await accessToken());
      const { data, error } = await db
        .from('organizations')
        .select('id, rating_rules')
        .eq('slug', organizationSlug)
        .single<{ id: string; rating_rules: RatingRulesName }>();
      if (error) throw error;
      const latest = await db
        .from('patch_notes_view')
        .select('rules, formula_number')
        .eq('organization_id', data.id)
        .order('formula_number', { ascending: false })
        .limit(1)
        .overrideTypes<{ rules: RatingRulesName; formula_number: number }[], { merge: false }>();
      // Le site déployé ne doit pas devancer la base (ticket #38).
      if (latest.error && latest.error.code !== UNKNOWN_VIEW) throw latest.error;
      const [last] = latest.data ?? [];
      return last
        ? { rules: last.rules, formulaNumber: last.formula_number }
        : { rules: data.rating_rules, formulaNumber: 0 };
    },
    async activeSeason() {
      const db = rest(await accessToken());
      const { data, error } = await db
        .from('seasons')
        .select('id, name')
        .eq('organization_id', await organizationId(db, organizationSlug))
        .eq('status', 'open')
        .maybeSingle<{ id: string; name: string }>();
      if (error) throw error;
      return data;
    },
    openSeason: async (name, year) => {
      await command('open-season', { name, year });
    },
    closeSeason: async (seasonId) => {
      await command('close-season', { seasonId });
    },
    async rosters() {
      // Les équipes et les passages sont publics (ADR 0031) : l'API ordinaire.
      const db = rest(await accessToken());
      const organization = await organizationId(db, organizationSlug);
      const [teams, players, stints, colors] = await Promise.all([
        db
          .from('teams')
          .select('id, tag, name, divisions, archived_at')
          .eq('organization_id', organization)
          .order('tag')
          .overrideTypes<
            {
              id: string;
              tag: string;
              name: string;
              divisions: Division[];
              archived_at: string | null;
            }[],
            { merge: false }
          >(),
        db
          .from('players')
          .select('id, nickname')
          .eq('organization_id', organization)
          .is('merged_into', null)
          .order('nickname')
          .overrideTypes<{ id: string; nickname: string }[], { merge: false }>(),
        db
          .from('team_memberships')
          .select('player_id, team_id, status')
          .eq('organization_id', organization)
          .is('left_on', null)
          .overrideTypes<
            { player_id: string; team_id: string; status: RosterStatus }[],
            { merge: false }
          >(),
        // À part : tant que la base en ligne n'a pas la colonne, la page s'affiche (ticket #38).
        db
          .from('teams')
          .select('id, color')
          .eq('organization_id', organization)
          .not('color', 'is', null)
          .overrideTypes<{ id: string; color: string }[], { merge: false }>(),
      ]);
      if (teams.error) throw teams.error;
      if (players.error) throw players.error;
      if (stints.error) throw stints.error;
      const places = new Map(
        stints.data.map((s) => [s.player_id, { teamId: s.team_id, status: s.status }]),
      );
      if (colors.error && colors.error.code !== UNKNOWN_COLUMN) throw colors.error;
      const colorOfTeam = new Map(colors.data?.map((team) => [team.id, team.color]));
      const teamsWhere = (archived: boolean) =>
        teams.data
          .filter((team) => (team.archived_at !== null) === archived)
          .map(({ archived_at: _archivedAt, ...team }) => ({
            ...team,
            color: colorOfTeam.get(team.id) ?? null,
          }));
      return {
        teams: teamsWhere(false),
        archivedTeams: teamsWhere(true),
        players: players.data.map((p) => ({ ...p, place: places.get(p.id) ?? null })),
      };
    },
    createTeam: async (tag, name, divisions) => {
      await command('create-team', { tag, name, divisions });
    },
    transferPlayer: async (playerId, to) => {
      await command('transfer-player', { playerId, to });
    },
    changeTeamColor: async (teamId, color) => {
      await command('change-team-color', { teamId, color });
    },
    changeTeamLogo: async (teamId, image) => {
      await command('change-team-logo', { teamId, image });
    },
    changeTeamDivisions: async (teamId, divisions) => {
      await command('change-team-divisions', { teamId, divisions });
    },
    renameTeam: async (teamId, tag, name) => {
      await command('rename-team', { teamId, tag, name });
    },
    archiveTeam: async (teamId) => {
      await command('archive-team', { teamId });
    },
    restoreTeam: async (teamId) => {
      await command('restore-team', { teamId });
    },
    async profiles() {
      // Le compte Discord n'est pas public : une fonction réservée aux admins (ADR 0034).
      const db = rest(await accessToken());
      const rows = await db.rpc('admin_profiles', {
        org: await organizationId(db, organizationSlug),
      });
      if (rows.error) throw rows.error;
      return (
        rows.data as readonly {
          player_id: string;
          nickname: string;
          discord_user_id: string | null;
        }[]
      ).map((p) => ({ id: p.player_id, nickname: p.nickname, discordUserId: p.discord_user_id }));
    },
    mergePlayers: async (absorbedId, keptId) => {
      await command('merge-players', { absorbedId, keptId });
    },
    linkDiscordAccount: async (playerId, discordUserId) => {
      await command('link-discord-account', { playerId, discordUserId });
    },
    renamePlayer: async (playerId, nickname, homonymAccepted) => {
      await command('rename-player', { playerId, nickname, homonymAccepted });
    },
    async editionForm(asked) {
      // Une adresse mal formée est une édition introuvable, pas une panne.
      const editionId = asked !== null && UUID.test(asked) ? asked : null;
      // Les éditions, les saisons et les joueurs sont publics (ADR 0031).
      const db = rest(await accessToken());
      const organization = await organizationId(db, organizationSlug);
      const editions = db.from('editions').select('*').eq('organization_id', organization);
      const [seasons, players, found, participants, series] = await Promise.all([
        db
          .from('seasons')
          .select('id, name, status')
          .eq('organization_id', organization)
          .order('start_date', { ascending: false })
          .overrideTypes<{ id: string; name: string; status: SeasonStatus }[], { merge: false }>(),
        db
          .from('players')
          .select('id, nickname')
          .eq('organization_id', organization)
          .is('merged_into', null)
          .order('nickname')
          .overrideTypes<{ id: string; nickname: string }[], { merge: false }>(),
        // À la création, une édition quelconque : elle dit quelles colonnes la base connaît.
        (editionId === null ? editions.limit(1) : editions.eq('id', editionId)).overrideTypes<
          EditionRow[],
          { merge: false }
        >(),
        editionId === null
          ? Promise.resolve({ data: [], error: null })
          : db
              .from('edition_participants')
              .select('player_id')
              .eq('edition_id', editionId)
              .overrideTypes<{ player_id: string }[], { merge: false }>(),
        // Aucune ligne : seulement pour savoir si la base a la table (ticket #38).
        db.from('series').select('id').limit(0),
      ]);
      for (const result of [seasons, players, found, participants]) {
        if (result.error) throw result.error;
      }
      if (series.error && series.error.code !== UNKNOWN_VIEW) throw series.error;
      const rows = found.data ?? [];
      const e = editionId === null ? undefined : rows[0];
      return {
        // Le site déployé ne doit pas devancer la base (ticket #38).
        knowsStartTime: rows.every((row) => row.start_time !== undefined),
        knowsSeries: !series.error,
        seasons: seasons.data ?? [],
        players: players.data ?? [],
        edition:
          e === undefined
            ? null
            : {
                name: e.name,
                subtitle: e.subtitle,
                type: e.type,
                date: e.date,
                ...(e.start_time !== undefined && { startTime: toStartTime(e.start_time) }),
                seasonId: e.season_id,
                prestige: e.prestige,
                location: e.location,
                url: e.url,
                description: e.description,
                bannerPattern: e.banner_pattern,
                streamed: e.streamed,
                capacity: e.capacity,
                arrakisWon: e.arrakis_won,
                participantIds: (participants.data ?? []).map((p) => p.player_id),
                version: e.version,
                closedAt: e.closed_at,
                eventMvpPlayerId: e.event_mvp_player_id,
              },
      };
    },
    async createEdition(details) {
      return ((await command('create-edition', details)) as { editionId: string }).editionId;
    },
    async updateEdition(editionId, version, details) {
      await command('update-edition', { editionId, version, ...details });
    },
    async closeEdition(editionId, version) {
      await command('close-edition', { editionId, version });
    },
    async recordMatch(editionId, version, match) {
      const outcome = (await command('record-match', { editionId, version, ...match })) as {
        matchNumber: number;
      };
      return outcome.matchNumber;
    },
    async correctMatch(editionId, version, matchId, match) {
      const { eventMvpRemoved } = (await command('correct-match', {
        editionId,
        version,
        matchId,
        ...match,
        // Toujours dit : l'oublier retirerait la finale, le serveur le refuse.
        isFinal: match.isFinal === true,
      })) as MatchChange;
      return { eventMvpRemoved };
    },
    async correctSeries(editionId, version, seriesId, details) {
      await command('correct-series', { editionId, version, seriesId, ...details });
    },
    async deleteMatch(editionId, version, matchId) {
      const { eventMvpRemoved } = (await command('delete-match', {
        editionId,
        version,
        matchId,
      })) as MatchChange;
      return { eventMvpRemoved };
    },
    async changeEventMvp(editionId, version, eventMvpPlayerId) {
      await command('change-event-mvp', { editionId, version, eventMvpPlayerId });
    },
    async scheduledMatches(editionId) {
      // Les matchs à venir et les équipes sont publics : l'API ordinaire.
      const db = rest(await accessToken());
      const organization = await organizationId(db, organizationSlug);
      const [matches, teams] = await Promise.all([
        db
          .from('scheduled_matches_view')
          .select('*')
          .eq('organization_id', organization)
          .eq('edition_id', editionId)
          .overrideTypes<ScheduledMatchRow[], { merge: false }>(),
        db
          .from('teams')
          .select('id, name, divisions')
          .eq('organization_id', organization)
          .is('archived_at', null)
          .order('name')
          .overrideTypes<{ id: string; name: string; divisions: Division[] }[], { merge: false }>(),
      ]);
      // Le site déployé ne doit pas devancer la base (ticket #38).
      if (matches.error?.code === UNKNOWN_VIEW) return null;
      if (matches.error) throw matches.error;
      if (teams.error) throw teams.error;
      return {
        matches: matches.data.map((row) => ({ ...toScheduledMatch(row), played: row.played })),
        teams: teams.data,
        // Les colonnes de l'ADR 0064 manquent tant que la base en ligne n'a pas leur migration.
        canRule: matches.data.every((row) => row.cancelled !== undefined),
      };
    },
    async scheduleMatch(editionId, version, match) {
      await command('schedule-match', { editionId, version, ...match });
    },
    async correctScheduledMatch(editionId, version, scheduledMatchId, match) {
      await command('correct-scheduled-match', { editionId, version, scheduledMatchId, ...match });
    },
    async ruleScheduledMatch(editionId, version, scheduledMatchId, ruling) {
      await command('rule-scheduled-match', { editionId, version, scheduledMatchId, ruling });
    },
    async deleteScheduledMatch(editionId, version, scheduledMatchId) {
      await command('delete-scheduled-match', { editionId, version, scheduledMatchId });
    },
    async importDirectory() {
      // Les joueurs, leurs alias et leurs équipes sont publics (ADR 0039).
      const db = rest(await accessToken());
      const organization = await organizationId(db, organizationSlug);
      const [players, teams] = await Promise.all([
        db
          .from('import_directory')
          .select('player_id, nickname, archived, aliases, team_tag, status')
          .eq('organization_id', organization)
          .order('nickname')
          .overrideTypes<
            {
              player_id: string;
              nickname: string;
              archived: boolean;
              aliases: string[];
              team_tag: string | null;
              status: RosterStatus | null;
            }[],
            { merge: false }
          >(),
        db
          .from('teams')
          // Pas de colonnes nommées : tant que la base en ligne n'a pas les anciens noms
          // (ADR 0068), l'import marche, sans les reconnaître.
          .select('*')
          .eq('organization_id', organization)
          .order('id')
          .overrideTypes<
            {
              id: string;
              tag: string;
              name: string;
              archived_at: string | null;
              former_tags?: string[];
              former_names?: string[];
            }[],
            { merge: false }
          >(),
      ]);
      if (players.error) throw players.error;
      if (teams.error) throw teams.error;
      return {
        players: players.data.map((p) => ({
          playerId: p.player_id,
          nickname: p.nickname,
          aliases: p.aliases,
          teamTag: p.team_tag,
          archived: p.archived,
          status: p.status,
        })),
        teams: teams.data.map((t) => ({
          id: t.id,
          tag: t.tag,
          name: t.name,
          archived: t.archived_at !== null,
          formerTags: t.former_tags ?? [],
          formerNames: t.former_names ?? [],
        })),
      };
    },
    async importedIn(rows) {
      // La même empreinte que le serveur : SHA-256 des lignes lues, sérialisées (ADR 0039).
      const digest = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(JSON.stringify(rows)),
      );
      const fingerprint = [...new Uint8Array(digest)]
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join('');
      const db = rest(await accessToken());
      const { data, error } = await db
        .from('editions')
        .select('name')
        .eq('organization_id', await organizationId(db, organizationSlug))
        .eq('source_file_hash', fingerprint)
        .maybeSingle<{ name: string }>();
      if (error) throw error;
      return data?.name ?? null;
    },
    async importEdition(editionId, version, rows, decisions) {
      const outcome = (await command('import-edition', {
        editionId,
        version,
        rows,
        decisions,
      })) as {
        matchIds: readonly string[];
        createdPlayerIds: readonly string[];
        createdTeamIds: readonly string[];
        transferredPlayerIds: readonly string[];
      };
      return {
        matches: outcome.matchIds.length,
        createdPlayers: outcome.createdPlayerIds.length,
        createdTeams: outcome.createdTeamIds.length,
        transfers: outcome.transferredPlayerIds.length,
      };
    },
    async publicationPreview(editionId) {
      const db = rest(await accessToken());
      // Lue avant : un refus de la commande arriverait sinon pendant que personne ne l'attend.
      const organization = await organizationId(db, organizationSlug);
      const [outcome, directory] = await Promise.all([
        command('preview-publication', { editionId }),
        db
          .from('import_directory')
          .select('player_id, nickname')
          .eq('organization_id', organization)
          .overrideTypes<{ player_id: string; nickname: string }[], { merge: false }>(),
      ]);
      if (directory.error) throw directory.error;
      const nicknames = new Map(directory.data.map((p) => [p.player_id, p.nickname]));
      const nicknameOf = (playerId: string) => nicknames.get(playerId) ?? playerId;
      const { version, winnerTeam, eventMvpPlayerId, editionPlayerIds, players } =
        outcome as PublicationPreview & {
          version: number;
          editionPlayerIds: string[];
        };
      return {
        version,
        winnerTeam,
        eventMvpNickname: eventMvpPlayerId === null ? null : nicknameOf(eventMvpPlayerId),
        editionPlayers: editionPlayerIds
          .map((playerId) => ({ playerId, nickname: nicknameOf(playerId) }))
          .sort((a, b) => a.nickname.localeCompare(b.nickname, 'fr')),
        players: players.map((row) => ({ ...row, nickname: nicknameOf(row.playerId) })),
      };
    },
    async publishEdition(editionId, version, eventMvpPlayerId) {
      const { publicationId, announcement } = (await command('publish-edition', {
        editionId,
        version,
        // Absent sans choix : une fonction en ligne plus ancienne refuserait ce champ.
        ...(eventMvpPlayerId !== null && { eventMvpPlayerId }),
      })) as PublicationResult;
      return { publicationId, announcement };
    },
    async simulateRules(rules) {
      const db = rest(await accessToken());
      const [outcome, players] = await Promise.all([
        command('simulate-rules', { rules }),
        organizationId(db, organizationSlug).then((id) => loadShiftPlayers(db, id)),
      ]);
      const simulation = outcome as {
        previousRules: RatingRulesName;
        seasonId: string | null;
        players: readonly RatingShift[];
      };
      const shifts = toPlayerShifts(simulation.players, players);
      return {
        previousRules: simulation.previousRules,
        betweenSeasons: simulation.seasonId === null,
        shifts,
        unlisted: simulation.players.length - shifts.length,
      };
    },
    async followedChannels() {
      // Les chaînes suivies sont publiques (ADR 0031) : l'API ordinaire.
      const db = rest(await accessToken());
      const rows = await db
        .from('followed_channels')
        .select('login')
        .eq('organization_id', await organizationId(db, organizationSlug))
        .order('position')
        .overrideTypes<{ login: string }[], { merge: false }>();
      // Le site déployé ne doit pas devancer la base (ticket #38).
      if (rows.error?.code === UNKNOWN_VIEW) return null;
      if (rows.error) throw rows.error;
      return rows.data.map((row) => row.login);
    },
    followChannel: async (channel) => {
      await command('follow-channel', { channel });
    },
    unfollowChannel: async (login) => {
      await command('unfollow-channel', { login });
    },
    reorderFollowedChannels: async (before, after) => {
      await command('reorder-followed-channels', { before, after });
    },
    async publishPatchNote(rules, { title, reason, changeBefore, changeAfter }) {
      await command('publish-patch-note', { rules, title, reason, changeBefore, changeAfter });
    },
    async archiveEdition(editionId, version) {
      await command('archive-edition', { editionId, version });
    },
  };

  return { auth, admin };
}

/** La ligne de `my_customization` (migration 20261224150000_card_customization.sql). */
interface MyCustomizationRow extends LookRow {
  readonly riot_accounts: readonly RiotAccount[];
}

/** Ce que rend la fonction `my_card` ; sans note, `rating` et `tier` sont nuls ensemble. */
interface MyCardRow {
  readonly player_id: string;
  readonly nickname: string;
  readonly rating: number | null;
  readonly tier: Tier | null;
}

function toMyCard({ player_id: playerId, nickname, rating, tier }: MyCardRow): MyCard {
  return {
    playerId,
    nickname,
    seasonRating: rating === null || tier === null ? null : { rating, tier },
  };
}

/** Le nom que Discord donne au compte : le nom affiché, sinon le pseudo. */
function displayName({ user }: Session): string {
  const metadata = user.user_metadata as {
    custom_claims?: { global_name?: string };
    full_name?: string;
    name?: string;
  };
  return metadata.custom_claims?.global_name ?? metadata.full_name ?? metadata.name ?? '';
}

/** Une ligne de `editions`, telle que le formulaire la lit. */
interface EditionRow {
  readonly name: string;
  readonly subtitle: string | null;
  readonly type: EditionType;
  readonly date: string;
  readonly start_time?: string | null;
  readonly season_id: string | null;
  readonly prestige: Prestige;
  readonly location: string | null;
  readonly url: string | null;
  readonly description: string | null;
  readonly banner_pattern: BannerPattern | null;
  readonly streamed: boolean;
  readonly capacity: number | null;
  readonly arrakis_won: boolean | null;
  readonly version: number;
  readonly closed_at: string | null;
  readonly event_mvp_player_id: string | null;
}

/** Une ligne de `admin_editions` (migrations 20261122050000_admin_editions.sql, 20261122070000_archived_editions.sql et 20261222020000_admin_space.sql). */
interface AdminEditionRow {
  readonly edition_id: string;
  readonly name: string;
  readonly type: EditionType;
  readonly date: string;
  readonly season_id: string | null;
  readonly season_name: string | null;
  readonly season_status: SeasonStatus | null;
  readonly closed_at: string | null;
  readonly has_published_results: boolean;
  readonly has_published_final: boolean;
  readonly draft_count: number;
  readonly capacity: number | null;
  readonly registration_count: number;
}

/** Une ligne de `admin_registrations` (migration 20261224140000_admin_registrations.sql). */
interface AdminRegistrationRow {
  readonly registration_id: string;
  readonly role: AdminRegistration['role'];
  readonly player_id: string | null;
  readonly nickname: string;
  readonly rating: number | null;
  readonly tier: Tier | null;
}

/** Une ligne de `admin_last_edition_change` (migration 20261222030000_last_edition_change.sql). */
interface EditionChangeRow {
  readonly by_me: boolean;
  readonly admin_name: string | null;
  readonly changed_at: string;
}

/** Une ligne de `admin_draft_matches` (migration 20261222020000_admin_space.sql). */
interface DraftMatchRow {
  readonly match_number: number;
  readonly matchday: number | null;
  readonly is_final: boolean;
  readonly team_a: string;
  readonly team_b: string;
  readonly winner_team: string;
}

/** Une ligne de `admin_edition_matches` (migration 20261223030000_edition_matches.sql). */
interface EditionMatchRow {
  readonly match_id: string;
  readonly match_number: number;
  readonly draft: boolean;
  readonly is_final: boolean;
  readonly duration_seconds: number;
  readonly winner_team: string;
  // Absentes tant que la base en ligne n'a pas les séries (ADR 0074).
  readonly matchday?: number | null;
  readonly series_id?: string | null;
  readonly round?: Round | null;
  readonly best_of?: BestOf | null;
  readonly performances: readonly (Omit<EditionMatch['performances'][number], 'playerId'> & {
    readonly player_id: string;
  })[];
}

const toAdminEdition = (r: AdminEditionRow): AdminEdition => ({
  editionId: r.edition_id,
  name: r.name,
  type: r.type,
  date: r.date,
  season:
    r.season_id === null || r.season_name === null || r.season_status === null
      ? null
      : { id: r.season_id, name: r.season_name, status: r.season_status },
  closedAt: r.closed_at,
  hasPublishedResults: r.has_published_results,
  hasPublishedFinal: r.has_published_final,
  draftCount: r.draft_count,
  capacity: r.capacity,
  registrationCount: r.registration_count,
});
