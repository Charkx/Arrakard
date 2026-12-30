-- Personnaliser sa carte (ticket #110, ADR 0055) : le public lit le titre, le
-- fond et le compte Riot principal ; les autres comptes restent à leur joueur ;
-- personne n'écrit sans passer par le serveur.
begin;
select plan(27);

insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-arrakis', 'Arrakis');
insert into seasons (id, organization_id, name, year, status) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Saison 2', 2025, 'closed'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Saison 3', 2026, 'open');

insert into auth.users (id, email)
select ('80000000-0000-0000-0000-00000000000' || n)::uuid, 'compte-' || n || '@essai.local'
from generate_series(1, 4) n;
insert into auth.identities (id, provider_id, user_id, provider, identity_data)
select gen_random_uuid(), 'essai-' || n, ('80000000-0000-0000-0000-00000000000' || n)::uuid, 'discord',
       jsonb_build_object('sub', 'essai-' || n, 'provider_id', 'essai-' || n)
from generate_series(1, 4) n;
-- Zéphyr est même admin : les comptes des autres ne lui sont pas ouverts pour autant.
insert into organization_members (organization_id, user_id, role) values
  ('00000000-0000-0000-0000-00000000000a', '80000000-0000-0000-0000-000000000001', 'admin'),
  ('00000000-0000-0000-0000-00000000000a', '80000000-0000-0000-0000-000000000002', 'member');

insert into players (id, organization_id, nickname, discord_user_id, archived) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Zéphyr', 'essai-1', false),
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Brise', 'essai-2', false),
  ('30000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'Ancien', 'essai-3', true),
  ('30000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-00000000000a', 'Doublon', null, false);
update players set merged_into = '30000000-0000-0000-0000-000000000001'
  where id = '30000000-0000-0000-0000-000000000004';
insert into card_customizations (organization_id, player_id, title, background, selected_badges, riot_accounts) values
  ('00000000-0000-0000-0000-00000000000a', '30000000-0000-0000-0000-000000000001', 'rookie', 'void', '{mvp}',
   '[{"riotId": "Second#EUW", "main": false}, {"riotId": "Principal#EUW", "main": true}]'),
  ('00000000-0000-0000-0000-00000000000a', '30000000-0000-0000-0000-000000000003', 'ace', null, '{}',
   '[{"riotId": "Ancien#EUW", "main": true}]');

-- Deux matchs publiés, un brouillon ; un MVP de soirée, un autre dans une édition archivée.
insert into editions (id, organization_id, season_id, name, type, date, event_mvp_player_id, archived_at) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a',
   '10000000-0000-0000-0000-000000000001', 'IH #1', 'inhouse', '2025-03-01', '30000000-0000-0000-0000-000000000001', null),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a',
   null, 'IH annulée', 'inhouse', '2026-03-01', '30000000-0000-0000-0000-000000000001', now());
insert into matches (id, organization_id, edition_id, match_number, winner_team, duration_seconds, draft) values
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a',
   '20000000-0000-0000-0000-000000000001', 1, 'ARK', 1800, false),
  ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a',
   '20000000-0000-0000-0000-000000000001', 2, 'VNT', 1800, false),
  ('40000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a',
   '20000000-0000-0000-0000-000000000001', 3, 'ARK', 1800, true);
insert into performances (organization_id, match_id, line, side, player_id, team, role, champion, result, kills, deaths, assists, gold)
select '00000000-0000-0000-0000-00000000000a', ('40000000-0000-0000-0000-00000000000' || n)::uuid, 0, 'A',
       '30000000-0000-0000-0000-000000000001', team, role, 'Ahri', result, 5, 2, 7, 11000
from (values (1, 'ARK', 'MID', 'win'), (2, 'ARK', 'TOP', 'loss'), (3, 'ZZZ', 'SUP', 'win')) as f (n, team, role, result);
insert into player_season_ratings (
  organization_id, season_id, player_id, dominant_role, rating, impact, consistency, clutch, tier,
  games, wins, losses, winrate, kda, kills, deaths, assists, avg_gold, avg_gpm, recent_form, breakdown)
select '00000000-0000-0000-0000-00000000000a', season::uuid, '30000000-0000-0000-0000-000000000001', 'MID',
       rating, 80, 75, 70, 'silver', 1, 1, 0, 100, 3.8, 4, 2, 5, 11000, 380, 'up', '{}'
from (values ('10000000-0000-0000-0000-000000000001', 95), ('10000000-0000-0000-0000-000000000002', 74)) as r (season, rating);

-- ── La vue, telle que le serveur la lit (sans les règles de lecture) ─────────
select results_eq(
  $$ select games, wins, kills, deaths, assists, roles, teams, event_mvps, rating, impact, consistency, clutch
     from player_card_view where player_id = '30000000-0000-0000-0000-000000000001' $$,
  $$ values (2, 1, 10, 4, 14, '{MID,TOP}'::text[], '{ARK}'::text[], 1, 74, 80, 75, 70) $$,
  'le parcours compte tous les matchs publiés, sans brouillon ni édition archivée, et la note de la saison active');
select is(
  (select count(*)::int from player_card_view
   where organization_id = '00000000-0000-0000-0000-00000000000a'), 2,
  'ni le joueur archivé ni le profil fusionné n''ont de carte');

