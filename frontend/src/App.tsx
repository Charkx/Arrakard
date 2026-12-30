import { useState } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { BottomBar } from './shared/components/BottomBar.tsx';
import { ErrorBoundary } from './shared/components/ErrorBoundary.tsx';
import { Footer } from './shared/components/Footer.tsx';
import { Navbar } from './shared/components/Navbar.tsx';
import { Flux } from './shared/flux/Flux.tsx';
import { focusArea, useLostFocus } from './shared/focus.ts';
import { useI18n } from './shared/i18n/i18n.tsx';
import { usePageScroll } from './shared/scroll.ts';
import { AdminPage } from './features/admin/AdminPage.tsx';
import { ChannelsPage } from './features/admin/ChannelsPage.tsx';
import { EditionFormPage } from './features/admin/EditionFormPage.tsx';
import { MatchCorrectionPage } from './features/admin/MatchCorrectionPage.tsx';
import { MatchEntryPage } from './features/admin/MatchEntryPage.tsx';
import { ProfilesPage } from './features/admin/ProfilesPage.tsx';
import { TeamsPage } from './features/admin/TeamsPage.tsx';
import { AccountArea } from './features/auth/AccountArea.tsx';
import { LoginPage } from './features/auth/LoginPage.tsx';
import { CommentatorSheetPage } from './features/commentator-sheet/CommentatorSheetPage.tsx';
import { ComparePage } from './features/compare/ComparePage.tsx';
import { EditionPage } from './features/edition/EditionPage.tsx';
import { EditionsPage } from './features/editions/EditionsPage.tsx';
import { GalleryPage } from './features/gallery/GalleryPage.tsx';
import { HomePage } from './features/home/HomePage.tsx';
import { HowItWorksPage } from './features/how-it-works/HowItWorksPage.tsx';
import { NotFoundPage } from './features/not-found/NotFoundPage.tsx';
import { PatchNotesPage } from './features/patch-notes/PatchNotesPage.tsx';
import { PlayerPage } from './features/player/PlayerPage.tsx';
import { RecapPage } from './features/recap/RecapPage.tsx';
import { QuickSearch } from './features/search/QuickSearch.tsx';
import { SeasonPage } from './features/season/SeasonPage.tsx';
import { TeamPage } from './features/team/TeamPage.tsx';

/** Le site : ses barres, la page de l'adresse et le pied de page. Adresses de la v1. */
export function App() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  usePageScroll();
  // Le lien suivi a disparu avec sa page : le clavier repart du contenu de la nouvelle.
  // Un lien des barres, lui, est toujours là : il garde le focus. Tant que rien n'a eu le
  // focus (une première visite redirigée), Tab doit commencer en haut de la page.
  const [hasBeenFocused, setHasBeenFocused] = useState(false);
  const main = useLostFocus<HTMLElement>(hasBeenFocused ? pathname : undefined);

  return (
    <div
      className="site"
      onFocus={() => {
        setHasBeenFocused(true);
      }}
    >
      {/* Avant le reste : flux.css couvre davantage ce qui le suit quand il est plein. */}
      <Flux intensity={pathname === '/' ? 'full' : 'dimmed'} />
      <a
        className="skip-link"
        href="#content"
        onClick={(event) => {
          // Sans changer l'adresse : elle sert au routeur, et se partage.
          event.preventDefault();
          focusArea(main.current);
        }}
      >
        {t('nav.skip')}
      </a>
      <Navbar search={<QuickSearch />} account={<AccountArea />} />
      <main ref={main} id="content" className="main-content">
        <ErrorBoundary resetKey={pathname}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/seasons" element={<SeasonPage />} />
            <Route path="/seasons/:seasonId" element={<SeasonPage />} />
            <Route path="/players" element={<GalleryPage />} />
            <Route path="/player/:id" element={<PlayerPage />} />
            <Route path="/compare" element={<ComparePage />} />
            <Route path="/team/:id" element={<TeamPage />} />
            <Route path="/events" element={<EditionsPage />} />
            <Route path="/event/:id" element={<EditionPage />} />
            <Route path="/event/:id/sheet/:teamA/:teamB" element={<CommentatorSheetPage />} />
            <Route path="/recap/:id" element={<RecapPage />} />
            {/* Les adresses d'avant la page Saisons : des liens partagés y mènent encore. */}
            <Route path="/leaderboard" element={<ToSeason />} />
            <Route path="/album" element={<ToSeason />} />
            <Route path="/album/:seasonId" element={<ToSeason />} />
            <Route path="/patch-notes" element={<PatchNotesPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/admin/teams" element={<TeamsPage />} />
            <Route path="/admin/profiles" element={<ProfilesPage />} />
            <Route path="/admin/channels" element={<ChannelsPage />} />
            <Route path="/admin/editions/new" element={<EditionFormPage />} />
            <Route path="/admin/editions/:editionId" element={<EditionFormPage />} />
            <Route path="/admin/editions/:editionId/match" element={<MatchEntryPage />} />
            <Route
              path="/admin/editions/:editionId/match/:matchId"
              element={<MatchCorrectionPage />}
            />
            {/* Le fichier du site, servi tel quel par l'hébergeur : c'est l'accueil. */}
            <Route path="/index.html" element={<Navigate to="/" replace />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </ErrorBoundary>
      </main>
      <Footer />
      <BottomBar />
    </div>
  );
}

/** Mène à la même saison, avec le rôle et le tri de l'ancien lien. */
function ToSeason() {
  const { seasonId } = useParams();
  const { search } = useLocation();
  return (
    <Navigate to={`/seasons${seasonId === undefined ? '' : `/${seasonId}`}${search}`} replace />
  );
}
