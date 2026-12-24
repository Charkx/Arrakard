import { inMemoryCommandHarness } from '#support/application/in-memory-harness.ts';
import { describeRegistrationContract } from '#support/application/registration-contract.ts';

describeRegistrationContract('en mémoire', inMemoryCommandHarness);
