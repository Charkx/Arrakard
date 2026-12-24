-- Les inscriptions (ticket #53, ADR 0054) : la liste publique ne rapproche jamais
-- un compte Discord d'une carte, et chacun ne lit que sa propre inscription.
begin;
select plan(21);

insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-arrakis', 'Arrakis'),
  ('00000000-0000-0000-0000-00000000000b', 'essai-autre', 'Autre structure');
insert into seasons (id, organization_id, name, year, status) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Saison 2', 2025, 'closed'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Saison 3', 2026, 'open');
insert into editions (id, organization_id, name, type, date, season_id, capacity, archived_at) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'IH #9', 'inhouse', '2099-01-01',
   '10000000-0000-0000-0000-000000000002', 40, null),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'IH archivée', 'inhouse', '2099-01-01',
   '10000000-0000-0000-0000-000000000002', null, now()),
  ('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'IH hors saison', 'inhouse', '2099-01-01', null, null, null);

insert into auth.users (id, email)
select ('90000000-0000-0000-0000-00000000000' || n)::uuid, 'inscrit-' || n || '@essai.local'
from generate_series(1, 3) n;
insert into auth.identities (provider_id, user_id, provider, identity_data)
select discord, ('90000000-0000-0000-0000-00000000000' || n)::uuid, 'discord',
       jsonb_build_object('sub', discord, 'provider_id', discord)
from (values (1, 'essai-i1'), (2, 'essai-i2')) as accounts (n, discord);

insert into players (id, organization_id, nickname, discord_user_id, archived) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Zéphyr', 'essai-i1', false),
  ('30000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'Ancien', 'essai-i3', true),
  -- Le même compte Discord a une carte ailleurs : elle ne compte pas ici.
  ('30000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-00000000000b', 'Ailleurs', 'essai-i2', false);
insert into teams (id, organization_id, tag, name) values
  ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'SPI', 'Spice'),
  ('60000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'OLD', 'Ancienne');
insert into team_memberships (organization_id, player_id, team_id, status, joined_on, left_on) values
  ('00000000-0000-0000-0000-00000000000a', '30000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000002', 'starter', '2025-01-01', '2025-12-31'),
  ('00000000-0000-0000-0000-00000000000a', '30000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', 'starter', '2026-01-01', null);
insert into player_season_ratings (
  organization_id, season_id, player_id, dominant_role, rating, impact, consistency, clutch, tier,
  games, wins, losses, winrate, kda, kills, deaths, assists, avg_gold, avg_gpm, recent_form, breakdown)
select '00000000-0000-0000-0000-00000000000a', season, '30000000-0000-0000-0000-000000000001', 'MID', rating, 80, 75, 70, tier,
       1, 1, 0, 100, 3.8, 4, 2, 5, 11000, 380, 'up', '{}'
from (values ('10000000-0000-0000-0000-000000000001'::uuid, 65, 'bronze'),
             ('10000000-0000-0000-0000-000000000002'::uuid, 83, 'gold')) as r (season, rating, tier);

insert into registrations (organization_id, edition_id, discord_user_id, pseudo, role) values
  ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 'essai-i1', 'nom.discord.un', 'TOP'),
  ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 'essai-i2', 'nom.discord.deux', 'FILL'),
  ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 'essai-i3', 'nom.discord.trois', 'SUP'),
  ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002', 'essai-i1', 'Zéphyr', 'TOP');

-- ── Ce que les fonctions sont ────────────────────────────────────────────────
select is_definer('public', 'my_registration', array['uuid'], 'mon inscription se lit avec les droits du propriétaire');
select ok(
  (select bool_and('search_path=""' = any (proconfig)) from pg_proc
   where oid in ('public.my_registration(uuid)'::regprocedure, 'public.public_registrations()'::regprocedure)),
  'leur chemin de recherche est vide');
select is(pg_get_function_result('public.my_registration(uuid)'::regprocedure), 'TABLE(role text)',
  'mon inscription ne rend que le rôle');
select is(pg_get_function_result('public.public_registrations()'::regprocedure),
  'TABLE(organization_id uuid, edition_id uuid, role text, player_id uuid, pseudo text)',
  'la liste ne rend ni compte Discord, ni identifiant d''inscription, ni date');
