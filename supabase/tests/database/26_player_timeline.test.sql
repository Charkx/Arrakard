-- La frise d'un joueur (ADR 0056, ticket #116) : une projection publique, écrite par le
-- seul recalcul, qui montre aussi les baisses.
begin;
select plan(9);

select has_table('public', 'player_timeline', 'frise des joueurs');
select has_view('public', 'player_timeline_view', 'vue de l''onglet Frise');

-- ── Données ──────────────────────────────────────────────────────────────────
insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-frise', 'Arrakis');
insert into seasons (id, organization_id, name, year, status) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Saison 3', 2026, 'open');
insert into players (id, organization_id, nickname) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Zéphyr');
insert into editions (id, organization_id, season_id, name, type, date, prestige) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a',
   '10000000-0000-0000-0000-000000000001', 'IH #9', 'inhouse', '2026-11-20', 'normal');
insert into auth.users (id, email) values ('50000000-0000-0000-0000-000000000001', 'admin@frise.local');
insert into publications (id, organization_id, edition_id, published_by, match_ids) values
  ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a',
   '20000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', '{}');
insert into player_timeline (organization_id, publication_id, player_id, season_id, rating_before, rating,
  impact, consistency, clutch, tier, dominant_role, games, editions_played, top_champions) values
  ('00000000-0000-0000-0000-00000000000a', '60000000-0000-0000-0000-000000000001',
   '30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
   86, 72, 70, 75, 71, 'silver', 'JGL', 9, 2, '{Vi,Sejuani}');

-- ── Visiteur ─────────────────────────────────────────────────────────────────
set local role anon;
select results_eq(
  $$ select edition_name, edition_date, rating_before, rating, tier, top_champions
     from player_timeline_view where player_id = '30000000-0000-0000-0000-000000000001' $$,
  $$ values ('IH #9', '2026-11-20'::date, 86, 72, 'silver', array['Vi', 'Sejuani']) $$,
  'un visiteur lit la frise, baisses comprises');
select throws_ok($$ update player_timeline set rating = 99 $$, '42501', null, 'un visiteur ne la modifie pas');
select throws_ok($$ delete from player_timeline $$, '42501', null, 'ni ne l''efface');
reset role;

-- ── Connecté ─────────────────────────────────────────────────────────────────
set local role authenticated;
select is((select count(*)::int from player_timeline_view where player_id = '30000000-0000-0000-0000-000000000001'), 1,
  'un utilisateur connecté lit la frise');
select throws_ok(
  $$ insert into player_timeline select * from player_timeline $$, '42501', null,
  'personne n''écrit une étape directement');
select throws_ok($$ update player_timeline set rating = 99 $$, '42501', null,
  'un utilisateur connecté ne la modifie pas');
reset role;

-- ── Suppression ──────────────────────────────────────────────────────────────
delete from publications where id = '60000000-0000-0000-0000-000000000001';
select is((select count(*)::int from player_timeline where organization_id = '00000000-0000-0000-0000-00000000000a'), 0,
  'une étape disparaît avec sa publication');

select * from finish();
rollback;
