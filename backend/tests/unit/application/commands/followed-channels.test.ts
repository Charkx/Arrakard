import { describeFollowedChannelsContract } from '#support/application/followed-channels-contract.ts';
import { inMemoryCommandHarness } from '#support/application/in-memory-harness.ts';

describeFollowedChannelsContract('en mémoire', inMemoryCommandHarness);