select columns_are('public', 'edition_registrations_view',
  array['organization_id', 'edition_id', 'role', 'player_id', 'nickname', 'rating', 'tier', 'team_tag'],
  'la vue non plus');

-- ── Un visiteur ──────────────────────────────────────────────────────────────
set local role anon;
select results_eq(
  $$ select nickname, role, rating, tier, team_tag from edition_registrations_view
     where edition_id = '20000000-0000-0000-0000-000000000001' order by role $$,
  $$ values ('nom.discord.deux'::text, 'FILL'::text, null::int, null::text, null::text),
            ('nom.discord.trois', 'SUP', null, null, null),
            ('Zéphyr', 'TOP', 83, 'gold', 'SPI') $$,
  'un visiteur lit les inscrits : la carte avec sa note de saison et son équipe actuelle, ou le nom Discord');
select is_empty($$ select * from public_registrations() where player_id is not null and pseudo is not null $$,
  'jamais la carte et le nom Discord ensemble');
select is_empty($$ select * from public_registrations() where pseudo = 'nom.discord.un' $$,
  'le nom Discord d''un inscrit qui a une carte n''est pas public');
select is_empty($$ select * from public_registrations() where edition_id = '20000000-0000-0000-0000-000000000002' $$,
  'une édition archivée n''a pas de liste publique');
select throws_ok($$ select pseudo from registrations $$, '42501', null, 'un visiteur ne lit pas la table');
select throws_ok($$ select * from my_registration('20000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'un visiteur n''a pas d''inscription à lire');
select results_eq(
  $$ select capacity, season_status from edition_page_view
     where organization_id = '00000000-0000-0000-0000-00000000000a' order by name $$,
  $$ values (40, 'open'::text), (null, null) $$,
  'la page d''une édition lit sa capacité et l''état de sa saison');

-- ── Un joueur connecté ───────────────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub": "90000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select results_eq($$ select role from my_registration('20000000-0000-0000-0000-000000000001') $$,
  $$ values ('TOP'::text) $$, 'Zéphyr lit son rôle, et lui seul');
select is_empty($$ select * from my_registration('20000000-0000-0000-0000-000000000003') $$,
  'il n''est pas inscrit ailleurs');
select throws_ok($$ select pseudo from registrations $$, '42501', null, 'un joueur connecté ne lit pas la table');
select throws_ok($$ select discord_user_id from registrations $$, '42501', null, 'ni les comptes Discord');

set local request.jwt.claims = '{"sub": "90000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select results_eq($$ select role from my_registration('20000000-0000-0000-0000-000000000001') $$,
  $$ values ('FILL'::text) $$, 'sans carte liée, un inscrit lit aussi la sienne');

set local request.jwt.claims = '{"sub": "90000000-0000-0000-0000-000000000003", "role": "authenticated"}';
select is_empty($$ select * from my_registration('20000000-0000-0000-0000-000000000001') $$,
  'un compte sans identité Discord n''a pas d''inscription');

-- ── Une carte liée après coup ────────────────────────────────────────────────
reset role;
insert into players (organization_id, nickname, discord_user_id) values
  ('00000000-0000-0000-0000-00000000000a', 'Brise', 'essai-i2');
set local role anon;
select results_eq(
  $$ select nickname from edition_registrations_view
     where edition_id = '20000000-0000-0000-0000-000000000001' and role = 'FILL' $$,
  $$ values ('Brise'::text) $$, 'une carte liée ensuite remplace le nom Discord');

-- ── Une carte déliée ─────────────────────────────────────────────────────────
reset role;
update players set discord_user_id = null where id = '30000000-0000-0000-0000-000000000001';
set local role anon;
select results_eq(
  $$ select nickname, r.player_id, rating, team_tag from edition_registrations_view r
     where edition_id = '20000000-0000-0000-0000-000000000001' and role = 'TOP' $$,
  $$ values ('nom.discord.un'::text, null::uuid, null::int, null::text) $$,
  'une carte déliée ne laisse que le nom Discord, sans pseudo, note ni équipe');
select throws_ok($$ update edition_registrations_view set nickname = 'Pirate' $$,
  '55000', null, 'la vue ne s''écrit pas');

select * from finish();
rollback;
