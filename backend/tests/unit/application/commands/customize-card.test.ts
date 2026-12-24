import { inMemoryCommandHarness } from '#support/application/in-memory-harness.ts';
import { describeCustomizeCardContract } from '#support/application/customize-card-contract.ts';

describeCustomizeCardContract('en mémoire', inMemoryCommandHarness);
