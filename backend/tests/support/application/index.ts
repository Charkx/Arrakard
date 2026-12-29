// Outils de test de la couche application : ports en mémoire, jeu d'essai, suites de contrat.
export { describeCloseEditionContract } from './close-edition-contract.ts';
export { DRAFT_MATCH_NUMBER, NOW } from './command-harness.ts';
export type {
  CommandHarness,
  EditionRecord,
  EditionSnapshot,
  ProfileRecord,
  RecordedMatch,
  SeasonRecord,
  SeededOrganizations,
  StintRecord,
  TeamRecord,
} from './command-harness.ts';
export { describeRenameTeamContract } from './rename-team-contract.ts';
export { describeTeamContract } from './team-contract.ts';
export { describePlayerContract } from './player-contract.ts';
export { describeEditionContract } from './edition-contract.ts';
export { describeRecordMatchContract } from './record-match-contract.ts';
export { describeCorrectMatchContract } from './correct-match-contract.ts';
export { describeSeriesContract } from './series-contract.ts';
export { describeDeleteMatchContract } from './delete-match-contract.ts';
export { describeScheduledMatchContract } from './scheduled-match-contract.ts';
export { describeChangeEventMvpContract } from './change-event-mvp-contract.ts';
export { describeRegistrationContract } from './registration-contract.ts';
export { describeFollowedChannelsContract } from './followed-channels-contract.ts';
export { describePatchNoteContract } from './patch-note-contract.ts';
export { describeSimulateRulesContract } from './simulate-rules-contract.ts';
export { describeSeasonContract } from './season-contract.ts';
export { inMemoryCommandHarness } from './in-memory-harness.ts';
export { describePublishEditionContract } from './publish-edition-contract.ts';
export { describePreviewPublicationContract } from './preview-publication-contract.ts';
export { describeRecomputePortsContract } from './contract.ts';
export type { ContractHarness, ProjectionCounts } from './contract.ts';
export * from './fixture.ts';
export { inMemoryStore } from './in-memory.ts';
export type { InMemoryStore } from './in-memory.ts';
