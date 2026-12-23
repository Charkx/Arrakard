import { inMemoryCommandHarness } from '#support/application/in-memory-harness.ts';
import { describeDeleteMatchContract } from '#support/application/delete-match-contract.ts';

describeDeleteMatchContract('en mémoire', inMemoryCommandHarness);
