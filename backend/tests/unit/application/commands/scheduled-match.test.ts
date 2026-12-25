import { inMemoryCommandHarness } from '#support/application/in-memory-harness.ts';
import { describeScheduledMatchContract } from '#support/application/scheduled-match-contract.ts';

describeScheduledMatchContract('en mémoire', inMemoryCommandHarness);
