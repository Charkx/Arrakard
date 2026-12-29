-- L'or des joueurs dans les matchs d'une édition (ticket #282).
begin;
select plan(2);

insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-arrakis', 'Arrakis');
insert into players (id, organization_id, nickname) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Essai A'),
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Essai B');
insert into editions (id, organization_id, name, type, date) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'LAN', 'lan', '2026-12-13');
insert into matches (id, organization_id, edition_id, match_number, winner_team, duration_seconds, draft) values
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 1, 'Noxus', 1800, false),
  ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 2, 'Noxus', 1800, true);
insert into performances (organization_id, match_id, line, side, player_id, team, role, champion, result, kills, deaths, assists, gold)
select '00000000-0000-0000-0000-00000000000a', m.id, 0, x.side, x.player::uuid, x.team, 'TOP', 'Garen', x.result, 1, 2, 3, x.gold
from matches m
cross join (values
  ('A', '30000000-0000-0000-0000-000000000001', 'Noxus', 'win', 9200),
  ('B', '30000000-0000-0000-0000-000000000002', 'Ionia', 'loss', 8100)
) as x (side, player, team, result, gold)
where m.organization_id = '00000000-0000-0000-0000-00000000000a';

set local role anon;
select results_eq(
  $$ select match_number, side::text, gold from edition_matches_view
     where edition_id = '20000000-0000-0000-0000-000000000001' order by match_number, side $$,
  $$ values (1, 'A', 9200), (1, 'B', 8100) $$,
  'un visiteur lit l''or de chaque joueur, dans les matchs publiés seulement');
reset role;

select is(
  (select reloptions from pg_class where oid = 'edition_matches_view'::regclass),
  array['security_invoker=true'],
  'la vue garde les droits de celui qui la lit');

select * from finish();
rollback;
