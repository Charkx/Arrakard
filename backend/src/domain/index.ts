// Point d'entrée public du domaine. Chaque module exporte ici son API.
export { ROLES } from './performance.ts';
export type { MatchResult, Performance, Role } from './performance.ts';
export { computeRating } from './rating/rating.ts';
export { isHigherTier, TIER_RANGES, tierOf } from './rating/tier.ts';
export { explainRating, RATING_FORMULA } from './rating/breakdown.ts';
export type { RatingBreakdown, RatingSteps, RoleBaseline, StatSteps } from './rating/breakdown.ts';
export { nextTierOf } from './rating/next-tier.ts';
export type { NextTier } from './rating/next-tier.ts';
export type { Tier, TierRange } from './rating/tier.ts';
export type { RatedPerformance, RatingResult } from './rating/rating.ts';
export { computePlayerStats, computeTotals, exactKda } from './stats/stats.ts';
export type {
  PlayerStats,
  RecentForm,
  ResultLine,
  StatPerformance,
  Totals,
} from './stats/stats.ts';
export { championName, CHAMPIONS, findChampion } from './champion/champions.ts';
export type { Champion } from './champion/champions.ts';
export { cardChampions, mostPlayedChampions } from './stats/champions.ts';
export type { ChampionTotals } from './stats/champions.ts';
export { LEADERBOARD_MIN_GAMES, rankLeaderboard } from './leaderboard/leaderboard.ts';
export type {
  Division,
  LeaderboardOptions,
  LeaderboardPlayer,
  LeaderboardRow,
  LeaderboardSort,
} from './leaderboard/leaderboard.ts';
export { groupByLastSeason } from './leaderboard/last-season.ts';
export { seasonPosition } from './leaderboard/position.ts';
export type { LeaderboardPosition } from './leaderboard/position.ts';
export {
  computeEventStandings,
  OFFICIAL_SCORING,
  parseScoring,
} from './standings/event-standings.ts';
export type {
  EventFacts,
  EventMatch,
  EventStandingRow,
  MatchPerformance,
  ScoringRules,
} from './standings/event-standings.ts';
export { leagueStandings } from './standings/league-standings.ts';
export type { LeagueResult, LeagueStandingRow } from './standings/league-standings.ts';
export { compareNames, normalizeAlias, similarity, splitTeamTag } from './identity/names.ts';
export { matchesSearch, searchKey } from './identity/search.ts';
export { planRename } from './identity/rename.ts';
export type { RenamePlanResult, RenameRefusal, RenameRequest } from './identity/rename.ts';
export { resolvePlayer, SUGGESTION_THRESHOLD } from './identity/resolve.ts';
export type { DirectoryPlayer, Resolution } from './identity/resolve.ts';
export { parseDuration, parseNumberedStatsSheet, parseStatsSheet } from './import/stats-sheet.ts';
export type {
  NumberedRow,
  SheetLine,
  SheetMatch,
  SheetParseResult,
  SheetRow,
  SheetSide,
  StatsSheet,
} from './import/stats-sheet.ts';
export { analyzeImport } from './import/analyze.ts';
export type {
  ImportAnalysis,
  ImportContext,
  ImportPlayer,
  RosterStatus,
} from './import/analyze.ts';
export {
  createdTeams,
  importNames,
  NO_DECISION,
  planImport,
  recordedTeams,
  teamDecisionOf,
  transfersToDecide,
} from './import/plan.ts';
export type {
  ImportDecisions,
  ImportName,
  ImportPlan,
  ImportedSeries,
  ImportPlanResult,
  ImportTransfer,
  NameDecision,
  PlannedMatch,
  PlannedPerformance,
  PlayerRef,
  TeamDecision,
} from './import/plan.ts';
export { plannedMatchEntries } from './import/entries.ts';
export { rosterMoves } from './import/roster-moves.ts';
export type { RosterMove } from './import/roster-moves.ts';
export type { NewPlayerIds, PlannedEntriesResult, PlannedEntry } from './import/entries.ts';
export type {
  EditionFact,
  EditionType,
  Facts,
  MatchFact,
  PerformanceFact,
  PatchNoteFact,
  PlayerFact,
  Prestige,
  PublicationFact,
  ScheduledMatchFact,
  ScheduledMatchRuling,
  SeasonFact,
  SeasonRewardRules,
  SeriesFact,
  TeamFact,
} from './facts.ts';
export {
  BEST_OFS,
  defaultBestOf,
  playsSeries,
  ROUNDS,
  toSeries,
  winsNeeded,
} from './series/series.ts';
export type {
  BestOf,
  CorrectedSeriesChoice,
  PlayedSeries,
  Round,
  SeriesChoice,
  SeriesDetails,
  SeriesGame,
} from './series/series.ts';
export { project } from './projection/project.ts';
export { comparePlayingOrder } from './projection/played.ts';
export { changesTier, isNewcomer, previewPublication, ratingChange } from './projection/preview.ts';
export type { Drafts, PreviewRow, PublicationPreview } from './projection/preview.ts';
export type { EditionHistoryEntry, EditionStandings, Projections } from './projection/project.ts';
export { compareRisers } from './projection/recap.ts';
export type { Newcomer, Recap, Riser } from './projection/recap.ts';
export type { TimelineStep } from './projection/timeline.ts';
export type { BadgeAward } from './projection/badges.ts';
export {
  BADGE_KINDS,
  BADGE_RARITIES,
  MAX_CARD_BADGES,
  badgeRarity,
  canShowBadges,
  collectBadges,
  givesBadges,
  shownBadges,
} from './badge/badge.ts';
export type { BadgeKind, BadgeRarity, CardBadge, CollectedBadge } from './badge/badge.ts';
export {
  CURRENT_REWARD_RULES,
  isOnePerPlayer,
  SEASON_REWARD_KINDS,
} from './projection/season-rewards.ts';
export type { SeasonReward } from './projection/season-rewards.ts';
export type { SeasonReview } from './projection/season-reviews.ts';
export { compareRules } from './projection/patch-notes.ts';
export type { PatchNoteShift, RatingShift } from './projection/patch-notes.ts';
export type { SeasonRating } from './projection/season-ratings.ts';
export {
  E1_E2_RATING_RULES,
  PRESTIGE_MULTIPLIER,
  RATING_RULES,
  TYPE_MULTIPLIER,
  V1_RATING_RULES,
} from './rating/rules.ts';
export type { RatingRules, RatingRulesName } from './rating/rules.ts';
export { rulesInForce } from './rating/in-force.ts';
export { planMerge } from './identity/merge.ts';
export type {
  AbsorbedCustomization,
  MergeFacts,
  MergeMembership,
  MergePlan,
  MergePlanResult,
  MergePlayer,
} from './identity/merge.ts';
export {
  awaitsResults,
  editionStatus,
  isExternal,
  isLeague,
  leagueDivision,
  teamsAreRosters,
} from './edition/status.ts';
export {
  DESIRED_ROLES,
  isEditionFull,
  registrationsListed,
  registrationsOpen,
  registrationsRemovable,
} from './edition/registration.ts';
export type { DesiredRole } from './edition/registration.ts';
export { BANNER_PATTERNS, bannerPatternOf, defaultBannerPattern } from './edition/banner.ts';
export type { BannerPattern } from './edition/banner.ts';
export { lastDesignatingPublication, publicationToDesignate } from './edition/event-mvp.ts';
export { compareLatestEditionFirst } from './edition/order.ts';
export { championLineup, editionWinner, matchupConflict, matchupScore } from './edition/final.ts';
export type { Matchup, MatchupScore } from './edition/final.ts';
export { editionTeams } from './edition/teams.ts';
export type { EditionTeam } from './edition/teams.ts';
export { highlights } from './edition/highlights.ts';
export type { Highlight, HighlightKind } from './edition/highlights.ts';
export { finalBracket, isLeagueTeam } from './edition/final-bracket.ts';
export type { BracketCell } from './edition/final-bracket.ts';
export { nightRecords } from './edition/night-records.ts';
export type { NightRecord } from './edition/night-records.ts';
export { bestKdas } from './edition/best-kdas.ts';
export type { PlayerTotals } from './edition/best-kdas.ts';
export { CREST_TINT, isTeamColor, PAGE_BACKGROUND, teamColorContrast } from './team/color.ts';
export { imageTypeOf, MAX_LOGO_BYTES, readLogo } from './team/logo.ts';
export type { ImageType, LogoProblem, LogoReading } from './team/logo.ts';
export { permanentTeam, tagOrText } from './team/permanent.ts';
export type { NamedPermanentTeam } from './team/permanent.ts';
export {
  currentTeamText,
  isSameTeam,
  planTeamRename,
  teamKnownAs,
  withCurrentTeams,
} from './team/rename.ts';
export type { KnownAs, KnownTeam, TeamIdentity, TeamRenamePlan } from './team/rename.ts';
export { compareRoles } from './performance.ts';
export { averageRating } from './team/record.ts';
export { teamSeries } from './team/series.ts';
export {
  leagueRecords,
  opponentRecords,
  teamSeriesRecord,
  teamTitles,
} from './team/series-record.ts';
export type {
  LeagueRecord,
  OpponentRecord,
  RankedLeague,
  TeamSeriesRecord,
} from './team/series-record.ts';
export type { TeamGame, TeamSeries } from './team/series.ts';
export { formerPlayers } from './team/former-players.ts';
export { firstTeamSeason, playedForTeam } from './team/own-players.ts';
export type { FormerPlayer, FormerPlayerFacts } from './team/former-players.ts';
export type { EditionStatus, EditionStatusFacts, OwnStatusFacts } from './edition/status.ts';
export { matchEntryFacts, matchEntryProblems, teamKey } from './match/entry.ts';
export type { RoleLine, EntrySide, MatchEntry, MatchEntryProblem, Side } from './match/entry.ts';
export { CARD_TITLES, unlockedTitles } from './card/titles.ts';
export type { CardTitle, Career, TitleRequirement, TitleStat } from './card/titles.ts';
export {
  availableBackgrounds,
  availableTitles,
  CARD_BACKGROUNDS,
  careerTier,
  CUSTOMIZATION_TIERS,
  shownCustomization,
  tierAllows,
} from './card/customization.ts';
export type { CardBackground, CardLook, StoredLook } from './card/customization.ts';
export {
  isRiotId,
  MAX_RIOT_ACCOUNTS,
  riotAccountsProblem,
  sameRiotId,
} from './card/riot-accounts.ts';
export type { RiotAccount, RiotAccountsProblem } from './card/riot-accounts.ts';
export { parisInstant, parisTime } from './match/paris-time.ts';
export { compareScheduledMatches, otherTeam, scheduledMatchResults } from './match/scheduled.ts';
export type { ScheduledMatchResult } from './match/scheduled.ts';
export { headToHead } from './match/head-to-head.ts';
export type { HeadToHead, PastSeries, TeamMatchFact } from './match/head-to-head.ts';
export { commentatorSheet } from './match/commentator-sheet.ts';
export type {
  CommentatorSheet,
  Duel,
  SheetCard,
  SheetPerformance,
  SheetPlayer,
  SheetStarter,
  SheetTeam,
} from './match/commentator-sheet.ts';
export type { Anecdote } from './match/anecdotes.ts';
export { channelLogin } from './stream/channel.ts';
export { liveInOrder } from './stream/live.ts';
export type { LiveStream } from './stream/live.ts';
export { averagesShift, playerAverages } from './player-story/averages.ts';
export type { AveragedGame, PlayerAverages } from './player-story/averages.ts';
export { careerChapter, seasonChapter } from './player-story/chapter.ts';
export type { CareerChapter, SeasonChapter } from './player-story/chapter.ts';
export { comparePlayers } from './player-story/comparison.ts';
export type {
  Ahead,
  ComparedPlayer,
  ComparisonKind,
  ComparisonLine,
  PlayerComparison,
} from './player-story/comparison.ts';
export { encounters } from './player-story/encounters.ts';
export type { Encounter, LineupLine } from './player-story/encounters.ts';
export { moments } from './player-story/moments.ts';
export type { Moment, StoryScope } from './player-story/moments.ts';
export {
  bestRating,
  longestWinStreak,
  playerRecords,
  recordSeason,
} from './player-story/records.ts';
export type { PlayerRecords, SeasonBest, RecordSeason } from './player-story/records.ts';
export { compareToRole } from './player-story/role-average.ts';
export type { RoleComparison, RolePeer } from './player-story/role-average.ts';
export { seasonTeam } from './player-story/season-team.ts';
export type { PlayedSeason } from './player-story/season-team.ts';
export { seasonTeammates } from './player-story/season-teammates.ts';
export type { SeasonLineups, SeasonTeammates } from './player-story/season-teammates.ts';
export { sharedGames } from './player-story/shared-games.ts';
export type { SharedGames } from './player-story/shared-games.ts';
export type { StoryEdition, StoryGame } from './player-story/story.ts';
export { playerTitles } from './player-story/titles.ts';
export type {
  AttendedEdition,
  TitleMatch,
  PlayerTitle,
  TitleFacts,
} from './player-story/titles.ts';
