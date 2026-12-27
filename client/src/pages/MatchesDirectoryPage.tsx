import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { TeamBadge } from '../components/common/TeamBadge';
import { getMatches } from '../services/api';
import { getCatalogMatches, getTournaments } from '../services/catalogApi';

export function MatchesDirectoryPage({ mode }: { mode: 'live' | 'upcoming' | 'completed' }) {
  const [search, setSearch] = useState('');
  const [tournament, setTournament] = useState('');

  const catalogQuery = useQuery({
    queryKey: ['catalog-matches', mode, tournament],
    queryFn: () => getCatalogMatches({ status: mode, tournament: tournament || undefined, limit: 80 }),
    refetchInterval: mode === 'live' ? 4000 : false,
    staleTime: mode === 'live' ? 0 : 60_000,
  });
  const tournamentsQuery = useQuery({
    queryKey: ['tournaments'],
    queryFn: getTournaments,
    staleTime: 120_000,
  });
  const dbMatchesQuery = useQuery({
    queryKey: ['matches'],
    queryFn: getMatches,
    enabled: mode === 'live' || mode === 'upcoming',
    refetchInterval: mode === 'live' ? 5000 : 30_000,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = catalogQuery.data?.matches ?? [];
    if (!q) return list;
    return list.filter(
      (m) =>
        m.teamAName.toLowerCase().includes(q) ||
        m.teamBName.toLowerCase().includes(q) ||
        m.tournamentName.toLowerCase().includes(q) ||
        m.venue.toLowerCase().includes(q),
    );
  }, [catalogQuery.data, search]);

  const dbMatches = useMemo(() => {
    if (mode === 'completed') return [];
    const list = dbMatchesQuery.data ?? [];
    if (mode === 'live') {
      return list.filter(
        (m) => m.lifecycleState !== 'FINISHED' && m.status !== 'completed' && m.lifecycleState !== 'UPCOMING' && m.status !== 'upcoming',
      );
    }
    return list.filter((m) => m.lifecycleState === 'UPCOMING' || m.status === 'upcoming');
  }, [dbMatchesQuery.data, mode]);

  const heading =
    mode === 'live'
      ? 'Live Matches'
      : mode === 'upcoming'
        ? 'Upcoming Fixtures'
        : 'Completed Matches';
  const emptyTitle =
    mode === 'live'
      ? 'No live matches currently'
      : mode === 'upcoming'
        ? 'No upcoming fixtures'
        : 'No completed matches match your filter';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-ink dark:text-white">{heading}</h1>
          <p className="text-[14px] text-muted">
            {filtered.length + dbMatches.length} match{filtered.length + dbMatches.length === 1 ? '' : 'es'} across global tournaments
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search team, venue, series..."
              aria-label="Search matches"
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-[14px] text-ink outline-none focus:border-brand dark:border-slate-700 dark:bg-surface dark:text-white"
            />
          </div>

          <select
            value={tournament}
            onChange={(e) => setTournament(e.target.value)}
            aria-label="Filter by tournament"
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-[14px] text-ink outline-none focus:border-brand dark:border-slate-700 dark:bg-surface dark:text-white"
          >
            <option value="">All tournaments</option>
            {(tournamentsQuery.data ?? []).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {catalogQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="kb-card-compact h-40 animate-pulse bg-slate-100 dark:bg-slate-800/60" />
          ))}
        </div>
      ) : filtered.length === 0 && dbMatches.length === 0 ? (
        <EmptyState title={emptyTitle} description="Try clearing the search or tournament filter." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {dbMatches.map((m) => {
            const inn1 = m.innings.find((i) => i.innings === 1);
            const inn2 = m.innings.find((i) => i.innings === 2);
            return (
              <Link
                key={m.matchId}
                to={`/match/${m.matchId}`}
                className="kb-card-compact block border-l-4 border-l-red-600 hover:border-slate-300 dark:hover:border-slate-600"
              >
                <div className="flex items-center justify-between text-[12px]">
                  <span className="rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                    {mode === 'live' ? 'LIVE · SIMULATOR' : 'UPCOMING'}
                  </span>
                  <span className="text-muted">{m.format}</span>
                </div>
                <div className="mt-3 space-y-2 text-[15px] font-semibold">
                  <div className="flex justify-between">
                    <TeamBadge team={m.shortNames?.[0] ?? m.teams[0]} showLabel label={m.teams[0]} size="sm" />
                    <span className="tabular-nums text-ink dark:text-white">
                      {inn1 ? `${inn1.runs}/${inn1.wickets}` : '—'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <TeamBadge team={m.shortNames?.[1] ?? m.teams[1]} showLabel label={m.teams[1]} size="sm" />
                    <span className="tabular-nums text-ink dark:text-white">
                      {inn2 ? `${inn2.runs}/${inn2.wickets}` : '—'}
                    </span>
                  </div>
                </div>
                <p className="mt-2.5 text-[13px] text-muted">{m.venue}</p>
              </Link>
            );
          })}

          {filtered.map((m) => (
            <Link
              key={m.id}
              to={`/history/${m.id}`}
              className="kb-card-compact flex h-full flex-col justify-between overflow-hidden hover:border-slate-300 dark:hover:border-slate-600"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[12px] text-muted">
                  <span className="min-w-0 truncate font-semibold text-ink dark:text-slate-200">{m.tournamentName}</span>
                  <span className="shrink-0">{m.format}</span>
                </div>
                <div className="mt-3 space-y-2 text-[14px]">
                  <div className="flex items-center justify-between gap-2 font-semibold">
                    <TeamBadge team={m.teamAShort} showLabel label={m.teamAName} size="sm" />
                    <span className="shrink-0 tabular-nums text-ink dark:text-white">
                      {m.teamAScore.replace(/\s*\(/, '  (')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 font-semibold">
                    <TeamBadge team={m.teamBShort} showLabel label={m.teamBName} size="sm" />
                    <span className="shrink-0 tabular-nums text-ink dark:text-white">
                      {m.teamBScore.replace(/\s*\(/, '  (')}
                    </span>
                  </div>
                </div>
              </div>
              <div className="mt-2.5 border-t border-slate-100 pt-2 dark:border-slate-800">
                <p className="flex items-center gap-1.5 text-[12px] font-semibold text-brand">
                  {m.status === 'completed' && <Trophy className="h-3.5 w-3.5 shrink-0" />}
                  <span className="leading-snug">{m.statusLine ?? m.result ?? new Date(m.date).toLocaleDateString()}</span>
                </p>
                {m.status === 'completed' && m.playerOfTheMatch && (
                  <p className="mt-1 truncate text-[12px] text-muted">
                    POTM: <strong className="text-ink dark:text-slate-200">{m.playerOfTheMatch.name}</strong> ({m.playerOfTheMatch.stats})
                  </p>
                )}
                {m.status === 'live' && m.liveDetail?.striker && (
                  <p className="mt-1 truncate text-[12px] text-muted">
                    {m.liveDetail.striker} · {m.liveDetail.bowler} · P&apos;ship {m.liveDetail.partnership}
                  </p>
                )}
                <div className="mt-1 flex items-center justify-between gap-2 text-[12px] text-muted">
                  <span className="truncate">{m.venue}, {m.city}</span>
                  {m.status === 'completed' && (
                    <span className="shrink-0 font-semibold text-brand">Scorecard →</span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
