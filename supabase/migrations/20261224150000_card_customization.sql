-- Personnaliser sa carte (ticket #110, ADR 0055) : ce qui est public, ce qui
-- reste au joueur, et le parcours qui débloque ses options.
--
-- Aucune condition de titre n'est écrite ici : elles vivent dans le domaine
-- (`backend/src/domain/card`), que le site et le serveur appliquent aux mêmes chiffres.

-- ─── Seul le compte Riot principal est public ───────────────────────────────
-- Jusqu'ici, toute la table se lisait sans connexion, comptes secondaires
-- compris. Le compte principal a maintenant sa colonne, calculée par la base,
-- et le public ne lit plus que les colonnes affichées.
alter table card_customizations add column main_riot_id text
  generated always as (
    jsonb_path_query_first(riot_accounts, '$[*] ? (@.main == true).riotId') #>> '{}'
  ) stored;

revoke all on card_customizations from anon, authenticated;
grant select (organization_id, player_id, title, background, main_riot_id)
  on card_customizations to anon, authenticated;

-- Un joueur archivé ne peut plus modifier sa carte : ses choix ne sont plus publics.
drop policy "lecture publique" on card_customizations;
create policy "cartes en service" on card_customizations for select using (
  exists (select 1 from players p
          where p.id = player_id and p.merged_into is null and not p.archived)
);

-- ─── La carte d'un joueur : ses choix et son parcours ───────────────────────
-- Les totaux portent sur tous ses matchs publiés, la note sur la seule saison
-- active. Le serveur lit aussi cette vue, et les règles de lecture ne
-- s'appliquent pas à lui : brouillons et éditions archivées sont écartés ici.
create view player_card_view with (security_invoker = true) as
select
  p.organization_id,
  p.id as player_id,
  c.title,
  c.background,
  c.main_riot_id,
  t.games,
  t.wins,
  t.kills,
  t.deaths,
  t.assists,
  t.roles,
  t.teams,
  (select count(*)::int from editions e
   where e.organization_id = p.organization_id and e.event_mvp_player_id = p.id
     and e.archived_at is null) as event_mvps,
  r.rating,
  r.impact,
  r.consistency,
  r.clutch
from players p
left join card_customizations c on c.player_id = p.id
left join seasons s on s.organization_id = p.organization_id and s.status = 'open'
left join player_season_ratings r on r.season_id = s.id and r.player_id = p.id
cross join lateral (
  select
    count(*)::int as games,
    (count(*) filter (where f.result = 'win'))::int as wins,
    coalesce(sum(f.kills), 0)::int as kills,
    coalesce(sum(f.deaths), 0)::int as deaths,
    coalesce(sum(f.assists), 0)::int as assists,
    coalesce(array_agg(distinct f.role), '{}') as roles,
    coalesce(array_agg(distinct f.team), '{}') as teams
  from performances f
  join matches m on m.id = f.match_id
  where f.organization_id = p.organization_id and f.player_id = p.id and not m.draft
) t
where p.merged_into is null and not p.archived;

revoke all on player_card_view from anon, authenticated;
grant select on player_card_view to anon, authenticated;

-- ─── Ses propres choix, tous ses comptes compris ────────────────────────────
-- Sur le modèle de `my_card` : la fonction reconnaît l'appelant elle-même, et
-- personne ne peut demander les comptes d'un autre. Une ligne si une carte est
-- liée, même jamais personnalisée ; aucune sinon.
create function my_customization(org uuid)
returns table (player_id uuid, title text, background text, riot_accounts jsonb)
language sql stable security definer set search_path = '' as $$
  select p.id, c.title, c.background, coalesce(c.riot_accounts, '[]')
  from public.players p
  left join public.card_customizations c on c.player_id = p.id
  where p.organization_id = org
    and p.discord_user_id = public.auth_discord_user_id()
    and p.merged_into is null
    and not p.archived;
$$;

revoke execute on function my_customization(uuid) from public, anon;
grant execute on function my_customization(uuid) to authenticated;
