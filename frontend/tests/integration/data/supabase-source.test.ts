import {
  OFFICIAL_SCORING,
  project,
  rankLeaderboard,
  shownBadges,
  shownCustomization,
  V1_RATING_RULES,
} from '@arrakis/backend/domain';
import { planFacts } from '@arrakis/migrate-v1/src/facts.ts';
import { planMigration } from '@arrakis/migrate-v1/src/plan.ts';
import { demoBackup } from '@arrakis/migrate-v1/tests/support/demo-backup.ts';
import { describe, expect, it } from 'vitest';
import type { PlayerPageData } from '#src/features/player/player.ts';
import { supabaseConfig } from '#src/data/supabase-config.ts';
import { supabaseSource } from '#src/data/supabase-source.ts';

/** Le profil chargé, ou une erreur claire s'il manque. */
function asPage(loaded: unknown): PlayerPageData {
  if (loaded === null || typeof loaded !== 'object' || !('profile' in loaded)) {
    throw new Error('Profil introuvable dans la base locale.');
  }
  return loaded as PlayerPageData;
}

/**
 * Test sur l'API locale (`pnpm db:start`), après le chargement de la
 * sauvegarde de démonstration dans l'organisation « arrakis » :
 *
 *   pnpm --filter @arrakis/migrate-v1 load demo-backup --replace
 *
 * Il lit le classement exactement comme le site, avec les droits d'un visiteur.
 */
const { rows } = planMigration(demoBackup());
const activeSeason = rows.seasons.find((s) => s.status === 'open');
/** Ce que calcule le domaine à partir de la sauvegarde. */
const projections = project(planFacts(rows), V1_RATING_RULES);
/** Les notes de la saison en cours, calculées par le domaine à partir de la sauvegarde. */
const domainRatings = new Map(
  projections.seasonRatings
    .filter((r) => r.seasonId === activeSeason?.id)
    .map((r) => [r.playerId, r.rating.rating]),
);

describe('demander qui est en direct à la fonction locale', () => {
  it('répond « personne » tant qu’aucune chaîne n’est suivie', async () => {
    expect(await supabaseSource().loadLiveStatus()).toEqual([]);
  });
});

describe('lire les photos des joueurs dans la base locale', () => {
  it('n’en trouve aucune : personne n’y a lié son compte Discord', async () => {
    expect(await supabaseSource().loadPlayerPhotos()).toEqual(new Map());
  });
});

describe('lire le classement dans la base locale', () => {
  it('donne la saison en cours, et pour chaque joueur la note que calcule le domaine', async () => {
    const { seasonName, entries } = await supabaseSource().loadLeaderboard();

    expect(seasonName).toBe(activeSeason?.name);
    expect(new Map(entries.map((e) => [e.playerId, e.rating]))).toEqual(domainRatings);
  });

  it('refuse une organisation inconnue au lieu de montrer un classement vide', async () => {
    const source = supabaseSource(supabaseConfig({ organizationSlug: 'organisation-inconnue' }));

    await expect(source.loadLeaderboard()).rejects.toThrow(
      'Organisation « organisation-inconnue » introuvable.',
    );
  });

  it('range les joueurs dans l’ordre attendu, sans le joueur archivé', async () => {
    const { entries } = await supabaseSource().loadLeaderboard();
    const nickname = (id: string) => entries.find((e) => e.playerId === id)?.nickname;

    const ranked = rankLeaderboard(entries).map((row) => nickname(row.playerId));

    // Valeurs fixes : la sauvegarde de démonstration est déterministe.
    expect(ranked.slice(0, 3)).toEqual(['Lanterne', 'Hauban', 'Misaine']);
    expect(entries.some((e) => e.nickname === 'Épave' && e.archived)).toBe(true);
    expect(ranked).not.toContain('Épave');
  });

  it('donne à chaque joueur son équipe actuelle et ses éditions jouées', async () => {
    const { entries } = await supabaseSource().loadLeaderboard();

    expect(entries.find((e) => e.nickname === 'Lanterne')).toMatchObject({
      teamTag: 'PHA',
      divisions: ['div1'],
      editionsPlayed: 2,
    });
  });
});

