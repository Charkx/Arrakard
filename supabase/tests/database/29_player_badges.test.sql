-- Les badges des joueurs (ADR 0061, ticket #117) : une projection publique, écrite par le
-- seul recalcul, dont la vue ne montre rien d'une édition archivée.
begin;
select plan(14);

select has_table('public', 'player_badges', 'badges des joueurs');
select has_view('public', 'player_badges_view', 'vue de l''onglet Trophées');

-- ── Données ──────────────────────────────────────────────────────────────────
insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-badges', 'Arrakis');
insert into players (id, organization_id, nickname) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Zéphyr');
insert into editions (id, organization_id, name, type, date, archived_at) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a',
   'IH #9', 'inhouse', '2026-11-20', null),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a',
   'LAN à venir', 'external_lan', current_date + 30, null),
  ('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a',
   'LAN archivée', 'external_lan', '2026-03-01', now());
insert into player_badges (organization_id, player_id, kind, edition_id, count)
select '00000000-0000-0000-0000-00000000000a', '30000000-0000-0000-0000-000000000001', b.kind, b.edition_id, b.count
from (values
  ('flawless', '20000000-0000-0000-0000-000000000001'::uuid, 2),
  ('lan', '20000000-0000-0000-0000-000000000002'::uuid, 1),
  ('lan', '20000000-0000-0000-0000-000000000003'::uuid, 1)
) as b (kind, edition_id, count);

-- ── Contraintes ──────────────────────────────────────────────────────────────
select throws_ok(
  $$ insert into player_badges select * from player_badges where kind = 'flawless'
       and player_id = '30000000-0000-0000-0000-000000000001' $$,
  '23505', null, 'un badge n''a qu''une ligne par joueur et par édition');
select throws_ok(
  $$ update player_badges set kind = 'seasonMvp'
     where player_id = '30000000-0000-0000-0000-000000000001' and kind = 'flawless' $$,
  '23514', null, 'un badge inconnu est refusé');
select throws_ok(
  $$ update player_badges set count = 0
     where player_id = '30000000-0000-0000-0000-000000000001' and kind = 'flawless' $$,
  '23514', null, 'un badge est gagné une fois au moins');

-- ── Visiteur ─────────────────────────────────────────────────────────────────
set local role anon;
select results_eq(
  $$ select kind, count, edition_name, edition_date from player_badges_view
     where player_id = '30000000-0000-0000-0000-000000000001' order by kind $$,
  $$ values ('flawless', 2, 'IH #9', '2026-11-20'::date),
            ('lan', 1, 'LAN à venir', current_date + 30) $$,
  'un visiteur lit un badge et son origine, sans l''édition archivée');
select throws_ok($$ insert into player_badges select * from player_badges $$, '42501', null,
  'un visiteur n''écrit pas de badge');
select throws_ok($$ update player_badges set count = 9 $$, '42501', null, 'ne les modifie pas');
select throws_ok($$ delete from player_badges $$, '42501', null, 'ni ne les efface');
reset role;

-- ── Connecté ─────────────────────────────────────────────────────────────────
set local role authenticated;
select is((select count(*)::int from player_badges_view where player_id = '30000000-0000-0000-0000-000000000001'), 2,
  'un utilisateur connecté lit les badges');
select throws_ok($$ insert into player_badges select * from player_badges $$, '42501', null,
  'personne n''écrit un badge directement');
reset role;

-- ── Faits du statut ──────────────────────────────────────────────────────────
select results_eq(
  $$ select edition_type, closed_at is null, has_published_results, has_published_final
     from player_badges_view where edition_id = '20000000-0000-0000-0000-000000000002' $$,
  $$ values ('external_lan', true, false, false) $$,
  'une édition à venir garde ses badges, avec les faits de son statut : le site les écarte');
insert into matches (organization_id, edition_id, match_number, winner_team, duration_seconds, draft, is_final) values
  ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 1, 'IH1', 1800, false, false),
  ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 2, 'IH1', 1800, true, true);
select results_eq(
  $$ select has_published_results, has_published_final
     from player_badges_view where edition_id = '20000000-0000-0000-0000-000000000001' $$,
  $$ values (true, false) $$,
  'un match publié compte, une finale en brouillon non');

-- ── Suppression ──────────────────────────────────────────────────────────────
delete from editions where id = '20000000-0000-0000-0000-000000000001';
select is((select count(*)::int from player_badges where edition_id = '20000000-0000-0000-0000-000000000001'), 0,
  'un badge disparaît avec son édition');

select * from finish();
rollback;
