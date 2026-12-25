-- Les badges des joueurs (ADR 0061, ticket #117) : une projection publique, écrite par le
-- seul recalcul, dont la vue cache les éditions à venir et les éditions archivées.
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
     where player_id = '30000000-0000-0000-0000-000000000001' $$,
  $$ values ('flawless', 2, 'IH #9', '2026-11-20'::date) $$,
  'un visiteur lit un badge et son origine, sans l''édition à venir ni l''archivée');
select throws_ok($$ insert into player_badges select * from player_badges $$, '42501', null,
  'un visiteur n''écrit pas de badge');
select throws_ok($$ update player_badges set count = 9 $$, '42501', null, 'ne les modifie pas');
select throws_ok($$ delete from player_badges $$, '42501', null, 'ni ne les efface');
reset role;

-- ── Connecté ─────────────────────────────────────────────────────────────────
set local role authenticated;
select is((select count(*)::int from player_badges_view where player_id = '30000000-0000-0000-0000-000000000001'), 1,
  'un utilisateur connecté lit les badges');
select throws_ok($$ insert into player_badges select * from player_badges $$, '42501', null,
  'personne n''écrit un badge directement');
reset role;

-- ── Édition à venir ──────────────────────────────────────────────────────────
update editions set date = (now() at time zone 'Europe/Paris')::date
where id = '20000000-0000-0000-0000-000000000002';
select is((select count(*)::int from player_badges_view where edition_id = '20000000-0000-0000-0000-000000000002'), 1,
  'le jour dit, ses badges paraissent sans recalcul');
update editions set date = current_date + 30, closed_at = now()
where id = '20000000-0000-0000-0000-000000000002';
select is((select count(*)::int from player_badges_view where edition_id = '20000000-0000-0000-0000-000000000002'), 1,
  'une édition clôturée avant sa date n''est plus à venir');

-- ── Suppression ──────────────────────────────────────────────────────────────
delete from editions where id = '20000000-0000-0000-0000-000000000001';
select is((select count(*)::int from player_badges where edition_id = '20000000-0000-0000-0000-000000000001'), 0,
  'un badge disparaît avec son édition');

select * from finish();
rollback;
