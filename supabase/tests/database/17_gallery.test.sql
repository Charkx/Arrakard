-- La galerie (ticket #101) : les joueurs de la saison et leurs alias, lisibles
-- par tous comme les autres vues, sans les profils fusionnés.
begin;
select plan(7);

insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-arrakis', 'Arrakis');
insert into seasons (id, organization_id, name, year, status) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Saison 3', 2026, 'open');
insert into teams (id, organization_id, tag, name) values
  ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'NOX', 'Noxus');
insert into players (id, organization_id, nickname) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Zéphyr'),
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Brise'),
  ('30000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'Brize');
insert into team_memberships (organization_id, player_id, team_id, status, joined_on) values
  ('00000000-0000-0000-0000-00000000000a', '30000000-0000-0000-0000-000000000001',
   '60000000-0000-0000-0000-000000000001', 'starter', '2026-10-01');
insert into player_aliases (organization_id, player_id, alias) values
  ('00000000-0000-0000-0000-00000000000a', '30000000-0000-0000-0000-000000000001', 'zeph'),
  ('00000000-0000-0000-0000-00000000000a', '30000000-0000-0000-0000-000000000001', 'nox zephyr');
-- Les trois ont une note de saison, même Brize, que l'on fusionne ensuite :
-- la vue l'écarte sans attendre le recalcul des notes.
insert into player_season_ratings (
  organization_id, season_id, player_id, dominant_role, rating, impact, consistency, clutch, tier,
  games, wins, losses, winrate, kda, kills, deaths, assists, avg_gold, avg_gpm, recent_form, breakdown
)
select organization_id, '10000000-0000-0000-0000-000000000001', id, 'MID', 78, 80, 75, 70, 'silver',
       1, 1, 0, 100, 3.8, 4, 2, 5, 11000, 380, 'up', '{}'
from players where organization_id = '00000000-0000-0000-0000-00000000000a';
update players set merged_into = '30000000-0000-0000-0000-000000000002'
  where id = '30000000-0000-0000-0000-000000000003';

select has_view('public', 'gallery_view', 'vue de la galerie');
select ok(
  not has_table_privilege('anon', 'gallery_view', 'INSERT, UPDATE, DELETE')
    and not has_table_privilege('authenticated', 'gallery_view', 'INSERT, UPDATE, DELETE'),
  'personne n''y écrit');
select ok(
  (select coalesce('security_invoker=true' = any (reloptions), false) from pg_class where oid = 'gallery_view'::regclass),
  'la vue lit avec les droits de celui qui l''interroge');

set local role anon;
select results_eq(
  $$ select nickname from gallery_view
     where organization_id = '00000000-0000-0000-0000-00000000000a' order by nickname $$,
  $$ values ('Brise'), ('Zéphyr') $$,
  'un visiteur lit les joueurs de la saison, sans le profil fusionné');
select results_eq(
  $$ select nickname, aliases from gallery_view
     where organization_id = '00000000-0000-0000-0000-00000000000a' order by nickname $$,
  $$ values ('Brise', '{}'::text[]), ('Zéphyr', array['nox zephyr', 'zeph']) $$,
  'chaque joueur vient avec ses alias, ou une liste vide');
select results_eq(
  $$ select season_id, dominant_role, team_tag, rating, tier, games, archived from gallery_view
     where player_id = '30000000-0000-0000-0000-000000000001' $$,
  $$ values ('10000000-0000-0000-0000-000000000001'::uuid, 'MID', 'NOX', 78, 'silver', 1, false) $$,
  'un visiteur lit ce que montre une carte : la note, le palier, le rôle et l''équipe actuelle');
set local role authenticated;
select is(
  (select count(*)::int from gallery_view where organization_id = '00000000-0000-0000-0000-00000000000a'), 2,
  'un connecté la lit aussi');

select * from finish();
rollback;
