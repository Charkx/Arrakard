-- La page d'une équipe (cas d'usage V5, ticket #106) : ses matchs, un par ligne.
--
-- Un match nomme ses équipes par un texte : le tag ou le nom, sans égard à la casse
-- ni aux espaces autour (`teamKey` du domaine). Un tag est unique dans l'organisation,
-- un nom non : le tag passe d'abord, puis l'équipe de ce nom qui n'est pas archivée,
-- comme `permanentTeam` sur le site.
-- Seules une ligue et un tournoi opposent des équipes permanentes (`teamsAreRosters`).
create view team_matches_view with (security_invoker = true) as
with sides as (
  select f.organization_id, f.match_id, f.side, min(f.team) as team
  from performances f
  group by f.organization_id, f.match_id, f.side
)
select
  m.organization_id,
  t.id as team_id,
  m.id as match_id,
  m.match_number,
  m.matchday,
  m.is_final,
  m.winner_team,
  mvp.nickname as mvp_nickname,
  e.id as edition_id,
  e.name as edition_name,
  e.date as edition_date,
  e.season_id,
  a.team as team_a,
  b.team as team_b,
  lower(btrim(m.winner_team)) = lower(btrim(own.team)) as won
from sides own
join matches m on m.id = own.match_id and not m.draft
join editions e on e.id = m.edition_id
  and e.archived_at is null
  and e.type in ('league_div1', 'league_div2', 'tournament')
join sides a on a.match_id = m.id and a.side = 'A'
join sides b on b.match_id = m.id and b.side = 'B'
join lateral (
  select x.id
  from teams x
  where x.organization_id = m.organization_id
    and lower(btrim(own.team)) in (lower(x.tag), lower(btrim(x.name)))
  order by lower(x.tag) = lower(btrim(own.team)) desc, x.archived_at is not null, x.id
  limit 1
) t on true
left join players mvp on mvp.id = m.mvp_player_id;

-- Supabase accorde tout par défaut à une nouvelle vue : on repart de zéro,
-- puis on n'ouvre que la lecture.
revoke all on team_matches_view from anon, authenticated;
grant select on team_matches_view to anon, authenticated;
