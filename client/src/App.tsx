import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './layouts/Layout';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { MatchPage } from './pages/MatchPage';
import { SignupPage } from './pages/SignupPage';

const LazyDevArchitecturePage = lazy(() =>
  import('./pages/DevArchitecturePage').then((m) => ({ default: m.DevArchitecturePage })),
);
const LazyMatchesDirectoryPage = lazy(() =>
  import('./pages/MatchesDirectoryPage').then((m) => ({ default: m.MatchesDirectoryPage })),
);
const LazyCatalogMatchPage = lazy(() =>
  import('./pages/CatalogMatchPage').then((m) => ({ default: m.CatalogMatchPage })),
);
const LazySeriesPage = lazy(() =>
  import('./pages/SeriesPage').then((m) => ({ default: m.SeriesPage })),
);
const LazyRankingsPage = lazy(() =>
  import('./pages/RankingsPage').then((m) => ({ default: m.RankingsPage })),
);
const LazyTeamsPage = lazy(() =>
  import('./pages/TeamsPage').then((m) => ({ default: m.TeamsPage })),
);
const LazyPlayersPage = lazy(() =>
  import('./pages/PlayersPage').then((m) => ({ default: m.PlayersPage })),
);
const LazyStatsPage = lazy(() =>
  import('./pages/StatsPage').then((m) => ({ default: m.StatsPage })),
);
const LazyNewsPage = lazy(() =>
  import('./pages/NewsPage').then((m) => ({ default: m.NewsPage })),
);

function RouteFallback() {
  return <div className="py-12 text-center text-[15px] text-muted">Loading...</div>;
}

export function App() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="live" element={<LazyMatchesDirectoryPage mode="live" />} />
          <Route path="fixtures" element={<LazyMatchesDirectoryPage mode="upcoming" />} />
          <Route path="completed" element={<LazyMatchesDirectoryPage mode="completed" />} />
          <Route path="match/:id" element={<MatchPage />} />
          <Route path="history/:id" element={<LazyCatalogMatchPage />} />
          <Route path="series" element={<LazySeriesPage />} />
          <Route path="series/:id" element={<LazySeriesPage />} />
          <Route path="rankings" element={<LazyRankingsPage />} />
          <Route path="teams" element={<LazyTeamsPage />} />
          <Route path="teams/:shortName" element={<LazyTeamsPage />} />
          <Route path="players" element={<LazyPlayersPage />} />
          <Route path="players/:id" element={<LazyPlayersPage />} />
          <Route path="stats" element={<LazyStatsPage />} />
          <Route path="news" element={<LazyNewsPage />} />
          <Route path="dev/architecture" element={<LazyDevArchitecturePage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="signup" element={<SignupPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export default App;
