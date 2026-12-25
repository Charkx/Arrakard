-- Le bilan de saison (ADR 0063, ticket #129) : une projection publique, écrite par le seul
-- recalcul, une ligne par joueur et par saison.
begin;
select plan(13);

select has_table('public', 'season_reviews', 'bilans de saison');

-- ── Données ──────────────────────────────────────────────────────────────────
insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-bilans', 'Arrakis');
insert into seasons (id, organization_id, name, year, status) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Saison 3', 2026, 'open');
insert into players (id, organization_id, nickname) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Zéphyr'),
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Sirocco');
insert into editions (id, organization_id, season_id, name, type, date) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a',
   '10000000-0000-0000-0000-000000000001', 'IH #9', 'inhouse', '2026-11-20');
insert into season_reviews (organization_id, season_id, player_id, start_rating, best_edition_id,
                            best_edition_gain, rank, ranked_players, event_mvp_titles) values
  ('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001',
   '30000000-0000-0000-0000-000000000001', 70, '20000000-0000-0000-0000-000000000001', 14, 7, 40, 4),
  -- Ni étape de frise, ni édition en hausse, ni rang.
  ('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001',
   '30000000-0000-0000-0000-000000000002', null, null, null, null, null, 0);

-- ── Contraintes ──────────────────────────────────────────────────────────────
select throws_ok(
  $$ insert into season_reviews select * from season_reviews
     where player_id = '30000000-0000-0000-0000-000000000001' $$,
  '23505', null, 'un joueur n''a qu''un bilan par saison');
select throws_ok(
  $$ update season_reviews set best_edition_gain = null
     where player_id = '30000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'une meilleure édition a son gain');
select throws_ok(
  $$ update season_reviews set best_edition_gain = 0
     where player_id = '30000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'et ce gain est une hausse');
select throws_ok(
  $$ update season_reviews set ranked_players = null
     where player_id = '30000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'un rang a son total');
select throws_ok(
  $$ update season_reviews set rank = 41
     where player_id = '30000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'et ne le dépasse pas');

-- ── Visiteur ─────────────────────────────────────────────────────────────────
set local role anon;
select results_eq(
  $$ select start_rating, best_edition_gain, rank, ranked_players, event_mvp_titles from season_reviews
     where season_id = '10000000-0000-0000-0000-000000000001' order by player_id $$,
  $$ values (70, 14, 7, 40, 4), (null::int, null::int, null::int, null::int, 0) $$,
  'un visiteur lit les bilans');
select throws_ok($$ update season_reviews set rank = 1 $$, '42501', null, 'un visiteur ne les modifie pas');
select throws_ok($$ delete from season_reviews $$, '42501', null, 'ni ne les efface');
reset role;

-- ── Connecté ─────────────────────────────────────────────────────────────────
set local role authenticated;
select is((select count(*)::int from season_reviews where season_id = '10000000-0000-0000-0000-000000000001'), 2,
  'un utilisateur connecté lit les bilans');
select throws_ok($$ insert into season_reviews select * from season_reviews $$, '42501', null,
  'personne n''écrit un bilan directement');
select throws_ok($$ update season_reviews set rank = 1 $$, '42501', null,
  'un utilisateur connecté ne les modifie pas');
reset role;

-- ── Suppression ──────────────────────────────────────────────────────────────
delete from players where id = '30000000-0000-0000-0000-000000000002';
select is((select count(*)::int from season_reviews where organization_id = '00000000-0000-0000-0000-00000000000a'), 1,
  'un bilan disparaît avec son joueur');

select * from finish();
rollback;
