-- La règle des récompenses d'une saison (ADR 0083, ticket #293) : gardée à la clôture, vide
-- pour une saison ouverte ou close avant elle.
begin;
select plan(9);

insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-regle-recompenses', 'Arrakis');
insert into seasons (id, organization_id, name, year, status) values
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Saison 2', 2025, 'open');
insert into players (id, organization_id, nickname) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Zéphyr');

-- ── La colonne ───────────────────────────────────────────────────────────────
-- Une ancienne fonction clôt sans connaître la colonne.
select lives_ok(
  $$ update seasons set status = 'closed', end_date = '2026-12-31', closed_at = now()
     where id = '10000000-0000-0000-0000-000000000002' $$,
  'une fonction d''avant la règle clôt encore une saison');
-- Une seule saison ouverte à la fois : la suivante s'ouvre après.
insert into seasons (id, organization_id, name, year, status) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Saison 3', 2026, 'open');
select is(
  (select reward_rules from seasons where id = '10000000-0000-0000-0000-000000000002'), null::text,
  'cette saison garde l''ancienne règle');
select throws_ok(
  $$ update seasons set reward_rules = 'onePerPlayer' where id = '10000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'une saison ouverte n''a pas de règle gardée');
select lives_ok(
  $$ update seasons set status = 'closed', reward_rules = 'onePerPlayer'
     where id = '10000000-0000-0000-0000-000000000001' $$,
  'la clôture garde la règle');
select throws_ok(
  $$ update seasons set reward_rules = 'autre' where id = '10000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'une règle inconnue est refusée');

-- ── Fidélité ─────────────────────────────────────────────────────────────────
select lives_ok(
  $$ insert into season_rewards (organization_id, season_id, kind, player_id) values
     ('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001', 'mostGames',
      '30000000-0000-0000-0000-000000000001') $$,
  'Fidélité s''enregistre');
select throws_ok(
  $$ insert into season_rewards (organization_id, season_id, kind, player_id) values
     ('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001', 'autre',
      '30000000-0000-0000-0000-000000000001') $$,
  '23514', null, 'une récompense inconnue est toujours refusée');

-- ── Droits ───────────────────────────────────────────────────────────────────
set local role anon;
select is(
  (select reward_rules from seasons where id = '10000000-0000-0000-0000-000000000001'), 'onePerPlayer',
  'un visiteur lit la règle d''une saison');
select throws_ok(
  $$ update seasons set reward_rules = null $$, '42501', null, 'un visiteur ne la change pas');
reset role;

select * from finish();
rollback;
