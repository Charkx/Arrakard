-- La liste des événements : ce que la page Événements lit (ticket #102).
--
-- Une ligne par édition. Le statut n'y est pas : il dépend du jour, la page le
-- déduit par la règle du domaine (`editionStatus`, ADR 0027), à partir de la
-- date, de la clôture et des résultats publiés.
--
-- Le vainqueur n'y est pas non plus : la vue donne les manches publiées de la
-- finale (`final_games`), et la page applique la règle du domaine
-- (`editionWinner`). Un événement externe n'a pas de match : sa victoire est
-- celle que l'admin déclare (`arrakis_won`).
--
-- security_invoker : la vue lit avec les droits de celui qui l'interroge. Ils
-- cachent déjà les brouillons (ADR 0028) et les éditions archivées (ADR 0035).

create view editions_view with (security_invoker = true) as
select
  e.organization_id,
  e.id as edition_id,
  e.name,
  e.type,
  e.date,
  e.subtitle,
  e.location,
  e.banner_pattern,
  e.streamed,
  e.closed_at,
  coalesce(m.has_results, false) as has_published_results,
  coalesce(m.has_final, false) as has_published_final,
  coalesce(m.final_games, '[]'::jsonb) as final_games,
  e.arrakis_won,
  mvp.nickname as event_mvp_nickname,
  m.last_matchday
from editions e
left join players mvp on mvp.organization_id = e.organization_id and mvp.id = e.event_mvp_player_id
left join lateral (
  select
    count(*) > 0 as has_results,
    bool_or(x.is_final) as has_final,
    jsonb_agg(
      jsonb_build_object('match_number', x.match_number, 'winner_team', x.winner_team)
      order by x.match_number
    ) filter (where x.is_final) as final_games,
    max(x.matchday) as last_matchday
  from matches x
  where x.organization_id = e.organization_id and x.edition_id = e.id
) m on true;

revoke all on editions_view from anon, authenticated;
grant select on editions_view to anon, authenticated;
