// Les contrats : la forme des entrées des commandes, partagée entre le site et
// le back, et validée par le back avant toute écriture (ADR 0001, ADR 0005).
export { closeEditionRequest } from './close-edition.ts';
export type { CloseEditionRequest } from './close-edition.ts';
export { publishEditionRequest } from './publish-edition.ts';
export { readPublicationPreviewRequest } from './preview-publication.ts';
export type { ReadPublicationPreviewRequest } from './preview-publication.ts';
export type { PublishEditionRequest } from './publish-edition.ts';
export { syncDiscordRoleRequest } from './sync-discord-role.ts';
export type { SyncDiscordRoleRequest } from './sync-discord-role.ts';
export { closeSeasonRequest, openSeasonRequest, planSeasonEndRequest } from './season.ts';
export type { CloseSeasonRequest, OpenSeasonRequest, PlanSeasonEndRequest } from './season.ts';
export {
  archiveTeamRequest,
  changeTeamColorRequest,
  changeTeamDivisionsRequest,
  changeTeamLogoRequest,
  createTeamRequest,
  renameTeamRequest,
  restoreTeamRequest,
  transferPlayerRequest,
} from './team.ts';
export type {
  ArchiveTeamRequest,
  ChangeTeamColorRequest,
  ChangeTeamDivisionsRequest,
  ChangeTeamLogoRequest,
  CreateTeamRequest,
  RenameTeamRequest,
  RestoreTeamRequest,
  TransferPlayerRequest,
} from './team.ts';
export { linkDiscordAccountRequest, mergePlayersRequest, renamePlayerRequest } from './player.ts';
export type {
  LinkDiscordAccountRequest,
  MergePlayersRequest,
  RenamePlayerRequest,
} from './player.ts';
export {
  archiveEditionRequest,
  createEditionRequest,
  updateEditionRequest,
} from './edition-details.ts';
export type {
  ArchiveEditionRequest,
  CreateEditionRequest,
  UpdateEditionRequest,
} from './edition-details.ts';
export { recordMatchRequest } from './record-match.ts';
export type { RecordMatchRequest } from './record-match.ts';
export { correctMatchRequest, deleteMatchRequest } from './change-match.ts';
export type { CorrectMatchRequest, DeleteMatchRequest } from './change-match.ts';
export { correctSeriesRequest } from './correct-series.ts';
export type { CorrectSeriesRequest } from './correct-series.ts';
export { changeEventMvpRequest } from './change-event-mvp.ts';
export type { ChangeEventMvpRequest } from './change-event-mvp.ts';
export { importEditionRequest } from './import-edition.ts';
export type { ImportEditionRequest } from './import-edition.ts';
export { registerRequest, removeRegistrationRequest, unregisterRequest } from './registration.ts';
export type {
  RegisterRequest,
  RemoveRegistrationRequest,
  UnregisterRequest,
} from './registration.ts';
export { changePhotoRequest } from './change-photo.ts';
export type { ChangePhotoRequest } from './change-photo.ts';
export { customizeCardRequest } from './customize-card.ts';
export type { CustomizeCardRequest } from './customize-card.ts';
export {
  correctScheduledMatchRequest,
  deleteScheduledMatchRequest,
  ruleScheduledMatchRequest,
  scheduleMatchRequest,
} from './scheduled-match.ts';
export type {
  CorrectScheduledMatchRequest,
  DeleteScheduledMatchRequest,
  RuleScheduledMatchRequest,
  ScheduleMatchRequest,
} from './scheduled-match.ts';
export { publishPatchNoteRequest } from './patch-note.ts';
export type { PublishPatchNoteRequest } from './patch-note.ts';
export { liveStatusRequest } from './live-status.ts';
export { readRulesSimulationRequest } from './simulate-rules.ts';
export type { ReadRulesSimulationRequest } from './simulate-rules.ts';
export {
  followChannelRequest,
  reorderFollowedChannelsRequest,
  unfollowChannelRequest,
} from './followed-channels.ts';
export type {
  FollowChannelRequest,
  ReorderFollowedChannelsRequest,
  UnfollowChannelRequest,
} from './followed-channels.ts';
