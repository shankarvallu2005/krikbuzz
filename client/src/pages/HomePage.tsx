import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { PlayerAvatar } from '../components/common/PlayerAvatar';
import { TeamBadge } from '../components/common/TeamBadge';
import { FALLBACK_MATCH } from '../constants';
import { getMatches } from '../services/api';
import { getCatalogMatches, getCatalogOverview } from '../services/catalogApi';
import type { Match } from '../types';

function scoreOf(match: Match, innNum: number): string {
  const inn = match.innings.find((i) => i.innings === innNum);
  if (!inn) return 'Yet to bat';
  return `${inn.runs}/${inn.wickets} (${Math.floor(inn.legalBalls / 6)}.${inn.legalBalls % 6})`;
}

function formatScoreText(raw: string): ReactNode {
  const m = raw.match(/^(\d+\/\d+)\s*\(([^)]+)\)$/);
  if (!m) return raw;
  return (
    <span className="inline-flex items-baseline gap-1.5 tabular-nums">
      <span className="font-bold text-ink dark:text-white">{m[1]}</span>
      <span className="text-[12px] font-medium text-muted">({m[2]})</span>
    </span>
  );
}

function ballPillStyle(token: string, isLatest: boolean): string {
  const t = token.toLowerCase();
  const ring = isLatest ? ' ring-2 ring-emerald-500 ring-offset-1 scale-105' : '';
  if (t === 'w') return `bg-red-600 text-white${ring}`;
  if (t === '6') return `bg-purple-600 text-white${ring}`;
  if (t === '4') return `bg-orange-500 text-white${ring}`;
  if (t === 'wd') return `bg-yellow-400 text-slate-950${ring}`;
  if (t === 'nb') return `bg-pink-500 text-white${ring}`;
  if (t === '0' || t === '.') return `bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200${ring}`;
  return `bg-blue-600 text-white${ring}`;
}

