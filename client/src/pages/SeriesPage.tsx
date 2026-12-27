import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Trophy } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { TeamBadge } from '../components/common/TeamBadge';
import { getTournamentDetail, getTournaments } from '../services/catalogApi';

export function SeriesPage() {
  const { id } = useParams();

  const listQuery = useQuery({
    queryKey: ['tournaments'],
    queryFn: getTournaments,
    enabled: !id,
    staleTime: 60_000,
  });

  const detailQuery = useQuery({
    queryKey: ['tournament-detail', id],
    queryFn: () => getTournamentDetail(id!),
    enabled: Boolean(id),
    staleTime: 60_000,
  });

  if (id) {
    if (detailQuery.isLoading) {
      return <div className="py-12 text-center text-[15px] text-muted">Loading tournament...</div>;
    }
    const data = detailQuery.data;
    if (!data) return <div className="py-12 text-center text-muted">Tournament not found.</div>;
    const { tournament, matches } = data;
    const tables = tournament.groups ?? [{ name: 'Points Table', standings: tournament.standings }];

    return (
      <div className="space-y-6">
        <Link to="/series" className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-muted hover:text-ink dark:hover:text-white">
          <ArrowLeft className="h-4 w-4" /> All Series
        </Link>

        <section className="kb-card">
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            <span className="rounded-md bg-brand px-2 py-0.5 font-bold text-white">{tournament.category}</span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-bold text-ink dark:bg-slate-800 dark:text-slate-200">
              {tournament.format}
            </span>
            <span className="text-muted">Season {tournament.season}</span>
          </div>
          <h1 className="mt-2 text-[28px] font-bold text-ink dark:text-white">{tournament.name}</h1>
        </section>

        {/* Groups / Points Table */}
        <div className="grid gap-5 lg:grid-cols-2">
          {tables.map((group) => (
            <section key={group.name} className="kb-card">
              <h2 className="mb-3 text-[18px] font-bold text-ink dark:text-white">{group.name}</h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[380px] text-left text-[13px]">
                  <thead className="border-b border-slate-200 text-muted dark:border-slate-700">
                    <tr>
                      <th className="pb-2 pr-2">Team</th>
                      <th className="pb-2 px-1.5 text-right">P</th>
                      <th className="pb-2 px-1.5 text-right">W</th>
                      <th className="pb-2 px-1.5 text-right">L</th>
                      <th className="pb-2 px-1.5 text-right">Pts</th>
                      <th className="pb-2 pl-1.5 text-right">NRR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {group.standings.map((row) => (
                      <tr key={row.teamShort}>
                        <td className="py-2.5 pr-2 font-semibold text-ink dark:text-white">
                          <Link to={`/teams/${row.teamShort}`} className="hover:text-brand">
                            <TeamBadge team={row.teamShort} size="sm" showLabel label={row.teamName} />
                          </Link>
                        </td>
                        <td className="px-1.5 py-2.5 text-right tabular-nums">{row.played}</td>
                        <td className="px-1.5 py-2.5 text-right tabular-nums">{row.won}</td>
                        <td className="px-1.5 py-2.5 text-right tabular-nums">{row.lost}</td>
                        <td className="px-1.5 py-2.5 text-right font-bold tabular-nums text-brand">{row.points}</td>
                        <td className="pl-1.5 py-2.5 text-right tabular-nums text-muted">{row.nrr}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>

        {/* Playoffs */}
        {tournament.playoffs && (
          <section className="kb-card">
            <h2 className="mb-3 text-[18px] font-bold text-ink dark:text-white">Playoffs &amp; Knockouts</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {tournament.playoffs.map((p) => (
                <div key={p.stage} className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
                  <div className="text-[12px] font-bold uppercase tracking-wide text-muted">{p.stage}</div>
                  <div className="mt-2 flex items-center justify-between text-[14px] font-bold text-ink dark:text-white">
                    <span>{p.teamA}</span>
                    <span className="text-[12px] font-normal text-muted">vs</span>
                    <span>{p.teamB}</span>
                  </div>
                  <div className="mt-2 text-[12px] font-semibold text-brand">{p.status}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Fixtures & Results */}
        <section className="kb-card">
          <h2 className="mb-4 text-[18px] font-bold text-ink dark:text-white">Fixtures &amp; Results</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {matches.map((m) => (
              <Link key={m.id} to={`/history/${m.id}`} className="rounded-xl border border-slate-200 p-4 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-600">
                <div className="mb-2 flex justify-between text-[12px] text-muted">
                  <span className="font-bold uppercase">{m.status}</span>
                  <span>{new Date(m.date).toLocaleDateString()}</span>
                </div>
                <div className="space-y-1.5 text-[14px] font-semibold">
                  <div className="flex justify-between">
                    <TeamBadge team={m.teamAShort} size="sm" showLabel label={m.teamAName} />
                    <span className="tabular-nums">{m.teamAScore}</span>
                  </div>
                  <div className="flex justify-between">
                    <TeamBadge team={m.teamBShort} size="sm" showLabel label={m.teamBName} />
                    <span className="tabular-nums">{m.teamBScore}</span>
                  </div>
                </div>
                {m.result && (
                  <p className="mt-2 flex items-center gap-1.5 text-[13px] font-semibold text-brand">
                    <Trophy className="h-3.5 w-3.5" /> {m.result}
                  </p>
                )}
              </Link>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-bold text-ink dark:text-white">Series &amp; Tournaments</h1>
        <p className="text-[14px] text-muted">ICC events, global T20 leagues, and bilateral series with points tables.</p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {(listQuery.data ?? []).map((t) => (
          <Link
            key={t.id}
            to={`/series/${t.id}`}
            className="kb-card flex h-full flex-col justify-between overflow-hidden hover:border-slate-300 dark:hover:border-slate-600"
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 font-bold text-ink dark:bg-slate-800 dark:text-slate-200">
                  {t.category} · {t.format}
                </span>
                <span
                  className={`shrink-0 rounded-md px-2 py-0.5 font-bold ${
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
              <h2 className="mt-3 break-words text-[19px] font-bold leading-snug text-ink dark:text-white">
                {t.name}
              </h2>
            </div>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {t.teams.slice(0, 7).map((code) => (
                <TeamBadge key={code} team={code} size="sm" />
              ))}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