describe('lire l’accueil dans la base locale', () => {
  it('donne toutes les éditions, et les mêmes joueurs que le classement', async () => {
    const source = supabaseSource();
    const { entries } = await source.loadLeaderboard();

    const { editions, players, plannedEndDate } = await source.loadHome();

    expect(editions.map((e) => e.name).sort()).toEqual(rows.editions.map((e) => e.name).sort());
    expect(new Set(players)).toEqual(new Set(entries));
    expect(plannedEndDate).toBeNull();
  });
});

describe('lire le record de MVP dans la base locale', () => {
  it('compte tous les titres de la saison, avec les droits d’un visiteur', async () => {
    const titles = Map.groupBy(
      rows.editions.filter((e) => e.season_id === activeSeason?.id && e.event_mvp_player_id),
      (e) => e.event_mvp_player_id,
    );

    const { mostEventMvps } = await supabaseSource().loadHome();

    expect(titles.size).toBeGreaterThan(0);
    expect(mostEventMvps?.titles).toBe(Math.max(...[...titles.values()].map((e) => e.length)));
    expect([...titles.keys()]).toContain(mostEventMvps?.playerId);
  });
});

describe('lire la galerie dans la base locale', () => {
  it('donne les joueurs du classement dans la saison en cours, chacun avec ses alias', async () => {
    const source = supabaseSource();
    const { entries } = await source.loadLeaderboard();

    const { seasons } = await source.loadGallery();

    const players = seasons.find((s) => s.seasonId === activeSeason?.id)?.players ?? [];
    const present = entries.filter((e) => !e.archived);
    expect(players.map((p) => p.playerId).sort()).toEqual(present.map((e) => e.playerId).sort());
    const lanterne = players.find((p) => p.nickname === 'Lanterne');
    const expected = rows.player_aliases
      .filter((a) => a.player_id === lanterne?.playerId)
      .map((a) => a.alias);
    expect(expected.length).toBeGreaterThan(0);
    expect([...(lanterne?.aliases ?? [])].sort()).toEqual(expected.sort());
  });

  it('donne chaque joueur une seule fois, sans l’archivé', async () => {
    const { seasons } = await supabaseSource().loadGallery();

    const all = seasons.flatMap(({ players }) => players);
    expect(new Set(all.map((p) => p.playerId)).size).toBe(all.length);
    expect(all.map((p) => p.nickname)).not.toContain('Épave');
  });
});

describe('lire ce que trouve la recherche rapide dans la base locale', () => {
  it('donne une fois chaque joueur noté, sauf l’archivé, avec les équipes et les éditions', async () => {
    const { players, teams, editions } = await supabaseSource().loadQuickSearch();

    const archived = rows.players.filter((p) => p.archived).map((p) => p.id);
    const rated = new Set(projections.seasonRatings.map((r) => r.playerId));
    expect(players.map((p) => p.playerId).sort()).toEqual(
      [...rated].filter((id) => !archived.includes(id)).sort(),
    );
    expect(teams.map((t) => t.tag).sort()).toEqual(rows.teams.map((t) => t.tag).sort());
    expect(editions.map((e) => e.name).sort()).toEqual(rows.editions.map((e) => e.name).sort());
  });
});

