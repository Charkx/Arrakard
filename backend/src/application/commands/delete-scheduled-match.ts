import { CommandRejected, type Command } from '../command.ts';
import { checkVersion } from '../edition-checks.ts';
import { findScheduledMatch, type ScheduledMatchAtVersion } from '../scheduled-matches.ts';

export type DeleteScheduledMatchInput = ScheduledMatchAtVersion;

/** `version` est la nouvelle. */
export type DeleteScheduledMatchOutcome = ScheduledMatchAtVersion;

/**
 * Supprime un match à venir, même dans une saison clôturée : il n'a pas d'effet sur les
 * notes. Déjà joué, il reste : il donne sa journée au match publié, et le retour prendrait
 * sa place (ADR 0062). Un forfait compte au classement de ligue : celui d'une saison clôturée
 * reste aussi (ADR 0064).
 */
export const deleteScheduledMatch: Command<DeleteScheduledMatchInput, DeleteScheduledMatchOutcome> =
  {
    name: 'deleteScheduledMatch',
    async run(repositories, { organizationId }, input) {
      const { editionId, scheduledMatchId, version } = input;
      const edition = await repositories.editions.find(organizationId, editionId);
      if (!edition) throw new CommandRejected('not_found', `Édition ${editionId} introuvable.`);
      checkVersion(edition.version, version);
      const { played, ruling } = await findScheduledMatch(repositories, organizationId, input);
      if (played) {
        throw new CommandRejected(
          'conflict',
          'Ce match a été joué : il donne sa journée au match publié. Corrigez-le au besoin.',
        );
      }
      if (edition.seasonClosed && ruling?.kind === 'forfeit') {
        throw new CommandRejected(
          'season_closed',
          'La saison de cette édition est clôturée : ce forfait compte à son classement.',
        );
      }
      const newVersion = await repositories.scheduledMatches.remove(
        organizationId,
        editionId,
        scheduledMatchId,
        version,
      );
      return { editionId, scheduledMatchId, version: newVersion };
    },
  };
