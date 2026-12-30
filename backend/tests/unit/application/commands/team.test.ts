import { inMemoryCommandHarness } from '#support/application/in-memory-harness.ts';
import { describeRenameTeamContract } from '#support/application/rename-team-contract.ts';
import { describeTeamContract } from '#support/application/team-contract.ts';
import { describeTeamLogoContract } from '#support/application/team-logo-contract.ts';

describeTeamContract('en mémoire', inMemoryCommandHarness);
describeRenameTeamContract('en mémoire', inMemoryCommandHarness);
describeTeamLogoContract('en mémoire', inMemoryCommandHarness);