describe('lire le profil d’un joueur dans la base locale', () => {
  it('donne sa note de saison, la même que le classement, et ses trois champions', async () => {
    const source = supabaseSource();
    const { entries } = await source.loadLeaderboard();
    const lanterne = entries.find((e) => e.nickname === 'Lanterne');

    const page = asPage(await source.loadPlayer(lanterne?.playerId ?? ''));

    // Les trois champions les plus joués de la saison, comptés dans la sauvegarde.
    const seasonMatches = new Set(
      rows.matches
        .filter(
          (m) => rows.editions.find((e) => e.id === m.edition_id)?.season_id === activeSeason?.id,
        )
        .map((m) => m.id),
    );
    const counts = new Map<string, number>();
    for (const p of rows.performances) {
      if (p.player_id === lanterne?.playerId && seasonMatches.has(p.match_id)) {
        counts.set(p.champion, (counts.get(p.champion) ?? 0) + 1);
      }
    }
    const topThree = [...counts]
      .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
      .slice(0, 3)
      .map(([name]) => name);
    expect(page.profile.teamTag).toBe(lanterne?.teamTag);
    expect(page.profile.season).toMatchObject({
      role: lanterne?.role,
      rating: lanterne?.rating,
      impact: lanterne?.impact,
      consistency: lanterne?.consistency,
      clutch: lanterne?.clutch,
      tier: lanterne?.tier,
      games: lanterne?.games,
      topChampions: topThree,
    });
    // L'explication lue est celle que calcule le domaine pour ce joueur.
    const expected = projections.seasonRatings.find(
      (r) => r.playerId === lanterne?.playerId && r.seasonId === activeSeason?.id,
    );
    expect(page.profile.season?.breakdown).toEqual(expected?.breakdown);
  });

  it('donne tous ses matchs, toutes saisons comprises', async () => {
    const lanterneId = rows.players.find((p) => p.nickname === 'Lanterne')?.id ?? '';
    const played = rows.performances.filter((p) => p.player_id === lanterneId);

    const page = asPage(await supabaseSource().loadPlayer(lanterneId));

    const seasonsPlayed = new Set(
      played.map(
        (p) =>
          rows.editions.find(
            (e) => e.id === rows.matches.find((m) => m.id === p.match_id)?.edition_id,
          )?.season_id,
      ),
    );
    expect(seasonsPlayed.size).toBeGreaterThan(1);
    expect(page.matches).toHaveLength(played.length);
    // Ceux de la saison active sont ceux que compte sa note.
    const { season } = page.profile;
    if (!season) throw new Error('Lanterne a joué la saison active.');
    expect(page.matches.filter((m) => m.seasonId === page.profile.seasonId)).toHaveLength(
      season.games,
    );
  });

  it('donne chacune de ses saisons, avec la note que calcule le domaine', async () => {
    const lanterneId = rows.players.find((p) => p.nickname === 'Lanterne')?.id ?? '';
    const expected = projections.seasonRatings.filter((r) => r.playerId === lanterneId);

    const { profile, seasons } = asPage(await supabaseSource().loadPlayer(lanterneId));

    expect(expected.length).toBeGreaterThan(1);
    expect(new Map(seasons.map((s) => [s.seasonId, s.rating.rating]))).toEqual(
      new Map(expected.map((r) => [r.seasonId, r.rating.rating])),
    );
    // La saison en cours se lit aussi par la vue du profil : les deux disent la même chose.
    expect(seasons[0]).toMatchObject({ seasonId: profile.seasonId, rating: profile.season });
  });

  it('donne son parcours, tous matchs publiés compris, et son seul compte principal', async () => {
    const custom = rows.card_customizations.find((c) => c.riot_accounts.some((a) => a.main));
    const played = rows.performances.filter((p) => p.player_id === custom?.player_id);

    const page = asPage(await supabaseSource().loadPlayer(custom?.player_id ?? ''));

    expect(page.customization?.mainRiotId).toBe(custom?.riot_accounts.find((a) => a.main)?.riotId);
    expect(page.customization?.look.title).toBe(custom?.title);
    expect(page.customization?.career).toMatchObject({
      games: played.length,
      kills: played.reduce((total, p) => total + p.kills, 0),
    });
    expect(page.customization?.career.seasonRating?.rating).toBe(page.profile.season?.rating);
  });

  it('donne aux cartes des autres pages les champions et l’allure du profil (ADR 0055)', async () => {
    const source = supabaseSource();
    const { entries } = await source.loadLeaderboard();
    const ids = entries.filter((e) => !e.archived).map((e) => e.playerId);

    const details = await source.loadCardDetails(ids);

    const profiles = await Promise.all(ids.map(async (id) => asPage(await source.loadPlayer(id))));
    const expected = profiles.map(({ profile, customization, badges = [] }) => {
      if (!customization) throw new Error('La vue des cartes manque dans la base locale.');
      return [
        profile.playerId,
        {
          champions: profile.season?.topChampions,
          ...shownCustomization(customization.look, customization.career),
          badges: shownBadges(badges, profile.seasonId, customization.chosenBadges),
        },
      ] as const;
    });
    expect(details).toEqual(new Map(expected));
    expect([...details.values()].every((card) => card.champions?.length)).toBe(true);
  });

  it('donne ses badges, ceux que calcule le domaine, avec leur édition', async () => {
    const lanterneId = rows.players.find((p) => p.nickname === 'Lanterne')?.id ?? '';
    const expected = projections.badges
      .filter((badge) => badge.playerId === lanterneId)
      .map(({ kind, count, editionId }) => {
        const edition = rows.editions.find((e) => e.id === editionId);
        return {
          kind,
          count,
          editionId,
          editionName: edition?.name,
          editionDate: edition?.date,
          seasonId: edition?.season_id,
        };
      });

    const page = asPage(await supabaseSource().loadPlayer(lanterneId));

    expect(expected.length).toBeGreaterThan(0);
    expect(page.badges).toHaveLength(expected.length);
    expect(page.badges).toEqual(expect.arrayContaining(expected));
  });

  it('ne trouve aucun joueur derrière un identifiant inconnu', async () => {
    const source = supabaseSource();

    expect(await source.loadPlayer('00000000-0000-4000-8000-000000000000')).toBeNull();
    expect(await source.loadPlayer('pas-un-identifiant')).toBeNull();
  });
});

