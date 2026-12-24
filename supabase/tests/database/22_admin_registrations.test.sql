-- Les inscrits d'une édition, lus par un admin pour en retirer un (ticket #120,
-- ADR 0031 et 0054) : l'identifiant de l'inscription en plus de la liste
-- publique, et jamais le lien entre un compte Discord et une carte.
begin;
select plan(14);

insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-arrakis', 'Arrakis'),
  ('00000000-0000-0000-0000-00000000000b', 'essai-autre', 'Autre structure');
insert into auth.users (id, email) values
  ('70000000-0000-0000-0000-000000000001', 'admin@essai.local'),
  ('70000000-0000-0000-0000-000000000002', 'membre@essai.local'),
  ('70000000-0000-0000-0000-000000000003', 'admin-perime@essai.local');
insert into organization_members (organization_id, user_id, role, synced_at) values
  ('00000000-0000-0000-0000-00000000000a', '70000000-0000-0000-0000-000000000001', 'admin', now()),
  ('00000000-0000-0000-0000-00000000000a', '70000000-0000-0000-0000-000000000002', 'member', now()),
  -- Un admin dont le rôle n'a pas été revérifié depuis 7 jours (ADR 0030).
  ('00000000-0000-0000-0000-00000000000a', '70000000-0000-0000-0000-000000000003', 'admin', now() - interval '8 days');
insert into seasons (id, organization_id, name, year, status) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Saison 2', 2025, 'closed'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Saison 3', 2026, 'open');
insert into editions (id, organization_id, name, type, date) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'IH #9', 'inhouse', '2099-01-01'),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'IH #10', 'inhouse', '2099-01-08'),
  ('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000b', 'Ailleurs', 'inhouse', '2099-01-01');
insert into players (id, organization_id, nickname, discord_user_id, archived) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Zéphyr', 'essai-i1', false),
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Brise', 'essai-i2', false),
  ('30000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'Ancien', 'essai-i3', true);
insert into player_season_ratings (
  organization_id, season_id, player_id, dominant_role, rating, impact, consistency, clutch, tier,
  games, wins, losses, winrate, kda, kills, deaths, assists, avg_gold, avg_gpm, recent_form, breakdown)
select '00000000-0000-0000-0000-00000000000a', season, '30000000-0000-0000-0000-000000000001', 'MID', rating, 80, 75, 70, tier,
       1, 1, 0, 100, 3.8, 4, 2, 5, 11000, 380, 'up', '{}'
from (values ('10000000-0000-0000-0000-000000000001'::uuid, 65, 'bronze'),
             ('10000000-0000-0000-0000-000000000002'::uuid, 83, 'gold')) as r (season, rating, tier);
insert into registrations (id, organization_id, edition_id, discord_user_id, pseudo, role) values
  ('80000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 'essai-i1', 'nom.discord.un', 'TOP'),
  ('80000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 'essai-i2', 'nom.discord.deux', 'MID'),
  ('80000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 'essai-i3', 'nom.discord.trois', 'SUP'),
  ('80000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 'essai-i4', 'nom.discord.quatre', 'FILL'),
  ('80000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-000000000003', 'essai-i5', 'nom.discord.cinq', 'ADC');

-- ── Ce que la fonction est ───────────────────────────────────────────────────
select is_definer('public', 'admin_registrations', array['uuid', 'uuid'],
  'l''espace admin lit les inscrits d''une édition avec les droits du propriétaire');
select ok(
  (select 'search_path=""' = any (proconfig) from pg_proc
   where oid = 'public.admin_registrations(uuid, uuid)'::regprocedure),
  'son chemin de recherche est vide');
select is(pg_get_function_result('public.admin_registrations(uuid,uuid)'::regprocedure),
  'TABLE(registration_id uuid, role text, player_id uuid, nickname text, rating integer, tier text)',
  'elle ne rend ni compte Discord, ni date');

-- ── Un admin de l'organisation ───────────────────────────────────────────────
set local role authenticated;
set local request.jwt.claims = '{"sub": "70000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select results_eq(
  $$ select registration_id, role, player_id, nickname, rating, tier
     from admin_registrations('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001')
     order by registration_id $$,
  $$ values
    ('80000000-0000-0000-0000-000000000001'::uuid, 'TOP'::text, '30000000-0000-0000-0000-000000000001'::uuid, 'Zéphyr'::text, 83, 'gold'::text),
    ('80000000-0000-0000-0000-000000000002', 'MID', '30000000-0000-0000-0000-000000000002', 'Brise', null, null),
    ('80000000-0000-0000-0000-000000000003', 'SUP', null, 'nom.discord.trois', null, null),
    ('80000000-0000-0000-0000-000000000004', 'FILL', null, 'nom.discord.quatre', null, null) $$,
  'un admin lit chaque inscrit : sa carte et sa note de la saison active, ou son nom Discord');
select is_empty(
  $$ select * from admin_registrations('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001')
     where nickname in ('nom.discord.un', 'nom.discord.deux') $$,
  'le nom Discord d''un inscrit qui a une carte ne s''affiche pas');
select is_empty(
  $$ select * from admin_registrations('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002') $$,
  'une édition sans inscrit ne rend rien');
select is_empty(
  $$ select * from admin_registrations('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000003') $$,
  'une édition d''une autre organisation non plus');
select throws_ok(
  $$ select * from admin_registrations('00000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-000000000003') $$,
  '42501', null, 'un admin ne lit pas les inscrits d''une autre organisation');
select throws_ok($$ select id from registrations $$, '42501', null,
  'même un admin ne lit pas la table');

-- ── Les autres ───────────────────────────────────────────────────────────────
set local request.jwt.claims = '{"sub": "70000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select throws_ok(
  $$ select * from admin_registrations('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'un simple membre ne lit pas cette liste');
set local request.jwt.claims = '{"sub": "70000000-0000-0000-0000-000000000003", "role": "authenticated"}';
select throws_ok(
  $$ select * from admin_registrations('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'ni un admin à revérifier');
set local role anon;
select throws_ok(
  $$ select * from admin_registrations('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'ni un visiteur');
select columns_are('public', 'edition_registrations_view',
  array['organization_id', 'edition_id', 'role', 'player_id', 'nickname', 'rating', 'tier', 'team_tag'],
  'la liste publique ne gagne pas l''identifiant de l''inscription');
select is(pg_get_function_result('public.public_registrations()'::regprocedure),
  'TABLE(organization_id uuid, edition_id uuid, role text, player_id uuid, pseudo text)',
  'ni la fonction qui la nourrit');

select * from finish();
rollback;