-- ── Un visiteur ──────────────────────────────────────────────────────────────
set local role anon;
select results_eq(
  $$ select title, background, main_riot_id, games from player_card_view
     where player_id = '30000000-0000-0000-0000-000000000001' $$,
  $$ values ('rookie'::text, 'void'::text, 'Principal#EUW'::text, 2) $$,
  'il lit le titre, le fond, le compte principal et le parcours');
select results_eq(
  $$ select title, main_riot_id, games, event_mvps, rating from player_card_view
     where player_id = '30000000-0000-0000-0000-000000000002' $$,
  $$ values (null::text, null::text, 0, 0, null::int) $$,
  'un joueur sans choix ni match a une ligne vide');
select throws_ok($$ select riot_accounts from card_customizations $$, '42501', null,
  'il ne lit pas la liste des comptes Riot');
select throws_ok($$ select * from card_customizations $$, '42501', null,
  'ni toute la table');
select is_empty(
  $$ select selected_badges from card_customizations
     where player_id = '30000000-0000-0000-0000-000000000003' $$,
  'ni les badges d''un joueur archivé');
select is_empty(
  $$ select main_riot_id from card_customizations
     where player_id = '30000000-0000-0000-0000-000000000003' $$,
  'ni le compte d''un joueur archivé');
select throws_ok($$ select * from my_customization('00000000-0000-0000-0000-00000000000a') $$,
  '42501', null, 'il ne peut pas demander « ses » choix');

-- ── Un autre membre, puis un admin ───────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub": "80000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select throws_ok($$ select riot_accounts from card_customizations $$, '42501', null,
  'un autre membre ne lit pas les comptes');
select results_eq(
  $$ select * from my_customization('00000000-0000-0000-0000-00000000000a') $$,
  $$ values ('30000000-0000-0000-0000-000000000002'::uuid, null::text, null::text, '[]'::jsonb) $$,
  'Brise ne lit que sa carte, jamais personnalisée');
select throws_ok(
  $$ update card_customizations set title = 'ace'
     where player_id = '30000000-0000-0000-0000-000000000001' $$,
  '42501', null, 'il ne modifie pas la carte d''un autre');
select throws_ok(
  $$ update card_customizations set title = 'ace'
     where player_id = '30000000-0000-0000-0000-000000000002' $$,
  '42501', null, 'ni la sienne sans passer par le serveur');
select throws_ok(
  $$ insert into card_customizations (organization_id, player_id, title)
     values ('00000000-0000-0000-0000-00000000000a', '30000000-0000-0000-0000-000000000002', 'legend') $$,
  '42501', null, 'ni en la créant');
select throws_ok($$ delete from card_customizations $$, '42501', null, 'ni en l''effaçant');

set local request.jwt.claims = '{"sub": "80000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select throws_ok($$ select riot_accounts from card_customizations $$, '42501', null,
  'même un admin ne lit pas les comptes');
select results_eq(
  $$ select * from my_customization('00000000-0000-0000-0000-00000000000a') $$,
  $$ values ('30000000-0000-0000-0000-000000000001'::uuid, 'rookie'::text, 'void'::text,
     '[{"riotId": "Second#EUW", "main": false}, {"riotId": "Principal#EUW", "main": true}]'::jsonb) $$,
  'Zéphyr lit tous ses comptes');

-- ── Sans carte ───────────────────────────────────────────────────────────────
set local request.jwt.claims = '{"sub": "80000000-0000-0000-0000-000000000003", "role": "authenticated"}';
select is_empty($$ select * from my_customization('00000000-0000-0000-0000-00000000000a') $$,
  'un profil archivé n''est plus une carte');
set local request.jwt.claims = '{"sub": "80000000-0000-0000-0000-000000000004", "role": "authenticated"}';
select is_empty($$ select * from my_customization('00000000-0000-0000-0000-00000000000a') $$,
  'un compte sans carte liée ne lit rien');

-- ── Ce que la fonction est ───────────────────────────────────────────────────
reset role;
select has_function('public', 'my_customization', array['uuid'], 'la fonction ne prend que l''organisation');
select is_definer('public', 'my_customization', array['uuid'], 'elle lit avec les droits de son propriétaire');
select ok(
  (select 'search_path=""' = any (proconfig) from pg_proc
   where oid = 'public.my_customization(uuid)'::regprocedure),
  'son chemin de recherche est vide');

-- ── Le compte principal ──────────────────────────────────────────────────────
create function pg_temp.main_of(accounts jsonb) returns text language sql as $$
  update public.card_customizations set riot_accounts = accounts
  where player_id = '30000000-0000-0000-0000-000000000001' returning main_riot_id;
$$;
select is(pg_temp.main_of('[]'), null, 'sans compte, pas de compte public');
select is(pg_temp.main_of('[{"riotId": "Seul#EUW", "main": false}]'), null,
  'sans principal, aucun compte n''est public');
select is(pg_temp.main_of('[{"riotId": "Un#EUW", "main": true}, {"riotId": "Deux#EUW", "main": true}]'), 'Un#EUW',
  'deux principaux venus de la v1 : seul le premier est public');
select is(pg_temp.main_of('{}'), null, 'une valeur inattendue ne publie rien');

-- ── Entre deux saisons ───────────────────────────────────────────────────────
update seasons set status = 'closed';
select results_eq(
  $$ select games, rating from player_card_view where player_id = '30000000-0000-0000-0000-000000000001' $$,
  $$ values (2, null::int) $$,
  'sans saison ouverte, le parcours reste, sans note');

select * from finish();
rollback;
