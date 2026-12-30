-- Les récompenses de saison (ADR 0058, ticket #107) : une projection publique, écrite par
-- le seul recalcul, une ligne au plus par saison et par récompense.
begin;
select plan(12);

select has_table('public', 'season_rewards', 'récompenses de saison');

-- ── Données ──────────────────────────────────────────────────────────────────
insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-recompenses', 'Arrakis');
insert into seasons (id, organization_id, name, year, status) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Saison 3', 2026, 'open');
insert into players (id, organization_id, nickname) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Zéphyr'),
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Sirocco');
insert into season_rewards (organization_id, season_id, kind, player_id, partner_id, games, wins) values
  ('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001', 'bestDuo',
   '30000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', 6, 5);

-- ── Contraintes ──────────────────────────────────────────────────────────────
select throws_ok(
  $$ insert into season_rewards select * from season_rewards
     where season_id = '10000000-0000-0000-0000-000000000001' $$,
  '23505', null,
  'une récompense n''a qu''un gagnant par saison');
select throws_ok(
  $$ insert into season_rewards (organization_id, season_id, kind, player_id, partner_id)
     select organization_id, season_id, 'seasonChampion', player_id, partner_id from season_rewards
     where season_id = '10000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'seul le duo a un partenaire');
select throws_ok(
  $$ insert into season_rewards (organization_id, season_id, kind, player_id)
     select organization_id, season_id, 'mostImproved', player_id from season_rewards
     where season_id = '10000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'la progression a ses deux notes');
select throws_ok(
  $$ insert into season_rewards (organization_id, season_id, kind, player_id)
     select organization_id, season_id, 'mostEventMvps', player_id from season_rewards
     where season_id = '10000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'le MVP de la saison a ses titres');

-- ── Visiteur ─────────────────────────────────────────────────────────────────
set local role anon;
select results_eq(
  $$ select kind, games, wins from season_rewards
     where season_id = '10000000-0000-0000-0000-000000000001' $$,
  $$ values ('bestDuo', 6, 5) $$,
  'un visiteur lit les récompenses');
select throws_ok($$ update season_rewards set wins = 6 $$, '42501', null, 'un visiteur ne les modifie pas');
select throws_ok($$ delete from season_rewards $$, '42501', null, 'ni ne les efface');
reset role;

-- ── Connecté ─────────────────────────────────────────────────────────────────
set local role authenticated;
select is((select count(*)::int from season_rewards where season_id = '10000000-0000-0000-0000-000000000001'), 1,
  'un utilisateur connecté lit les récompenses');
select throws_ok($$ insert into season_rewards select * from season_rewards $$, '42501', null,
  'personne n''écrit une récompense directement');
select throws_ok($$ update season_rewards set wins = 6 $$, '42501', null,
  'un utilisateur connecté ne les modifie pas');
reset role;

-- ── Suppression ──────────────────────────────────────────────────────────────
delete from players where id = '30000000-0000-0000-0000-000000000002';
select is((select count(*)::int from season_rewards where organization_id = '00000000-0000-0000-0000-00000000000a'), 0,
  'une récompense disparaît avec un de ses joueurs');

select * from finish();
rollback;