describe('lire ce que montrent les cartes de l’album dans la base locale', () => {
  const source = supabaseSource();
  /** Les joueurs notés d'une saison, et ce que leurs cartes en montrent. */
  const detailsIn = async (seasonId: string) => {
    const ids = projections.seasonRatings
      .filter((r) => r.seasonId === seasonId)
      .map((r) => r.playerId);
    const details = await source.loadSeasonCardDetails(seasonId, ids);
    return { ids, details };
  };

  it('donne ceux de la saison close, pas ceux de la saison en cours', async () => {
    const closed = rows.seasons.find((s) => s.status === 'closed');
    const editions = rows.editions.filter((e) => e.season_id === closed?.id).map((e) => e.id);
    const matches = rows.matches.filter((m) => editions.includes(m.edition_id)).map((m) => m.id);

    const { ids, details } = await detailsIn(closed?.id ?? '');

    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      const played = rows.performances
        .filter((p) => p.player_id === id && matches.includes(p.match_id))
        .map((p) => p.champion);
      const shown = details.get(id)?.champions ?? [];
      expect(shown).toHaveLength(Math.min(3, new Set(played).size));
      expect(played).toEqual(expect.arrayContaining([...shown]));
    }
  });

  it('donne pour la saison en cours les mêmes champions que le profil', async () => {
    const { ids, details } = await detailsIn(activeSeason?.id ?? '');

    const profiles = await source.loadCardDetails(ids);

    expect(ids.length).toBeGreaterThan(0);
    expect(ids.map((id) => details.get(id)?.champions)).toEqual(
      ids.map((id) => profiles.get(id)?.champions),
    );
  });
});

describe('lire le bilan de saison dans la base locale', () => {
  it('donne à chaque joueur noté le bilan que calcule le domaine, avec le nom de l’édition', async () => {
    const source = supabaseSource();
    const reviews = projections.seasonReviews.filter((r) => r.seasonId === activeSeason?.id);

    const loaded = await Promise.all(
      reviews.map((r) => source.loadSeasonReview(r.seasonId, r.playerId)),
    );

    expect(reviews.some((r) => r.bestEdition !== null)).toBe(true);
    expect(loaded).toEqual(
      reviews.map(({ startRating, bestEdition, position, eventMvpTitles }) => ({
        startRating,
        bestEdition: bestEdition && {
          name: rows.editions.find((e) => e.id === bestEdition.editionId)?.name,
          gain: bestEdition.gain,
        },
        position,
        eventMvpTitles,
      })),
    );
  });
});

