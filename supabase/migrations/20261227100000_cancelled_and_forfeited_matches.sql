-- Un match à venir annulé, ou perdu par forfait (ADR 0064, ticket #166). Sans l'un ni l'autre,
-- il reste à jouer. Le forfait ne compte qu'au classement de ligue, calculé à l'affichage :
-- aucune projection ne change.
alter table scheduled_matches
  add column cancelled boolean not null default false,
  -- L'équipe forfait, une des deux ; l'autre gagne.
  add column forfeit_team_id uuid,
  add constraint scheduled_matches_forfeit_team
    check (forfeit_team_id is null or forfeit_team_id in (team_a_id, team_b_id)),
  add constraint scheduled_matches_one_ruling
    check (not (cancelled and forfeit_team_id is not null));

-- La même vue, avec ces deux colonnes à la fin. Elle garde ses droits.
create or replace view scheduled_matches_view with (security_invoker = true) as
select
  s.organization_id,
  s.id as scheduled_match_id,
  s.edition_id,
  s.matchday,
  s.starts_at,
  s.team_a_id,
  a.tag as team_a_tag,
  a.name as team_a_name,
  s.team_b_id,
  b.tag as team_b_tag,
  b.name as team_b_name,
  exists (select 1 from scheduled_match_results r where r.scheduled_match_id = s.id) as played,
  s.cancelled,
  s.forfeit_team_id
from scheduled_matches s
join editions e on e.id = s.edition_id and e.type in ('league_div1', 'league_div2')
join teams a on a.id = s.team_a_id
join teams b on b.id = s.team_b_id;
