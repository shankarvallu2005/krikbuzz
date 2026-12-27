import { Moon, Sun } from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/authContext';
import { useHeaderMeta } from '../contexts/headerContext';
import { useTheme } from '../contexts/themeContext';

const PRIMARY_NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/live', label: 'Live' },
  { to: '/fixtures', label: 'Fixtures' },
  { to: '/series', label: 'Series' },
  { to: '/rankings', label: 'Rankings' },
  { to: '/teams', label: 'Teams' },
  { to: '/players', label: 'Players' },
  { to: '/stats', label: 'Stats' },
  { to: '/news', label: 'News' },
  { to: '/completed', label: 'Completed' },
];

export function Layout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { matchMeta } = useHeaderMeta();
  const navigate = useNavigate();

  const isConnected = matchMeta?.status === 'live';

  return (
    <div className="min-h-screen overflow-x-hidden bg-canvas text-ink dark:bg-navy dark:text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      {/* Clean White Cricbuzz/CREX Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-surface">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-4">
            <NavLink to="/" className="flex shrink-0 items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-[16px] font-black text-white">
                K
              </span>
              <span className="text-[18px] font-extrabold tracking-tight text-slate-900 dark:text-white">
                Krikbuzz <span className="text-brand">Live</span>
              </span>
            </NavLink>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {matchMeta && (
              <span
                role="status"
                aria-live="polite"
                className={`hidden rounded-full px-3 py-1 text-[13px] font-medium sm:inline-flex ${
                  isConnected
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                }`}
              >
                {isConnected ? 'Connected' : 'Disconnected'}
              </span>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-[14px] font-bold text-brand dark:bg-emerald-950">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden max-w-28 truncate text-[14px] font-medium text-slate-700 lg:inline dark:text-slate-200">
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    navigate('/');
                  }}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  Logout
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <NavLink
                  to="/login"
                  className="rounded-xl border border-slate-200 px-3.5 py-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                >
                  Log in
                </NavLink>
                <NavLink
                  to="/signup"
                  className="rounded-xl bg-brand px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-emerald-700"
                >
                  Sign up
                </NavLink>
              </div>
            )}
          </div>
        </div>

        {/* Cricbuzz / CREX Platform Navigation Row */}
        <nav
          aria-label="Platform navigation"
          className="border-t border-slate-100 bg-white dark:border-slate-800 dark:bg-surface"
        >
          <div className="no-scrollbar mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 sm:px-6">
            {PRIMARY_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `shrink-0 whitespace-nowrap border-b-2 px-3 py-2.5 text-[14px] font-semibold transition-colors ${
                    isActive
                      ? 'border-brand text-brand'
                      : 'border-transparent text-slate-600 hover:text-ink dark:text-slate-400 dark:hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>

      <main id="main-content" className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
