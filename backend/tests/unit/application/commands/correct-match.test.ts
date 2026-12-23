import { inMemoryCommandHarness } from '#support/application/in-memory-harness.ts';
import { describeCorrectMatchContract } from '#support/application/correct-match-contract.ts';

describeCorrectMatchContract('en mémoire', inMemoryCommandHarness);
