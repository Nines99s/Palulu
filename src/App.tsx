import { useMemo } from 'react';
import rawData from './data/breeding-data.json';
import type { BreedingData } from './types/breeding';
import { createBreedingContext } from './lib/breeding';
import { FavoritesProvider } from './context/FavoritesContext';
import { AppNavigationProvider, useAppNavigation } from './context/AppNavigationContext';
import { HomePage } from './components/HomePage';
import { BreedingSection } from './components/BreedingSection';
import { WikiPage } from './components/WikiPage';
import { MapPage } from './components/MapPage';
import { AppHeader } from './components/AppHeader';
import './App.css';
import './personal.css';

const data = rawData as BreedingData;

function AppRoutes() {
  const ctx = useMemo(() => createBreedingContext(data), []);
  const { section, setSection } = useAppNavigation();

  if (section === 'home') {
    return (
      <div className="app">
        <HomePage
          pals={data.pals}
          breedableCount={data.meta.breedableCount}
          uniqueBreedCount={data.meta.uniqueBreedCount}
          onNavigate={setSection}
        />
      </div>
    );
  }

  if (section === 'breeding') {
    return (
      <div className="app">
        <BreedingSection ctx={ctx} onBackHome={() => setSection('home')} />
      </div>
    );
  }

  if (section === 'wiki') {
    return (
      <div className="app">
        <AppHeader
          pals={ctx.breedablePals}
          breedableCount={data.meta.breedableCount}
          uniqueBreedCount={data.meta.uniqueBreedCount}
          title="百科图鉴"
          subtitle="被动词条 · 配种机制 · 常用资料速查"
          showBack
          onBack={() => setSection('home')}
          showCollage={false}
        />
        <main className="main wiki-main">
          <WikiPage searchIndex={ctx.allSearchIndex} />
          <footer className="footer">
            <p>© {new Date().getFullYear()} Nines99 · 著作权所有</p>
          </footer>
        </main>
      </div>
    );
  }

  return (
    <div className="app app-map">
      <AppHeader
        pals={ctx.breedablePals}
        breedableCount={data.meta.breedableCount}
        uniqueBreedCount={data.meta.uniqueBreedCount}
        title="世界地图"
        subtitle="帕鲁戈斯岛全图 · 多级瓦片缩放"
        showBack
        onBack={() => setSection('home')}
        showCollage={false}
      />
      <main className="main map-main">
        <MapPage ctx={ctx} />
      </main>
    </div>
  );
}

function App() {
  return (
    <FavoritesProvider>
      <AppNavigationProvider>
        <AppRoutes />
      </AppNavigationProvider>
    </FavoritesProvider>
  );
}

export default App;
