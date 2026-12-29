import { inMemoryCommandHarness } from '#support/application/in-memory-harness.ts';
import { describePhotoContract } from '#support/application/photo-contract.ts';

describePhotoContract('en mémoire', inMemoryCommandHarness);
