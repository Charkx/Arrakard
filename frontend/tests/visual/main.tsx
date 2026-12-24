import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { App } from '#src/App.tsx';
import { DataProvider } from '#src/data/DataContext.tsx';
import { I18nProvider } from '#src/shared/i18n/i18n.tsx';
import '#src/styles.css';
import { inMemorySource, NOBODY } from '#support/site-data.ts';
import { DEMO_ACCOUNTS, DEMO_ADMIN, DEMO_ADMINS, DEMO_HOMES, DEMO_SITE } from './demo-site.ts';

// Le vrai site, sur des données inventées. L'adresse à ouvrir est dans `?page=`,
// le compte connecté dans `?account=`. L'accueil et l'admin ont plusieurs états :
// `/?home=…`, `/admin?drafts=…`.
const params = new URLSearchParams(location.search);
const page = params.get('page') ?? '/';
const auth = DEMO_ACCOUNTS[params.get('account') ?? ''] ?? NOBODY;

const pageParams = new URL(page, location.origin).searchParams;
const home = pageParams.get('home') ?? 'inhouse';
const admin = DEMO_ADMINS[pageParams.get('drafts') ?? ''] ?? DEMO_ADMIN;

const root = document.getElementById('root');
if (!root) throw new Error('Élément #root introuvable.');

createRoot(root).render(
  <MemoryRouter initialEntries={[page]}>
    <I18nProvider>
      <DataProvider
        source={inMemorySource({ ...DEMO_SITE, home: DEMO_HOMES[home] ?? {} })}
        auth={auth}
        admin={admin}
      >
        <App />
      </DataProvider>
    </I18nProvider>
  </MemoryRouter>,
);
