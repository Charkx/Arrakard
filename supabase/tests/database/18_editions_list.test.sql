-- La liste des événements (ticket #102) : une ligne par édition, ce qu'elle
-- affiche et les faits dont son statut dépend, lisibles par tous, sans les
-- éditions archivées ni rien d'un brouillon.
begin;
select plan(11);

insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-arrakis', 'Arrakis'),
  ('00000000-0000-0000-0000-00000000000b', 'essai-repetition', 'Répétition');
insert into players (id, organization_id, nickname) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Zéphyr');
insert into editions (id, organization_id, name, type, date, archived_at) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Ligue', 'league_div1', '2026-10-03', null),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Tournoi', 'tournament', '2026-11-21', null),
  ('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', 'Brouillon', 'league_div2', '2026-12-18', null),
  ('20000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-00000000000a', 'Erreur', 'inhouse', '2026-12-19', now()),
  ('20000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-00000000000b', 'Essai', 'inhouse', '2026-12-20', null);
insert into editions (id, organization_id, name, type, date, subtitle, location, banner_pattern, streamed, closed_at, arrakis_won, event_mvp_player_id) values
  ('20000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-00000000000a', 'LAN', 'external_lan', '2026-07-11',
   'Déplacement', 'Port-Louis', 'city', true, '2026-07-12T10:00:00Z', true, '30000000-0000-0000-0000-000000000001');

-- La ligue : deux journées publiées, une troisième en brouillon, avec sa finale.
-- Le tournoi : une finale en deux manches publiées, saisies dans le désordre,
-- et une troisième manche en brouillon, qui changerait le vainqueur.
insert into matches (organization_id, edition_id, match_number, winner_team, duration_seconds, matchday, is_final, draft) values
  ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 1, 'Noxus', 1800, 1, false, false),
  ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 2, 'Zaun', 1800, 2, false, false),
  ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 3, 'Zaun', 1800, 3, true, true),
  ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002', 3, 'Demacia', 1800, null, true, false),
  ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002', 1, 'Ionia', 1800, null, false, false),
  ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002', 2, 'Targon', 1800, null, true, false),
  ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002', 4, 'Targon', 1800, null, true, true),
  ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000003', 1, 'Piltover', 1800, 1, true, true);

select has_view('public', 'editions_view', 'vue de la liste des événements');
select ok(
  not has_table_privilege('anon', 'editions_view', 'INSERT, UPDATE, DELETE')
    and not has_table_privilege('authenticated', 'editions_view', 'INSERT, UPDATE, DELETE'),
  'personne n''y écrit');
select ok(
  (select coalesce('security_invoker=true' = any (reloptions), false) from pg_class where oid = 'editions_view'::regclass),
  'la vue lit avec les droits de celui qui l''interroge');

set local role anon;
select results_eq(
  $$ select name from editions_view
     where organization_id = '00000000-0000-0000-0000-00000000000a' order by name $$,
  $$ values ('Brouillon'), ('LAN'), ('Ligue'), ('Tournoi') $$,
  'un visiteur lit une ligne par édition de l''organisation, sans l''archivée');
select results_eq(
  $$ select type, date, subtitle, location, banner_pattern, streamed, closed_at, arrakis_won, event_mvp_nickname
     from editions_view where edition_id = '20000000-0000-0000-0000-000000000006' $$,
  $$ values ('external_lan', '2026-07-11'::date, 'Déplacement', 'Port-Louis', 'city', true,
             '2026-07-12T10:00:00Z'::timestamptz, true, 'Zéphyr') $$,
  'chaque ligne porte ce que la page affiche');
select results_eq(
  $$ select has_published_results, has_published_final, final_games, last_matchday
     from editions_view where edition_id = '20000000-0000-0000-0000-000000000006' $$,
  $$ values (false, false, '[]'::jsonb, null::int) $$,
  'une édition sans match n''a ni résultat, ni finale, ni journée');
select results_eq(
  $$ select has_published_results, has_published_final, final_games, last_matchday
     from editions_view where edition_id = '20000000-0000-0000-0000-000000000001' $$,
  $$ values (true, false, '[]'::jsonb, 2) $$,
  'la dernière journée est la dernière publiée, et une finale en brouillon ne se voit pas');
select results_eq(
  $$ select has_published_final, final_games
     from editions_view where edition_id = '20000000-0000-0000-0000-000000000002' $$,
  $$ values (true, '[{"match_number": 2, "winner_team": "Targon"}, {"match_number": 3, "winner_team": "Demacia"}]'::jsonb) $$,
  'la finale donne ses seules manches publiées, chacune avec son gagnant');
select results_eq(
  $$ select has_published_results, has_published_final, final_games, last_matchday
     from editions_view where edition_id = '20000000-0000-0000-0000-000000000003' $$,
  $$ values (false, false, '[]'::jsonb, null::int) $$,
  'une édition qui n''a que des brouillons n''en laisse rien voir');

set local role authenticated;
select is(
  (select count(*)::int from editions_view where organization_id = '00000000-0000-0000-0000-00000000000a'), 4,
  'un connecté la lit aussi');
select results_eq(
  $$ select has_published_results, final_games
     from editions_view where edition_id = '20000000-0000-0000-0000-000000000003' $$,
  $$ values (false, '[]'::jsonb) $$,
  'et ne voit pas plus les brouillons');

select * from finish();
rollback;
