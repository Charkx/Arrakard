-- Les champions des cartes de l'album (ticket #225) : le site les compte sur les matchs que
-- `player_matches_view` rend pour une saison. Rien n'est stocké (ADR 0003), donc rien à recalculer.
begin;
select plan(4);

-- ── Données ──────────────────────────────────────────────────────────────────
-- Zéphyr a joué Ornn dans la saison close, et Zyra dans la saison en cours.
insert into organizations (id, slug, name) values
  ('00000000-0000-0000-0000-00000000000a', 'essai-champions', 'Arrakis');
insert into seasons (id, organization_id, name, year, status) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Saison 2', 2025, 'closed'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', 'Saison 3', 2026, 'open');
insert into players (id, organization_id, nickname) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'Zéphyr');
insert into editions (id, organization_id, season_id, name, type, date) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a',
   '10000000-0000-0000-0000-000000000001', 'IH #1', 'inhouse', '2025-11-20'),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a',
   '10000000-0000-0000-0000-000000000002', 'IH #2', 'inhouse', '2026-11-20');
insert into matches (id, organization_id, edition_id, match_number, winner_team, duration_seconds, draft) values
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 1, 'ARK', 1800, false),
  ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000002', 1, 'ARK', 1800, false),
  -- Un brouillon de la saison close.
  ('40000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-000000000001', 2, 'ARK', 1800, true);
insert into performances (organization_id, match_id, line, side, player_id, team, role, champion, result, kills, deaths, assists, gold)
select '00000000-0000-0000-0000-00000000000a', m.id, 0, 'A', '30000000-0000-0000-0000-000000000001', 'ARK', 'TOP',
       case m.id when '40000000-0000-0000-0000-000000000001' then 'Ornn'
                 when '40000000-0000-0000-0000-000000000002' then 'Zyra'
                 else 'Gnar' end,
       'win', 3, 1, 4, 10000
from matches m where m.organization_id = '00000000-0000-0000-0000-00000000000a';

-- ── Visiteur ─────────────────────────────────────────────────────────────────
set local role anon;
select results_eq(
  $$ select champion from player_matches_view
     where season_id = '10000000-0000-0000-0000-000000000001' and player_id = '30000000-0000-0000-0000-000000000001' $$,
  array['Ornn'], 'un visiteur lit les champions de la saison close, sans la saison en cours ni les brouillons');
select results_eq(
  $$ select champion from player_matches_view
     where season_id = '10000000-0000-0000-0000-000000000002' and player_id = '30000000-0000-0000-0000-000000000001' $$,
  array['Zyra'], 'et ceux de la saison en cours à part');
reset role;

-- ── Correction d'un match de la saison close ─────────────────────────────────
update performances set champion = 'Sett' where match_id = '40000000-0000-0000-0000-000000000001';
set local role anon;
select results_eq(
  $$ select champion from player_matches_view
     where season_id = '10000000-0000-0000-0000-000000000001' and player_id = '30000000-0000-0000-0000-000000000001' $$,
  array['Sett'], 'une correction d''un match de la saison close se lit aussitôt');
reset role;

set local role authenticated;
select results_eq(
  $$ select champion from player_matches_view
     where season_id = '10000000-0000-0000-0000-000000000001' and player_id = '30000000-0000-0000-0000-000000000001' $$,
  array['Sett'], 'un joueur connecté lit la même chose');
reset role;

select * from finish();
rollback;
