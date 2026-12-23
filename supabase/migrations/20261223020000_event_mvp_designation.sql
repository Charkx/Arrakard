-- ════════════════════════════════════════════════════════════════════════════
-- La publication qui désigne le MVP de soirée (ADR 0048, ticket #145).
--
-- Une ligue se publie journée par journée : son MVP n'est que dans le récap de
-- la publication qui l'a désigné. Qui il est reste dans l'édition, qui n'en a
-- qu'un : la dernière publication qui en désigne un l'emporte.
-- ════════════════════════════════════════════════════════════════════════════

alter table publications add column designates_event_mvp boolean not null default false;

-- Les MVP déjà enregistrés viennent de la v1 : la dernière journée les désigne.
update publications p set designates_event_mvp = true
from editions e
where e.id = p.edition_id
  and e.event_mvp_player_id is not null
  and p.id = (
    select last.id from publications last
    where last.edition_id = p.edition_id
    order by last.published_at desc, last.id desc
    limit 1
  );

-- Les récaps déjà calculés montraient le MVP sur chaque journée. Le prochain
-- recalcul les corrigerait : on n'attend pas la prochaine commande.
update publication_recaps r set event_mvp_player_id = null
from publications p
where p.id = r.publication_id and not p.designates_event_mvp;
