-- Le logo d'une équipe (ticket #288, ADR 0079).
--
-- L'image est dans le stockage (ADR 0015) ; `logo_file` n'en garde que le nom : l'équipe,
-- l'empreinte de l'image et son type. Facultatif : sans lui, l'écu montre le tag.
-- `logo_url` garde l'image de la v1, encodée dans la base, jusqu'à la reprise
-- (`tools/migrate-v1`, commande `logos`) : rien d'autre ne la lit.
-- Les équipes se lisent déjà en public : la colonne aussi.
alter table teams
  add column logo_file text,
  add constraint teams_logo_file_format
    check (logo_file ~ ('^' || id::text || '/[0-9a-f]{32}\.(png|jpeg|webp)$'));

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
    values ('team-logos', 'team-logos', true, 524288,
            array['image/png', 'image/jpeg', 'image/webp'])
    on conflict (id) do nothing;
  end if;
end;
$$;
