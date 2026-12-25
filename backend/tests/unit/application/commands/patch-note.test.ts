import { inMemoryCommandHarness } from '#support/application/in-memory-harness.ts';
import { describePatchNoteContract } from '#support/application/patch-note-contract.ts';

describePatchNoteContract('en mémoire', inMemoryCommandHarness);
