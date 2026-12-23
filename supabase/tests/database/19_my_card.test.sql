-- « Ma carte » (ticket #111, ADR 0053) : un joueur connecté lit sa carte, et
-- jamais celle d'un autre. Le compte Discord n'en sort pas.
begin;
select plan(17);

insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-arrakis', 'Arrakis'),
  ('00000000-0000-0000-0000-00000000000b', 'essai-autre', 'Autre structure');
insert into seasons (id, organization_id, name, year, status) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Saison 2', 2025, 'closed'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Saison 3', 2026, 'open');

-- Des comptes inventés : deux joueurs notés, un sans note, un sans carte, un
-- fusionné, un archivé, et un compte sans identité Discord.
insert into auth.users (id, email)
select ('80000000-0000-0000-0000-00000000000' || n)::uuid, 'compte-' || n || '@essai.local'
from generate_series(1, 7) n;
insert into auth.identities (id, provider_id, user_id, provider, identity_data)
select gen_random_uuid(), discord, ('80000000-0000-0000-0000-00000000000' || n)::uuid, 'discord',
       jsonb_build_object('sub', discord, 'provider_id', discord)
from (values (1, 'essai-111'), (2, 'essai-222'), (3, 'essai-333'), (4, 'essai-444'),
             (5, 'essai-555'), (6, 'essai-666')) as accounts (n, discord);

insert into players (id, organization_id, nickname, discord_user_id, archived) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Zéphyr', 'essai-111', false),
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Brise', 'essai-222', false),
  ('30000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'Embrun', 'essai-333', false),
  ('30000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-00000000000a', 'Doublon', 'essai-555', false),
  ('30000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-00000000000a', 'Ancien', 'essai-666', true),
  ('30000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-00000000000a', 'Sans-lien', null, false),
  ('30000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-00000000000b', 'Zéphyr ailleurs', 'essai-222', false);
update players set merged_into = '30000000-0000-0000-0000-000000000001'
  where id = '30000000-0000-0000-0000-000000000005';

create function pg_temp.rate(season uuid, player uuid, rating int, tier text) returns void
language sql as $$
  insert into public.player_season_ratings (
    organization_id, season_id, player_id, dominant_role, rating, impact, consistency, clutch, tier,
    games, wins, losses, winrate, kda, kills, deaths, assists, avg_gold, avg_gpm, recent_form, breakdown
  ) values ('00000000-0000-0000-0000-00000000000a', season, player, 'MID', rating, 80, 75, 70, tier,
            1, 1, 0, 100, 3.8, 4, 2, 5, 11000, 380, 'up', '{}');
$$;
select pg_temp.rate('10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 65, 'bronze');
select pg_temp.rate('10000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001', 83, 'gold');
select pg_temp.rate('10000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000002', 78, 'silver');
-- Embrun n'a joué que la saison passée.
select pg_temp.rate('10000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000003', 71, 'silver');

-- ── Ce que la fonction est ───────────────────────────────────────────────────
select has_function('public', 'my_card', array['uuid'], 'la fonction ne prend que l''organisation');
select is_definer('public', 'my_card', array['uuid'], 'elle lit le lien privé avec les droits de son propriétaire');
select volatility_is('public', 'my_card', array['uuid'], 'stable', 'elle ne modifie rien');
select ok(
  (select 'search_path=""' = any (proconfig) from pg_proc where oid = 'public.my_card(uuid)'::regprocedure),
  'son chemin de recherche est vide');
select is(
  pg_get_function_result('public.my_card(uuid)'::regprocedure),
  'TABLE(player_id uuid, nickname text, rating integer, tier text)',
  'elle ne rend pas le compte Discord');

-- ── Qui peut l'appeler ───────────────────────────────────────────────────────
set local role anon;
select throws_ok($$ select * from my_card('00000000-0000-0000-0000-00000000000a') $$,
  '42501', null, 'un visiteur est refusé');

set local role authenticated;
set local request.jwt.claims = '{"sub": "80000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select results_eq(
  $$ select * from my_card('00000000-0000-0000-0000-00000000000a') $$,
  $$ values ('30000000-0000-0000-0000-000000000001'::uuid, 'Zéphyr'::text, 83, 'gold'::text) $$,
  'Zéphyr lit sa carte et elle seule, avec sa note de la saison active');
select is_empty($$ select * from my_card('00000000-0000-0000-0000-00000000000b') $$,
  'il n''a pas de carte dans une autre organisation');

set local request.jwt.claims = '{"sub": "80000000-0000-0000-0000-000000000002", "role": "authenticated"}';
select results_eq(
  $$ select player_id, nickname, rating, tier from my_card('00000000-0000-0000-0000-00000000000a') $$,
  $$ values ('30000000-0000-0000-0000-000000000002'::uuid, 'Brise'::text, 78, 'silver'::text) $$,
  'Brise lit la sienne');
select results_eq(
  $$ select nickname, rating, tier from my_card('00000000-0000-0000-0000-00000000000b') $$,
  $$ values ('Zéphyr ailleurs'::text, null::int, null::text) $$,
  'le même compte a une autre carte dans une autre organisation');

set local request.jwt.claims = '{"sub": "80000000-0000-0000-0000-000000000003", "role": "authenticated"}';
select results_eq(
  $$ select nickname, rating, tier from my_card('00000000-0000-0000-0000-00000000000a') $$,
  $$ values ('Embrun'::text, null::int, null::text) $$,
  'un joueur sans partie cette saison a sa carte, sans la note d''une saison passée');

set local request.jwt.claims = '{"sub": "80000000-0000-0000-0000-000000000004", "role": "authenticated"}';
select is_empty($$ select * from my_card('00000000-0000-0000-0000-00000000000a') $$,
  'un compte sans carte liée ne lit rien');

set local request.jwt.claims = '{"sub": "80000000-0000-0000-0000-000000000005", "role": "authenticated"}';
select is_empty($$ select * from my_card('00000000-0000-0000-0000-00000000000a') $$,
  'un profil fusionné n''est plus une carte');

set local request.jwt.claims = '{"sub": "80000000-0000-0000-0000-000000000006", "role": "authenticated"}';
select is_empty($$ select * from my_card('00000000-0000-0000-0000-00000000000a') $$,
  'un profil archivé n''est plus une carte');

set local request.jwt.claims = '{"sub": "80000000-0000-0000-0000-000000000007", "role": "authenticated"}';
select is_empty($$ select * from my_card('00000000-0000-0000-0000-00000000000a') $$,
  'un compte sans identité Discord ne lit pas les cartes sans lien');

-- ── Entre deux saisons ───────────────────────────────────────────────────────
reset role;
update seasons set status = 'closed' where id = '10000000-0000-0000-0000-000000000002';
set local role authenticated;
set local request.jwt.claims = '{"sub": "80000000-0000-0000-0000-000000000001", "role": "authenticated"}';
select results_eq(
  $$ select nickname, rating, tier from my_card('00000000-0000-0000-0000-00000000000a') $$,
  $$ values ('Zéphyr'::text, null::int, null::text) $$,
  'sans saison ouverte, la carte reste, sans note');
select throws_ok($$ select discord_user_id from players $$,
  '42501', null, 'le lien Discord reste privé pour un joueur connecté');

select * from finish();
rollback;
