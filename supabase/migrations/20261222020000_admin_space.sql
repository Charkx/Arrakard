-- Ce que l'espace admin en onglets lit en plus (ticket #104, plan de la
-- maquette V2, P25).
--
-- La carte « Prochain événement » montre la capacité et les inscrits d'une
-- édition : `admin_editions` les rend, à la fin de ses colonnes. Les inscrits
-- se lisent déjà en public ; les compter ici évite une lecture de plus.
--
-- L'onglet « 1. Saisie des résultats » liste les matchs en brouillon d'une
-- édition, que le public ne voit pas (ADR 0028) : une fonction aux droits de
-- son propriétaire, réservée aux admins de l'organisation, comme
-- `admin_editions` (ADR 0031).

-- Le type rendu change : la fonction se recrée, avec les mêmes droits.
drop function admin_editions(uuid);

create function admin_editions(org uuid)
returns table (
  edition_id    uuid,
  name          text,
  type          text,
  date          date,
  season_id     uuid,
  season_name   text,
  season_status text,
  closed_at     timestamptz,
  has_published_results boolean,
  has_published_final   boolean,
  draft_count   int,
  capacity      int,
  registration_count int
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_org_admin(org) then
    raise exception 'Réservé aux admins de l’organisation.' using errcode = '42501';
  end if;
  return query
  select
    e.id, e.name, e.type, e.date, e.season_id, s.name, s.status, e.closed_at,
    coalesce(m.published, false), coalesce(m.published_final, false), coalesce(m.drafts, 0),
    e.capacity,
    (select count(*)::int from public.registrations r where r.edition_id = e.id)
  from public.editions e
  left join public.seasons s on s.id = e.season_id
  left join lateral (
    select
      bool_or(not x.draft) as published,
      bool_or(not x.draft and x.is_final) as published_final,
      (count(*) filter (where x.draft))::int as drafts
    from public.matches x
    where x.edition_id = e.id
  ) m on true
  where e.organization_id = org and e.archived_at is null;
end;
$$;

revoke execute on function admin_editions(uuid) from public, anon;
grant execute on function admin_editions(uuid) to authenticated;

-- Les matchs en brouillon d'une édition, par numéro : leurs deux équipes
-- (côtés A et B de la feuille de match), le vainqueur, et la finale.
create function admin_draft_matches(org uuid, edition uuid)
returns table (
  match_number int,
  matchday     int,
  is_final     boolean,
  team_a       text,
  team_b       text,
  winner_team  text
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_org_admin(org) then
    raise exception 'Réservé aux admins de l’organisation.' using errcode = '42501';
  end if;
  return query
  select
    m.match_number, m.matchday, m.is_final,
    (select min(p.team) from public.performances p where p.match_id = m.id and p.side = 'A'),
    (select min(p.team) from public.performances p where p.match_id = m.id and p.side = 'B'),
    m.winner_team
  from public.matches m
  where m.organization_id = org and m.edition_id = edition and m.draft
  order by m.match_number;
end;
$$;

revoke execute on function admin_draft_matches(uuid, uuid) from public, anon;
grant execute on function admin_draft_matches(uuid, uuid) to authenticated;
