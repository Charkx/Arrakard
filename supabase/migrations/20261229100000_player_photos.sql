-- La photo Discord des joueurs (ticket #283, ADR 0075).
--
-- L'adresse d'une photo chez Discord contient l'identifiant du compte, qui est privé
-- (ADR 0034). Le serveur copie donc l'image dans le stockage, sous un nom tiré au hasard. Le
-- public ne lit que ce nom, par une fonction ; ces deux tables ne se lisent pas sans le serveur.

-- ─── Ce qu'on garde d'une photo, par compte Discord ─────────────────────────
-- Par compte et non par joueur : la photo suit la personne quand deux profils fusionnent ou
-- quand un admin lie le compte à une autre carte. Ni fait de jeu, ni projection.
create table discord_photos (
  organization_id uuid not null references organizations (id) on delete cascade,
  discord_user_id text not null,
  -- Le nom de l'image dans le stockage.
  file            text unique check (file ~ '^[0-9a-f-]{36}\.webp$'),
  -- L'empreinte que Discord donne à la photo : la même, rien à recopier.
  avatar_hash     text,
  -- Le joueur a retiré sa photo : aucune connexion ne la ramène.
  withdrawn       boolean not null default false,
  primary key (organization_id, discord_user_id),
  check ((file is null) = (avatar_hash is null)),
  check (not withdrawn or file is null)
);

alter table discord_photos enable row level security;
revoke all on discord_photos from anon, authenticated;

-- ─── Les images à supprimer ─────────────────────────────────────────────────
-- Une image n'est supprimée du stockage qu'après la transaction qui la retire. Son nom reste
-- ici jusque-là : si le stockage ne répond pas, le passage suivant réessaie.
create table photo_deletions (
  organization_id uuid not null references organizations (id) on delete cascade,
  file            text not null,
  delete_from     timestamptz not null,
  primary key (organization_id, file)
);

alter table photo_deletions enable row level security;
revoke all on photo_deletions from anon, authenticated;

-- ─── Ce que le public lit ───────────────────────────────────────────────────
-- Une fonction, comme `my_card` : elle passe par le lien privé entre un joueur et son compte, et
-- ne rend ni l'un ni l'empreinte. Aucune photo pour un profil fusionné ou archivé.
create function player_photos(org uuid)
returns table (player_id uuid, file text)
language sql stable security definer set search_path = '' as $$
  select p.id, ph.file
  from public.discord_photos ph
  join public.players p
    on p.organization_id = ph.organization_id and p.discord_user_id = ph.discord_user_id
  where ph.organization_id = org
    and ph.file is not null
    and p.merged_into is null
    and not p.archived
  order by p.id;
$$;

revoke execute on function player_photos(uuid) from public;
grant execute on function player_photos(uuid) to anon, authenticated;

-- ─── L'espace de stockage ───────────────────────────────────────────────────
-- Public : une image se lit par son adresse, sans connexion. Aucune règle sur
-- `storage.objects` : sans la clé du serveur, on ne peut ni lister, ni déposer, ni supprimer.
-- La base locale et la CI démarrent sans le service de stockage, donc parfois sans ces colonnes.
do $$
begin
  if (select count(*) from pg_attribute
      where attrelid = to_regclass('storage.buckets') and not attisdropped
        and attname in ('public', 'file_size_limit', 'allowed_mime_types')) = 3 then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('player-photos', 'player-photos', true, 524288, array['image/webp'])
    on conflict (id) do nothing;
  end if;
end;
$$;
