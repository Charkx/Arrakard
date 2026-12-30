// Point d'entrée public de la couche application (ADR 0023).
export { CommandRejected, executeCommand } from './command.ts';
export type {
  Actor,
  Clock,
  Command,
  CommandContext,
  CommandLog,
  CommandLogEntry,
  CommandServices,
  RejectionReason,
  Repositories,
  TransactionPorts,
  UnitOfWork,
} from './command.ts';
export type {
  DesignatedEventMvp,
  EditionDetails,
  EditionGame,
  EditionRepository,
  EditionState,
  Publication,
} from './editions.ts';
export { recordMatch } from './commands/record-match.ts';
export type { RecordMatchInput, RecordMatchOutcome } from './commands/record-match.ts';
export { correctMatch } from './commands/correct-match.ts';
export type { CorrectMatchInput, CorrectMatchOutcome } from './commands/correct-match.ts';
export { correctSeries } from './commands/correct-series.ts';
export type { CorrectSeriesInput, CorrectSeriesOutcome } from './commands/correct-series.ts';
export type { SeriesChoice } from '../domain/index.ts';
export { deleteMatch } from './commands/delete-match.ts';
export type { DeleteMatchInput, DeleteMatchOutcome } from './commands/delete-match.ts';
export { scheduleMatch } from './commands/schedule-match.ts';
export type { ScheduleMatchInput, ScheduleMatchOutcome } from './commands/schedule-match.ts';
export { correctScheduledMatch } from './commands/correct-scheduled-match.ts';
export type {
  CorrectScheduledMatchInput,
  CorrectScheduledMatchOutcome,
} from './commands/correct-scheduled-match.ts';
export { ruleScheduledMatch } from './commands/rule-scheduled-match.ts';
export type {
  RuleScheduledMatchInput,
  RuleScheduledMatchOutcome,
} from './commands/rule-scheduled-match.ts';
export { deleteScheduledMatch } from './commands/delete-scheduled-match.ts';
export type {
  DeleteScheduledMatchInput,
  DeleteScheduledMatchOutcome,
} from './commands/delete-scheduled-match.ts';
export type {
  ScheduledMatchDetails,
  ScheduledMatchEntry,
  ScheduledMatchRepository,
  ScheduledMatchState,
} from './scheduled-matches.ts';
export { changeEventMvp } from './commands/change-event-mvp.ts';
export type { ChangeEventMvpInput, ChangeEventMvpOutcome } from './commands/change-event-mvp.ts';
export { importEdition } from './commands/import-edition.ts';
export type { ImportEditionInput, ImportEditionOutcome } from './commands/import-edition.ts';
export { createEdition } from './commands/create-edition.ts';
export type { CreateEditionInput, CreateEditionOutcome } from './commands/create-edition.ts';
export { updateEdition } from './commands/update-edition.ts';
export type { UpdateEditionInput, UpdateEditionOutcome } from './commands/update-edition.ts';
export { archiveEdition } from './commands/archive-edition.ts';
export type { ArchiveEditionInput, ArchiveEditionOutcome } from './commands/archive-edition.ts';
export { closeEdition } from './commands/close-edition.ts';
export type { CloseEditionInput, CloseEditionOutcome } from './commands/close-edition.ts';
export { publishEdition } from './commands/publish-edition.ts';
export { publishAndAnnounce } from './publish-and-announce.ts';
export type {
  Announcement,
  AnnouncementChannel,
  AnnouncementStatus,
  PostResult,
  PublishAndAnnounceOutcome,
  PublishAndAnnounceServices,
} from './publish-and-announce.ts';
export { readPublicationPreview } from './preview-publication.ts';
export type {
  ReadPublicationPreviewOutcome,
  ReadPublicationPreviewInput,
} from './preview-publication.ts';
export { liveStatus } from './live-status.ts';
export type { LiveStatus, LiveStatusServices } from './live-status.ts';
export { readRulesSimulation } from './simulate-rules.ts';
export type { ReadRulesSimulationInput, RulesSimulation } from './simulate-rules.ts';
export { openSeason } from './commands/open-season.ts';
export type { OpenSeasonInput, OpenSeasonOutcome } from './commands/open-season.ts';
export { closeSeason } from './commands/close-season.ts';
export type { CloseSeasonInput, CloseSeasonOutcome } from './commands/close-season.ts';
export { planSeasonEnd } from './commands/plan-season-end.ts';
export type { PlanSeasonEndInput, PlanSeasonEndOutcome } from './commands/plan-season-end.ts';
export { publishPatchNote } from './commands/publish-patch-note.ts';
export type {
  PublishPatchNoteInput,
  PublishPatchNoteOutcome,
} from './commands/publish-patch-note.ts';
export type { NewPatchNote, PatchNoteRepository, PatchNoteText } from './patch-notes.ts';
export { followChannel } from './commands/follow-channel.ts';
export type { FollowChannelInput, FollowChannelOutcome } from './commands/follow-channel.ts';
export { unfollowChannel } from './commands/unfollow-channel.ts';
export type { UnfollowChannelInput, UnfollowChannelOutcome } from './commands/unfollow-channel.ts';
export { reorderFollowedChannels } from './commands/reorder-followed-channels.ts';
export type {
  ReorderFollowedChannelsInput,
  ReorderFollowedChannelsOutcome,
} from './commands/reorder-followed-channels.ts';
export type { ChannelDirectory, FollowedChannelRepository } from './followed-channels.ts';
export { mergePlayers } from './commands/merge-players.ts';
export type { MergePlayersInput, MergePlayersOutcome } from './commands/merge-players.ts';
export { linkDiscordAccount } from './commands/link-discord-account.ts';
export type {
  LinkDiscordAccountInput,
  LinkDiscordAccountOutcome,
} from './commands/link-discord-account.ts';
export { renamePlayer } from './commands/rename-player.ts';
export type { RenamePlayerInput, RenamePlayerOutcome } from './commands/rename-player.ts';
export { register } from './commands/register.ts';
export type { RegisterInput, RegisterOutcome } from './commands/register.ts';
export { unregister } from './commands/unregister.ts';
export type { UnregisterInput, UnregisterOutcome } from './commands/unregister.ts';
export { removeRegistration } from './commands/remove-registration.ts';
export type {
  RemoveRegistrationInput,
  RemoveRegistrationOutcome,
} from './commands/remove-registration.ts';
export { customizeCard } from './commands/customize-card.ts';
export type { CustomizeCardInput, CustomizeCardOutcome } from './commands/customize-card.ts';
export type { CardRepository, CustomizationChange, OwnBadge } from './cards.ts';
export { changePhoto } from './commands/change-photo.ts';
export type { ChangePhotoInput, ChangePhotoOutcome } from './commands/change-photo.ts';
export {
  avatarHashOf,
  changeMyPhoto,
  linkDiscordAccountAndPurge,
  syncDiscordRoleAndPhoto,
} from './photos.ts';
export type {
  DiscordPhoto,
  PhotoFiles,
  PhotoRepository,
  PhotoServices,
  PhotoSource,
  PhotoStatus,
  StoredPhoto,
} from './photos.ts';
export type { Registration, RegistrationRepository } from './registrations.ts';
export type { ImportDirectory, PlayerRepository, PlayerState } from './players.ts';
export { createTeam } from './commands/create-team.ts';
export type { CreateTeamInput, CreateTeamOutcome } from './commands/create-team.ts';
export { transferPlayer } from './commands/transfer-player.ts';
export type { TransferPlayerInput, TransferPlayerOutcome } from './commands/transfer-player.ts';
export { changeTeamColor } from './commands/change-team-color.ts';
export type { ChangeTeamColorInput, ChangeTeamColorOutcome } from './commands/change-team-color.ts';
export { changeTeamLogo } from './commands/change-team-logo.ts';
export type { ChangeTeamLogoInput, ChangeTeamLogoOutcome } from './commands/change-team-logo.ts';
export { changeTeamLogoAndPurge } from './team-logos.ts';
export type { TeamLogoFiles, TeamLogoServices } from './team-logos.ts';
export { changeTeamDivisions } from './commands/change-team-divisions.ts';
export type {
  ChangeTeamDivisionsInput,
  ChangeTeamDivisionsOutcome,
} from './commands/change-team-divisions.ts';
export { archiveTeam } from './commands/archive-team.ts';
export type { ArchiveTeamInput, ArchiveTeamOutcome } from './commands/archive-team.ts';
export { renameTeam } from './commands/rename-team.ts';
export type { RenameTeamInput, RenameTeamOutcome } from './commands/rename-team.ts';
export { restoreTeam } from './commands/restore-team.ts';
export type { RestoreTeamInput, RestoreTeamOutcome } from './commands/restore-team.ts';
export type {
  NewTeam,
  PlayerPlace,
  RosterPlace,
  RosterStatus,
  TeamRepository,
  TeamState,
} from './teams.ts';
export type {
  NewSeason,
  SeasonClosing,
  SeasonRepository,
  SeasonState,
  SeasonStatus,
} from './seasons.ts';
export type { PublishEditionInput, PublishEditionOutcome } from './commands/publish-edition.ts';
export { rulingOf, toFacts, toPublicationFact, toTeamFact } from './facts.ts';
export type {
  EditionParticipantRow,
  EditionRow,
  FactRows,
  MatchRow,
  PatchNoteRow,
  PerformanceRow,
  PlayerRow,
  PublicationRow,
  ScheduledMatchRow,
  SeasonRow,
  TeamRow,
} from './facts.ts';
export { syncDiscordRole } from './sync-discord-role.ts';
export type {
  DiscordAccount,
  DiscordConfig,
  IdentityRepository,
  MemberRole,
  MembershipRepository,
} from './memberships.ts';
export type {
  DiscordGateway,
  GuildMember,
  SyncDiscordRoleInput,
  SyncDiscordRoleOutcome,
  SyncDiscordRoleServices,
} from './sync-discord-role.ts';
export { recomputeProjections } from './recompute.ts';
export type {
  FactsReader,
  OrganizationRepository,
  ProjectionStore,
  RecomputePorts,
} from './recompute.ts';
