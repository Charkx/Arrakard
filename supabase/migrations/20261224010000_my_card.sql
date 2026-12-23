-- « Ma carte » : la carte liée au compte Discord de l'utilisateur connecté
-- (ticket #111, ADR 0053).
--
-- Le lien entre un compte et une carte est privé (ADR 0034) : la fonction le lit
-- avec les droits de son propriétaire. Elle ne reçoit que l'organisation, et
-- reconnaît l'appelant elle-même : personne ne peut demander la carte d'un autre.
-- Elle ne rend pas le compte Discord. Un profil fusionné ou archivé n'est plus
-- une carte ; sans note dans la saison active, la note et le palier sont nuls.
create function my_card(org uuid)
returns table (player_id uuid, nickname text, rating int, tier text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nickname, r.rating, r.tier
  from public.players p
  left join public.seasons s on s.organization_id = p.organization_id and s.status = 'open'
  left join public.player_season_ratings r on r.season_id = s.id and r.player_id = p.id
  where p.organization_id = org
    and p.discord_user_id = public.auth_discord_user_id()
    and p.merged_into is null
    and not p.archived;
$$;

revoke execute on function my_card(uuid) from public, anon;
grant execute on function my_card(uuid) to authenticated;
