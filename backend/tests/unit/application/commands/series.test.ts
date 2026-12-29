import { inMemoryCommandHarness } from '#support/application/in-memory-harness.ts';
import { describeSeriesContract } from '#support/application/series-contract.ts';

describeSeriesContract('en mémoire', inMemoryCommandHarness);