describe('lire la liste des événements dans la base locale', () => {
  it('donne toutes les éditions, avec leur finale, leur MVP et leur dernière journée', async () => {
    const editions = await supabaseSource().loadEditions();

    expect(editions.map((e) => e.name).sort()).toEqual(rows.editions.map((e) => e.name).sort());
    const league = rows.editions.find((e) => e.name === 'Ligue D1 #2');
    const matches = rows.matches.filter((m) => m.edition_id === league?.id);
    expect(editions.find((e) => e.editionId === league?.id)).toMatchObject({
      type: 'league_div1',
      date: '2026-02-09',
      hasPublishedResults: true,
      hasPublishedFinal: true,
      finalGames: matches
        .filter((m) => m.is_final)
        .map((m) => ({ matchNumber: m.match_number, winnerTeam: m.winner_team, isFinal: true })),
      eventMvp: 'Boussole',
      lastMatchday: Math.max(...matches.map((m) => m.matchday ?? 0)),
    });
  });

  it('dit quelles éditions sont d’une saison clôturée', async () => {
    const editions = await supabaseSource().loadEditions();

    const closed = rows.seasons.filter((s) => s.status === 'closed').map((s) => s.id);
    const expected = rows.editions.filter((e) => closed.includes(e.season_id ?? ''));
    expect(expected.length).toBeGreaterThan(0);
    expect(
      editions
        .filter((e) => e.seasonClosed)
        .map((e) => e.name)
        .sort(),
    ).toEqual(expected.map((e) => e.name).sort());
  });

  it('donne la victoire déclarée d’un événement externe, qui n’a pas de match', async () => {
    const editions = await supabaseSource().loadEditions();

    expect(editions.find((e) => e.name === 'LAN de printemps')).toMatchObject({
      location: 'Lyon',
      arrakisWon: true,
      hasPublishedResults: false,
      finalGames: [],
    });
  });
});

describe('lire une édition dans la base locale', () => {
  it('donne ses matchs complets et le classement de soirée calculé par le domaine', async () => {
    const league = rows.editions.find((e) => e.name === 'Ligue D1 #2');
    const expected = projections.editionStandings.find((s) => s.editionId === league?.id);

    const edition = await supabaseSource().loadEdition(league?.id ?? '');

    // La v1 n'avait pas de motif : celui du type s'affichera.
    expect(edition?.edition.bannerPattern).toBeNull();
    expect(edition?.matches).toHaveLength(
      rows.matches.filter((m) => m.edition_id === league?.id).length,
    );
    expect(edition?.matches.every((m) => m.lines.length === 5)).toBe(true);
    expect(edition?.standings.map((s) => [s.playerId, s.points])).toEqual(
      expected?.rows.map((r) => [r.playerId, r.points]),
    );
  });

  it('donne l’identifiant de son MVP', async () => {
    const league = rows.editions.find((e) => e.name === 'Ligue D1 #2');

    const edition = await supabaseSource().loadEdition(league?.id ?? '');

    expect(edition?.eventMvpId).toBe(rows.players.find((p) => p.nickname === 'Boussole')?.id);
  });

  it('donne les cartes de la saison de l’édition, même close, et son barème', async () => {
    const closed = rows.seasons.find((s) => s.status === 'closed');
    const past = rows.editions.find(
      (e) => e.season_id === closed?.id && rows.matches.some((m) => m.edition_id === e.id),
    );
    if (!past) throw new Error('La démonstration n’a pas d’édition jouée dans une saison close.');
    const archived = new Set(rows.players.filter((p) => p.archived).map((p) => p.id));

    const edition = await supabaseSource().loadEdition(past.id);

    expect(new Map(edition?.cards?.map((c) => [c.playerId, c.rating]))).toEqual(
      new Map(
        projections.seasonRatings
          .filter((r) => r.seasonId === past.season_id && !archived.has(r.playerId))
          .map((r) => [r.playerId, r.rating.rating]),
      ),
    );
    expect(edition?.edition.scoring).toEqual(OFFICIAL_SCORING);
  });

  it('donne les participants d’un événement externe', async () => {
    const lan = rows.editions.find((e) => e.type === 'external_event');

    const edition = await supabaseSource().loadEdition(lan?.id ?? '');

    expect(edition?.edition.arrakisWon).toBe(lan?.arrakis_won);
    expect(edition?.recaps).toEqual([]);
    expect(edition?.participants.map((p) => p.nickname).sort()).toEqual(
      rows.edition_participants
        .filter((p) => p.edition_id === lan?.id)
        .map((p) => rows.players.find((x) => x.id === p.player_id)?.nickname)
        .sort(),
    );
  });

  it('donne aux participants d’un événement externe leur note de la saison', async () => {
    const lan = rows.editions.find((e) => e.type === 'external_event');
    expect(lan?.season_id).toBe(activeSeason?.id);

    const edition = await supabaseSource().loadEdition(lan?.id ?? '');

    const ratings = (edition?.participants ?? []).map(({ playerId }) => [
      domainRatings.get(playerId),
      edition?.cards?.find((card) => card.playerId === playerId)?.rating,
    ]);
    expect(ratings.some(([rating]) => rating !== undefined)).toBe(true);
    expect(ratings.map(([, shown]) => shown)).toEqual(ratings.map(([rating]) => rating));
  });

  it('donne les inscrits d’une édition, sans leur compte Discord', async () => {
    const [first] = rows.registrations;
    const expected = rows.registrations.filter((r) => r.edition_id === first?.edition_id);

    const registered = await supabaseSource().loadRegistrations(first?.edition_id ?? '');

    expect(registered?.map((r) => [r.nickname, r.role]).sort()).toEqual(
      expected.map((r) => [r.pseudo, r.role]).sort(),
    );
    expect(JSON.stringify(registered)).not.toContain(first?.discord_user_id);
  });
});