export function HomePage() {
  const dbMatchesQuery = useQuery({
    queryKey: ['matches'],
    queryFn: getMatches,
    refetchInterval: 4000,
  });
  const overviewQuery = useQuery({
    queryKey: ['catalog-overview'],
    queryFn: getCatalogOverview,
    refetchInterval: 4000,
  });
  const liveCatalogQuery = useQuery({
    queryKey: ['catalog-live'],
    queryFn: () => getCatalogMatches({ status: 'live', limit: 6 }),
    refetchInterval: 4000,
  });
  const upcomingCatalogQuery = useQuery({
    queryKey: ['catalog-upcoming'],
    queryFn: () => getCatalogMatches({ status: 'upcoming', limit: 6 }),
    staleTime: 60_000,
  });
  const completedCatalogQuery = useQuery({
    queryKey: ['catalog-completed-home'],
    queryFn: () => getCatalogMatches({ status: 'completed', limit: 6 }),
    staleTime: 60_000,
  });

  const dbMatches =
    dbMatchesQuery.data && dbMatchesQuery.data.length > 0
      ? dbMatchesQuery.data
      : !dbMatchesQuery.isLoading
        ? [FALLBACK_MATCH as unknown as Match]
        : [];
  const dbLive = dbMatches.filter((m) => m.lifecycleState !== 'FINISHED' && m.status !== 'completed' && m.lifecycleState !== 'UPCOMING' && m.status !== 'upcoming');
  const overview = overviewQuery.data;

  return (
    <div className="space-y-7">
      {/* Live Matches Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[28px] font-bold tracking-tight text-ink dark:text-white">
              Live Matches
            </h1>
            {overview && (
              <p className="text-[13px] text-muted">
                {overview.counts.liveMatches + dbLive.length} live · {overview.counts.upcomingMatches + dbMatches.filter((m) => m.lifecycleState === 'UPCOMING' || m.status === 'upcoming').length} upcoming · {overview.counts.completedMatches + dbMatches.filter((m) => m.lifecycleState === 'FINISHED' || m.status === 'completed').length} completed · {overview.counts.players} players · {overview.counts.teams} teams
              </p>
            )}
          </div>
          <Link to="/live" className="inline-flex items-center gap-1 text-[14px] font-semibold text-brand hover:underline">
            View all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {/* Primary Real-Time DB Simulator Match */}
          {dbLive.map((match) => {
            const innNum = match.currentInnings >= 2 ? 2 : 1;
            const battingName = innNum === 1 ? match.teams[0] : match.teams[1];
            const innLabel =
              match.lifecycleState === 'INNINGS_BREAK'
                ? 'Innings Break'
                : innNum === 2 && match.target
                  ? `${battingName} batting · Target ${match.target}`
                  : `${battingName} batting · ${innNum === 2 ? '2nd Inn' : '1st Inn'}`;
            return (
              <Link
                key={match.matchId}
                to={`/match/${match.matchId}`}
                className="kb-card-compact group flex h-full flex-col justify-between border-l-4 border-l-red-600 transition-colors hover:border-slate-300 dark:hover:border-slate-600"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
                    </span>
                    {match.lifecycleState === 'INNINGS_BREAK' ? 'INNINGS BREAK' : 'LIVE · REAL-TIME'}
                  </span>
                  <span className="text-[12px] font-medium text-muted">{match.format}</span>
                </div>
                <div className="mt-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[15px] font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      <TeamBadge team={match.shortNames?.[0] ?? match.teams[0]} showLabel label={match.teams[0]} />
                      {innNum === 1 && match.lifecycleState !== 'INNINGS_BREAK' && (
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          Bat
                        </span>
                      )}
                    </span>
                    {formatScoreText(scoreOf(match, 1))}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[15px] font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      <TeamBadge team={match.shortNames?.[1] ?? match.teams[1]} showLabel label={match.teams[1]} />
                      {innNum === 2 && match.lifecycleState !== 'INNINGS_BREAK' && (
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          Bat
                        </span>
                      )}
                    </span>
                    {formatScoreText(scoreOf(match, 2))}
                  </div>
                </div>
                <p className="mt-3 text-[13px] font-medium text-ink dark:text-slate-200">{innLabel}</p>
                <p className="mt-0.5 text-[12px] text-muted">{match.venue}</p>
              </Link>
            );
          })}

          {/* Showcase Live Matches */}
          {(liveCatalogQuery.data?.matches ?? []).slice(0, 5).map((match) => (
            <Link
              key={match.id}
              to={`/history/${match.id}`}
              className="kb-card-compact group flex h-full flex-col justify-between transition-colors hover:border-slate-300 dark:hover:border-slate-600"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-red-600 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
                    </span>
                    LIVE · {match.format}
                  </span>
                  <span className="min-w-0 truncate text-[12px] font-medium text-muted">{match.tournamentName}</span>
                </div>
                <div className="mt-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[15px] font-semibold">
                    <TeamBadge team={match.teamAShort} showLabel label={match.teamAName} />
                    <span className="shrink-0">{formatScoreText(match.teamAScore)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[15px] font-semibold">
                    <TeamBadge team={match.teamBShort} showLabel label={match.teamBName} />
                    <span className="shrink-0">{formatScoreText(match.teamBScore)}</span>
                  </div>
                </div>
              </div>
              <div className="mt-3 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                <p className="text-[12px] font-semibold leading-snug text-brand">
                  {match.statusLine ?? match.result}
                </p>
                {match.liveDetail && (
                  <p className="mt-1 truncate text-[11px] text-muted">
                    {match.liveDetail.striker
                      ? `${match.liveDetail.striker}${typeof match.liveDetail.strikerRuns === 'number' ? ` ${match.liveDetail.strikerRuns}(${match.liveDetail.strikerBalls ?? 0})` : ''}`
                      : `P'ship ${match.liveDetail.partnership}`}
                    {match.liveDetail.bowler
                      ? ` · ${match.liveDetail.bowler}${typeof match.liveDetail.bowlerWickets === 'number' ? ` ${match.liveDetail.bowlerWickets}/${match.liveDetail.bowlerRuns ?? 0}` : ''}`
                      : ''}
                  </p>
                )}
                {match.liveDetail && match.format !== 'Test' && (() => {
                  const cur = match.liveDetail.currentOverBalls ?? [];
                  const pills = cur.length > 0 ? cur : match.liveDetail.lastOverBalls;
                  const label = cur.length > 0 ? 'This ov:' : 'Last ov:';
                  if (pills.length === 0) return null;
                  return (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                      <span className="mr-0.5">{label}</span>
                      {pills.map((b, i) => (
                        <span
                          key={`${match.liveDetail?.lastBallSeq ?? 0}-${i}-${b}`}
                          className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-bold transition-transform ${ballPillStyle(b, i === pills.length - 1)}`}
                        >
                          {b}
                        </span>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Trending Series / Tournaments */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[22px] font-bold text-ink dark:text-white">Trending Series</h2>
          <Link to="/series" className="inline-flex items-center gap-1 text-[14px] font-semibold text-brand hover:underline">
            All series <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(overview?.trendingSeries ?? []).map((t) => (
            <Link
              key={t.id}
              to={`/series/${t.id}`}
              className="kb-card-compact flex h-full flex-col justify-between overflow-hidden hover:border-slate-300 dark:hover:border-slate-600"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-ink dark:bg-slate-800 dark:text-slate-200">
                    {t.format}
                  </span>
                  <span
                    className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                      t.status === 'Live'
                        ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                        : t.status === 'Upcoming'
                          ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {t.status ?? t.season}
                  </span>
                </div>
                <h3 className="mt-3 break-words text-[17px] font-bold leading-snug text-ink dark:text-white">
                  {t.name}
                </h3>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-1.5 pt-2">
                {t.teams.slice(0, 6).map((code) => (
                  <TeamBadge key={code} team={code} size="sm" />
                ))}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Latest Results (Completed) + Upcoming */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[22px] font-bold text-ink dark:text-white">Latest Results</h2>
            <Link to="/completed" className="text-[14px] font-semibold text-brand hover:underline">
              50+ History →
            </Link>
          </div>
          {(completedCatalogQuery.data?.matches ?? []).length === 0 ? (
            <EmptyState title="No completed matches yet" />
          ) : (
            <div className="space-y-3">
              {(completedCatalogQuery.data?.matches ?? []).slice(0, 4).map((m) => (
                <Link key={m.id} to={`/history/${m.id}`} className="kb-card-compact block hover:border-slate-300 dark:hover:border-slate-600">
                  <div className="mb-2 flex items-center justify-between text-[12px] text-muted">
                    <span className="truncate font-medium">{m.tournamentName}</span>
                    <span>{m.format}</span>
                  </div>
                  <div className="space-y-1.5 text-[14px]">
                    <div className="flex justify-between font-semibold">
                      <TeamBadge team={m.teamAShort} showLabel label={m.teamAName} size="sm" />
                      <span className="tabular-nums text-ink dark:text-white">{m.teamAScore}</span>
                    </div>
                    <div className="flex justify-between font-semibold">
                      <TeamBadge team={m.teamBShort} showLabel label={m.teamBName} size="sm" />
                      <span className="tabular-nums text-ink dark:text-white">{m.teamBScore}</span>
                    </div>
                  </div>
                  {m.result && (
                    <p className="mt-2 flex items-center gap-1.5 text-[13px] font-semibold text-brand">
                      <Trophy className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{m.result}</span>
                    </p>
                  )}
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[22px] font-bold text-ink dark:text-white">Upcoming Fixtures</h2>
            <Link to="/fixtures" className="text-[14px] font-semibold text-brand hover:underline">
              Full schedule →
            </Link>
          </div>
          {(upcomingCatalogQuery.data?.matches ?? []).length === 0 ? (
            <EmptyState title="No upcoming fixtures" />
          ) : (
            <div className="space-y-3">
              {(upcomingCatalogQuery.data?.matches ?? []).slice(0, 4).map((m) => (
                <div key={m.id} className="kb-card-compact flex h-full flex-col justify-between">
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2 text-[12px]">
                      <span className="min-w-0 truncate font-medium text-muted">{m.tournamentName}</span>
                      <span className="shrink-0 rounded-md bg-blue-50 px-2 py-0.5 font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                        Scheduled
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[15px] font-bold text-ink dark:text-white">
                      <TeamBadge team={m.teamAShort} showLabel label={m.teamAName} size="sm" />
                      <span className="text-[12px] font-medium text-muted">vs</span>
                      <TeamBadge team={m.teamBShort} showLabel label={m.teamBName} size="sm" />
                    </div>
                  </div>
                  <div className="mt-2.5 border-t border-slate-100 pt-2 text-[12px] dark:border-slate-800">
                    <div className="font-semibold text-brand">{m.statusLine ?? m.teamBScore}</div>
                    <div className="truncate text-muted">{m.venue}, {m.city}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Rankings Snapshot & Featured Players */}
      <div className="grid gap-6 lg:grid-cols-10">
        <section className="kb-card lg:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[20px] font-bold text-ink dark:text-white">ICC T20I Rankings</h2>
            <Link to="/rankings" className="text-[13px] font-semibold text-brand hover:underline">
              Full →
            </Link>
          </div>
          <ol className="divide-y divide-slate-100 dark:divide-slate-800">
            {(overview?.rankings.teams ?? []).slice(0, 5).map((t) => (
              <li key={t.shortName} className="flex items-center justify-between py-2.5 text-[14px]">
                <span className="flex items-center gap-2.5 font-semibold text-ink dark:text-white">
                  <span className="w-4 text-muted">{t.rank}</span>
                  <TeamBadge team={t.shortName} size="sm" showLabel label={t.name} />
                </span>
                <span className="font-bold tabular-nums text-muted">{t.rating}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="kb-card lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[20px] font-bold text-ink dark:text-white">Featured Players</h2>
            <Link to="/players" className="text-[13px] font-semibold text-brand hover:underline">
              All {overview?.counts.players ?? 220}+ players →
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {(overview?.featuredPlayers ?? []).slice(0, 6).map((p) => (
              <Link
                key={p.id}
                to={`/players/${p.id}`}
                className="flex items-center gap-3 rounded-xl border border-slate-100 p-3 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700"
              >
                <PlayerAvatar name={p.name} team={p.teamShort} jerseyNumber={p.jerseyNumber} size="sm" />
                <div className="min-w-0">
                  <div className="truncate text-[14px] font-bold text-ink dark:text-white">{p.name}</div>
                  <div className="truncate text-[12px] text-muted">{p.teamShort} · {p.role} · {p.careerRuns} runs</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>

      {/* Latest News */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[22px] font-bold text-ink dark:text-white">Latest News</h2>
          <Link to="/news" className="text-[14px] font-semibold text-brand hover:underline">
            All stories →
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(overview?.news ?? []).map((article) => (
            <Link key={article.id} to="/news" className="kb-card-compact hover:border-slate-300 dark:hover:border-slate-600">
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-ink dark:bg-slate-800 dark:text-slate-200">
                {article.tag}
              </span>
              <h3 className="mt-2.5 text-[15px] font-bold leading-snug text-ink dark:text-white">
                {article.title}
              </h3>
              <p className="mt-1.5 line-clamp-2 text-[13px] text-muted">{article.summary}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
