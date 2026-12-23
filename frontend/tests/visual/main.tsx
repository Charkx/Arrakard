import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { App } from '#src/App.tsx';
import { DataProvider } from '#src/data/DataContext.tsx';
import { I18nProvider } from '#src/shared/i18n/i18n.tsx';
import '#src/styles.css';
import { inMemorySource } from '#support/site-data.ts';
import { DEMO_ADMIN, DEMO_AUTH, DEMO_SITE } from './demo-site.ts';

// Le vrai site, sur des données inventées. L'adresse à ouvrir est dans `?page=`.
const page = new URLSearchParams(location.search).get('page') ?? '/';

const root = document.getElementById('root');
if (!root) throw new Error('Élément #root introuvable.');

createRoot(root).render(
  <MemoryRouter initialEntries={[page]}>
    <I18nProvider>
      <DataProvider source={inMemorySource(DEMO_SITE)} auth={DEMO_AUTH} admin={DEMO_ADMIN}>
        <App />
      </DataProvider>
    </I18nProvider>
  </MemoryRouter>,
);
