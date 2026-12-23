-- Le récap d'une publication (ADR 0044, ticket #54) : une projection publique,
-- écrite par le seul recalcul, qui ne nomme pas les joueurs qui baissent.
begin;
select plan(15);

-- Structure
select has_table('public', 'publication_recaps', 'récaps');
select has_table('public', 'recap_risers', 'joueurs qui montent');
select columns_are('public', 'recap_risers',
  array['organization_id', 'publication_id', 'player_id', 'rating_before', 'rating_after', 'tier', 'tier_up'],
  'un joueur qui monte a sa note avant, sa note après et son palier');
select has_view('public', 'recap_view', 'vue de la page d''un récap');
select has_view('public', 'recap_risers_view', 'vue de « Qui monte »');

select col_default_is('public', 'publications', 'designates_event_mvp', 'false',
  'une publication ne désigne pas de MVP, sauf si elle le dit');

-- ── Données ──────────────────────────────────────────────────────────────────
insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-recaps', 'Arrakis');
insert into players (id, organization_id, nickname) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Zéphyr');
insert into editions (id, organization_id, name, type, date, prestige) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'IH #9', 'inhouse', '2026-11-20', 'normal');
insert into auth.users (id, email) values ('50000000-0000-0000-0000-000000000001', 'admin@recaps.local');
insert into publications (id, organization_id, edition_id, published_by, match_ids) values
  ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a',
   '20000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', '{}');
insert into publication_recaps (organization_id, publication_id, edition_id, winner_team, event_mvp_player_id, tier_change_count, newcomer_count) values
  ('00000000-0000-0000-0000-00000000000a', '60000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-000000000001', 'Demacia', '30000000-0000-0000-0000-000000000001', 2, 1);
insert into recap_risers (organization_id, publication_id, player_id, rating_before, rating_after, tier, tier_up) values
  ('00000000-0000-0000-0000-00000000000a', '60000000-0000-0000-0000-000000000001',
   '30000000-0000-0000-0000-000000000001', 72, 86, 'gold', true);

select throws_ok(
  $$ update recap_risers set rating_after = 70 where player_id = '30000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'un joueur qui baisse n''entre pas dans « Qui monte »');

-- ── Visiteur ─────────────────────────────────────────────────────────────────
set local role anon;
select results_eq(
  $$ select edition_name, winner_team, event_mvp_nickname, tier_change_count, newcomer_count
     from recap_view where publication_id = '60000000-0000-0000-0000-000000000001' $$,
  $$ values ('IH #9', 'Demacia', 'Zéphyr', 2, 1) $$,
  'un visiteur lit le récap');
select results_eq(
  $$ select nickname, rating_before, rating_after, tier, tier_up
     from recap_risers_view where publication_id = '60000000-0000-0000-0000-000000000001' $$,
  $$ values ('Zéphyr', 72, 86, 'gold', true) $$,
  'un visiteur lit qui monte');
select throws_ok($$ insert into publication_recaps (organization_id, publication_id, edition_id, tier_change_count, newcomer_count)
  values ('00000000-0000-0000-0000-00000000000a', '60000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 0, 0) $$,
  '42501', null, 'personne n''écrit un récap directement');
select throws_ok($$ delete from recap_risers $$, '42501', null, 'personne ne retire un joueur d''un récap');
reset role;

-- ── Connecté ─────────────────────────────────────────────────────────────────
set local role authenticated;
select is((select count(*)::int from recap_view where publication_id = '60000000-0000-0000-0000-000000000001'), 1,
  'un utilisateur connecté lit le récap');
select throws_ok($$ update publication_recaps set winner_team = 'Noxus' $$, '42501', null,
  'un utilisateur connecté ne le modifie pas');
reset role;

-- ── Suppression ──────────────────────────────────────────────────────────────
delete from publications where id = '60000000-0000-0000-0000-000000000001';
select is((select count(*)::int from publication_recaps where organization_id = '00000000-0000-0000-0000-00000000000a'), 0,
  'un récap disparaît avec sa publication');
select is((select count(*)::int from recap_risers where organization_id = '00000000-0000-0000-0000-00000000000a'), 0,
  'et ses joueurs avec lui');

select * from finish();
rollback;
