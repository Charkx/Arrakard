-- Les publications des éditions de la v1 (ADR 0012, ticket #54).
--
-- La migration en crée une par édition, ou par journée. La v1 ne disait pas qui
-- avait saisi un résultat : ces publications n'ont pas d'auteur. Celles de la
-- v2 en ont toujours un, écrit par la commande.
alter table publications alter column published_by drop not null;
