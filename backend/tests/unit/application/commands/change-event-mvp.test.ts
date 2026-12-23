import { inMemoryCommandHarness } from '#support/application/in-memory-harness.ts';
import { describeChangeEventMvpContract } from '#support/application/change-event-mvp-contract.ts';

describeChangeEventMvpContract('en mémoire', inMemoryCommandHarness);