describe('lire les notes de patch dans la base locale', () => {
  it('n’en donne aucune, et la formule d’origine : la sauvegarde n’en a pas', async () => {
    const source = supabaseSource();

    expect(await source.loadPatchNotes()).toEqual([]);
    expect(await source.loadFormulaNumber()).toBe(0);
  });
});

describe('lire un récap dans la base locale', () => {
  it('donne à une ligue ses récaps, du dernier au premier, comme le domaine', async () => {
    const league = rows.editions.find((e) => e.name === 'Ligue D1 #2');
    // Le domaine range les récaps du plus ancien au plus récent.
    const expected = projections.recaps
      .filter((recap) => recap.editionId === league?.id)
      .toReversed();

    const edition = await supabaseSource().loadEdition(league?.id ?? '');

    expect(expected.length).toBeGreaterThan(1);
    expect(edition?.recaps[0]?.eventMvp?.nickname).toBe('Boussole');
    expect(
      edition?.recaps.map(({ publicationId, winnerTeam, tierChangeCount, risers, newcomers }) => ({
        publicationId,
        winnerTeam,
        tierChangeCount,
        risers: risers.map(({ nickname: _nickname, ...riser }) => riser),
        newcomers: newcomers.map(({ nickname: _nickname, ...newcomer }) => newcomer),
      })),
    ).toEqual(
      expected.map(({ publicationId, winnerTeam, tierChangeCount, risers, newcomers }) => ({
        publicationId,
        winnerTeam,
        tierChangeCount,
        risers,
        newcomers,
      })),
    );
  });

  it('nomme les nouveaux de la première publication, comme le domaine', async () => {
    const expected = projections.recaps.find((r) => r.newcomers.length > 0);
    if (!expected) throw new Error('La démonstration n’a pas de nouveau.');

    const edition = await supabaseSource().loadEdition(expected.editionId);

    const recap = edition?.recaps.find((r) => r.publicationId === expected.publicationId);
    expect(recap?.newcomers.map(({ nickname: _nickname, ...newcomer }) => newcomer)).toEqual(
      expected.newcomers,
    );
    expect(recap?.newcomerCount).toBe(expected.newcomers.length);
  });

  it('donne à l’accueil le récap de la publication la plus récente', async () => {
    const last = projections.recaps.at(-1);
    const mvp = projections.editionStandings
      .find((standings) => standings.editionId === last?.editionId)
      ?.rows.find((row) => row.playerId === last?.eventMvpPlayerId);

    const { lastRecap } = await supabaseSource().loadHome();

    expect(lastRecap).toMatchObject({
      publicationId: last?.publicationId,
      editionId: last?.editionId,
      winnerTeam: last?.winnerTeam,
      eventMvpRole: mvp?.role ?? null,
    });
    expect(lastRecap?.risers.map((r) => r.playerId)).toEqual(last?.risers.map((r) => r.playerId));
  });

  it('mène l’ancienne adresse d’un récap à son édition', async () => {
    const source = supabaseSource();
    const last = projections.recaps.at(-1);

    expect(await source.loadRecapEdition(last?.publicationId ?? '')).toBe(last?.editionId);
    expect(await source.loadRecapEdition('00000000-0000-4000-8000-0000000000ff')).toBeNull();
  });
});
