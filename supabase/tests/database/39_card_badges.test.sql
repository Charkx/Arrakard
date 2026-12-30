-- Les badges d'une carte (ADR 0078, ticket #286) : le public lit ceux que le joueur a choisis,
-- et la saison d'où vient chaque badge gagné ; personne n'écrit un choix sans passer par le serveur.
begin;
select plan(10);

insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-badges-carte', 'Arrakis');
insert into seasons (id, organization_id, name, year, status) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Saison 2', 2025, 'closed');
insert into players (id, organization_id, nickname, archived) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Zéphyr', false),
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Brise', false),
  ('30000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'Ancien', true);
insert into card_customizations (organization_id, player_id, selected_badges) values
  ('00000000-0000-0000-0000-00000000000a', '30000000-0000-0000-0000-000000000001', '{champion,lan}'),
  ('00000000-0000-0000-0000-00000000000a', '30000000-0000-0000-0000-000000000003', '{lan}');
insert into editions (id, organization_id, season_id, name, type, date) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a',
   '10000000-0000-0000-0000-000000000001', 'Tournoi de Noël', 'tournament', '2025-12-20'),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a',
   null, 'LAN du Ponant', 'external_lan', '2026-03-01');
insert into player_badges (organization_id, player_id, kind, edition_id, count) values
  ('00000000-0000-0000-0000-00000000000a', '30000000-0000-0000-0000-000000000001', 'champion',
   '20000000-0000-0000-0000-000000000001', 1),
  ('00000000-0000-0000-0000-00000000000a', '30000000-0000-0000-0000-000000000001', 'lan',
   '20000000-0000-0000-0000-000000000002', 1);

-- ── Un visiteur ──────────────────────────────────────────────────────────────
set local role anon;
select results_eq(
  $$ select selected_badges from player_card_view
     where player_id = '30000000-0000-0000-0000-000000000001' $$,
  $$ values ('{champion,lan}'::text[]) $$,
  'il lit les badges choisis');
select results_eq(
  $$ select selected_badges from player_card_view
     where player_id = '30000000-0000-0000-0000-000000000002' $$,
  $$ values ('{}'::text[]) $$,
  'un joueur qui n''a rien choisi a une liste vide');
select is_empty(
  $$ select selected_badges from card_customizations
     where player_id = '30000000-0000-0000-0000-000000000003' $$,
  'les choix d''un joueur archivé ne sont plus publics');
select results_eq(
  $$ select kind, season_id from player_badges_view
     where player_id = '30000000-0000-0000-0000-000000000001' order by kind $$,
  $$ values ('champion'::text, '10000000-0000-0000-0000-000000000001'::uuid),
            ('lan'::text, null::uuid) $$,
  'chaque badge dit sa saison ; hors saison, aucune');
select throws_ok(
  $$ update card_customizations set selected_badges = '{winner}' $$,
  '42501', null, 'il ne choisit pas pour un autre');
select throws_ok(
  $$ select riot_accounts from card_customizations $$,
  '42501', null, 'les comptes Riot restent privés');

-- ── Connecté ─────────────────────────────────────────────────────────────────
set local role authenticated;
select is(
  (select selected_badges from player_card_view
   where player_id = '30000000-0000-0000-0000-000000000001'),
  '{champion,lan}'::text[], 'un utilisateur connecté lit les badges choisis');
select throws_ok(
  $$ update card_customizations set selected_badges = '{winner}' $$,
  '42501', null, 'il n''en choisit pas sans passer par le serveur');
reset role;

-- ── Contraintes ──────────────────────────────────────────────────────────────
select throws_ok(
  $$ update card_customizations set selected_badges = '{champion,lan,winner,podium}'
     where player_id = '30000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'quatre badges sont refusés');
select lives_ok(
  $$ update card_customizations set selected_badges = '{champion,lan,winner}'
     where player_id = '30000000-0000-0000-0000-000000000001' $$,
  'trois badges sont acceptés');

select * from finish();
rollback;
