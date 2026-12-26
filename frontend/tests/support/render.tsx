import { useEffect } from 'react';
import { act, render } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate, type NavigateFunction } from 'react-router-dom';
import { App } from '#src/App.tsx';
import { DataProvider } from '#src/data/DataContext.tsx';
import type { LeaderboardData } from '#src/features/leaderboard/leaderboard.ts';
import { I18nProvider } from '#src/shared/i18n/i18n.tsx';
import { inMemorySource, NOBODY, REFUSED, type SiteData } from './site-data.ts';

export * from './site-data.ts';

let navigate: NavigateFunction | undefined;

/** Le bouton Retour du navigateur. */
export const goBack = () => {
  act(() => void navigate?.(-1));
};

/** Va à une autre adresse du site, sans le rouvrir. */
export const goTo = (address: string) => {
  act(() => void navigate?.(address));
};

/** Affiche l'adresse courante, pour vérifier où le site mène. */
function Address() {
  const { pathname, search } = useLocation();
  const currentNavigate = useNavigate();
  useEffect(() => {
    navigate = currentNavigate;
  });
  return <output data-testid="address">{pathname + search}</output>;
}

/** Ouvre le site à une adresse, avec ses données. */
export function openSite(address: string, data: LeaderboardData | 'fails' | SiteData = {}) {
  const site: SiteData = data === 'fails' || 'entries' in data ? { leaderboard: data } : data;
  return render(
    <MemoryRouter initialEntries={[address]}>
      <I18nProvider>
        <DataProvider
          source={inMemorySource(site)}
          auth={site.auth ?? NOBODY}
          admin={site.admin ?? REFUSED}
        >
          <App />
          <Address />
        </DataProvider>
      </I18nProvider>
    </MemoryRouter>,
  );
}
