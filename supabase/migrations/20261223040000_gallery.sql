-- La galerie : ce que la page Joueurs lit (cas d'usage V6, ticket #101).
--
-- Le classement (`leaderboard_view`), avec les alias de chaque joueur pour la
-- recherche. Un profil fusionné n'est plus qu'un renvoi : il n'a pas de carte.
-- Les joueurs archivés restent marqués : la règle du domaine les écarte, comme
-- au classement.
--
-- security_invoker : la vue lit avec les droits de celui qui l'interroge.

create view gallery_view with (security_invoker = true) as
select
  l.*,
  array(
    select a.alias
    from player_aliases a
    where a.organization_id = l.organization_id and a.player_id = l.player_id
    order by a.alias
  ) as aliases
from leaderboard_view l
join players p on p.organization_id = l.organization_id and p.id = l.player_id
where p.merged_into is null;

revoke all on gallery_view from anon, authenticated;
grant select on gallery_view to anon, authenticated;
