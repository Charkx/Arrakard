import { PostgrestClient } from '@supabase/postgrest-js';
import type { DataSource } from './data-source.ts';
import { loadLiveStatus } from './live-status.ts';
import { supabaseConfig } from './supabase-config.ts';
import { loadHome } from './supabase/home.ts';
import {
  loadAlbum,
  loadSeasonCardDetails,
  loadGallery,
  loadLeaderboard,
  loadSeasonReview,
} from './supabase/season.ts';
import { loadPlayerPhotos } from './supabase/photos.ts';
import { loadComparedMatches } from './supabase/compared-matches.ts';
import { loadCardDetails, loadPlayer } from './supabase/player.ts';
import { loadHistoryGame, loadPlayerHistory } from './supabase/player-history.ts';
import { loadEdition, loadEditions, loadRegistrations } from './supabase/edition.ts';
import { loadTeam } from './supabase/team.ts';
import { loadTeamLogos } from './supabase/team-logos.ts';
import { loadCommentatorSheet } from './supabase/commentator-sheet.ts';
import { loadQuickSearch } from './supabase/quick-search.ts';
import { loadRecapEdition } from './supabase/recap.ts';
import { loadFormulaNumber, loadPatchNotes } from './supabase/patch-notes.ts';

/** Lit la base par l'API de Supabase : en local par défaut, sinon celle des variables. */
export function supabaseSource(config = supabaseConfig()): DataSource {
  const { api, key, organizationSlug } = config;
  // Le site ne fait que lire des vues : l'API REST suffit, sans la bibliothèque
  // complète de Supabase (connexion, stockage, temps réel), trop lourde sur mobile.
  const client = new PostgrestClient(`${api}/rest/v1`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  return {
    loadHome: () => loadHome(client, organizationSlug),
    loadLiveStatus: () => loadLiveStatus(config),
    loadLeaderboard: () => loadLeaderboard(client, organizationSlug),
    loadGallery: () => loadGallery(client, organizationSlug),
    loadQuickSearch: () => loadQuickSearch(client, organizationSlug),
    loadAlbum: (seasonId) => loadAlbum(client, organizationSlug, seasonId),
    loadSeasonCardDetails: (seasonId, playerIds) =>
      loadSeasonCardDetails(client, seasonId, playerIds),
    loadSeasonReview: (seasonId, playerId) => loadSeasonReview(client, seasonId, playerId),
    loadPlayer: (playerId) => loadPlayer(client, organizationSlug, playerId),
    loadPlayerHistory: (playerId) => loadPlayerHistory(client, organizationSlug, playerId),
    loadHistoryGame: (game) => loadHistoryGame(client, game),
    loadComparedMatches: (editionIds, playerIds) =>
      loadComparedMatches(client, editionIds, playerIds),
    loadCardDetails: (playerIds) => loadCardDetails(client, playerIds),
    loadPlayerPhotos: () => loadPlayerPhotos(client, config),
    loadTeamLogos: () => loadTeamLogos(client, config),
    loadEditions: () => loadEditions(client, organizationSlug),
    loadTeam: (teamId) => loadTeam(client, organizationSlug, teamId),
    loadCommentatorSheet: (editionId, teamA, teamB) =>
      loadCommentatorSheet(client, organizationSlug, editionId, [teamA, teamB]),
    loadEdition: (editionId) => loadEdition(client, organizationSlug, editionId),
    loadRegistrations: (editionId) => loadRegistrations(client, organizationSlug, editionId),
    loadRecapEdition: (publicationId) => loadRecapEdition(client, organizationSlug, publicationId),
    loadPatchNotes: () => loadPatchNotes(client, organizationSlug),
    loadFormulaNumber: () => loadFormulaNumber(client, organizationSlug),
  };
}
