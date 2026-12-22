import type { EditionRepository } from './editions.ts';
import type { IdentityRepository, MembershipRepository } from './memberships.ts';
import type { SeasonRepository } from './seasons.ts';
import type { PlayerRepository } from './players.ts';
import type { TeamRepository } from './teams.ts';
import { recomputeProjections, type RecomputePorts } from './recompute.ts';

/** L'utilisateur qui exécute une commande, et l'organisation où il agit. */
export interface Actor {
  readonly userId: string;
  readonly organizationId: string;
}

/** Donne l'heure : date d'une clôture (ADR 0013), date du journal. */
export interface Clock {
  now(): Date;
}

/** Une ligne du journal des commandes (ADR 0009). */
export interface CommandLogEntry {
  readonly organizationId: string;
  readonly command: string;
  readonly actorUserId: string;
  readonly input: unknown;
  readonly outcome: unknown;
  readonly createdAt: string;
}

/** Ajoute une ligne au journal des commandes, en ajout seul (ADR 0009). */
export interface CommandLog {
  append(entry: CommandLogEntry): Promise<void>;
}

/** Les entrepôts des faits qu'une commande modifie. Pas les projections : seul le recalcul les écrit. */
export interface Repositories {
  readonly editions: EditionRepository;
  readonly seasons: SeasonRepository;
  readonly teams: TeamRepository;
  readonly players: PlayerRepository;
}

/** Tout ce qu'une transaction donne : les entrepôts, les adhésions, le journal et le recalcul. */
export interface TransactionPorts extends Repositories, RecomputePorts {
  readonly memberships: MembershipRepository;
  readonly identities: IdentityRepository;
  readonly commandLog: CommandLog;
}

/**
 * Ouvre une transaction pour une organisation, avec son verrou (ADR 0009) :
 * tout ce que `work` écrit est validé ensemble, ou annulé si elle échoue.
 */
export interface UnitOfWork {
  run<T>(organizationId: string, work: (ports: TransactionPorts) => Promise<T>): Promise<T>;
}

/** Ce dont `executeCommand` a besoin. */
export interface CommandServices {
  readonly unitOfWork: UnitOfWork;
  readonly clock: Clock;
}

/** Ce que la commande sait de son exécution. */
export interface CommandContext {
  readonly organizationId: string;
  /** L'utilisateur qui exécute la commande. */
  readonly actorUserId: string;
  /** L'heure de la commande, en ISO, la même pour tout ce qu'elle écrit. */
  readonly now: string;
}

/**
 * Une commande : un nom métier (ADR 0005) et ce qu'elle fait de son entrée,
 * déjà validée. Ce qu'elle rend est son résultat, recopié au journal.
 */
export interface Command<Input, Outcome> {
  readonly name: string;
  run(repositories: Repositories, context: CommandContext, input: Input): Promise<Outcome>;
}

/**
 * Pourquoi une commande est refusée. L'adaptateur HTTP en tire son code (403,
 * 404, 409). `stale_version` : l'édition a changé depuis la lecture de
 * l'admin (version périmée), qui doit la relire ; `conflict` : une règle
 * métier refuse la commande ; `already_done` : ce que la commande demande est déjà fait ;
 * `nothing_to_publish` : l'édition n'a aucun brouillon ; `season_closed` : la
 * saison (celle de l'édition, ou la saison visée) est clôturée (ADR 0014).
 */
export type RejectionReason =
  | 'forbidden'
  | 'not_found'
  | 'stale_version'
  | 'conflict'
  | 'already_done'
  | 'nothing_to_publish'
  | 'season_closed';

/** Une commande refusée pour une raison métier. Rien n'est écrit. */
export class CommandRejected extends Error {
  constructor(
    readonly reason: RejectionReason,
    message: string,
  ) {
    super(message);
    this.name = 'CommandRejected';
  }
}

/**
 * Le seul chemin d'une commande (ADR 0023), dans une seule transaction :
 * autorisation, commande, journal, recalcul. Une erreur annule tout.
 */
export function executeCommand<Input, Outcome>(
  { unitOfWork, clock }: CommandServices,
  actor: Actor,
  command: Command<Input, Outcome>,
  input: Input,
): Promise<Outcome> {
  const { organizationId, userId } = actor;
  return unitOfWork.run(organizationId, async (ports) => {
    if (!(await ports.memberships.isAdmin(organizationId, userId))) {
      throw new CommandRejected('forbidden', 'Seul un admin de l’organisation peut le faire.');
    }
    const now = clock.now().toISOString();
    const outcome = await command.run(ports, { organizationId, actorUserId: userId, now }, input);
    await ports.commandLog.append({
      organizationId,
      command: command.name,
      actorUserId: userId,
      input,
      outcome,
      createdAt: now,
    });
    await recomputeProjections(ports, organizationId);
    return outcome;
  });
}
