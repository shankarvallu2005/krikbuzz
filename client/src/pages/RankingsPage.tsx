import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { PlayerAvatar } from '../components/common/PlayerAvatar';
import { TeamBadge } from '../components/common/TeamBadge';
import { getRankings } from '../services/catalogApi';

type Fmt = 't20i' | 'odi' | 'test';

export function RankingsPage() {
  const [format, setFormat] = useState<Fmt>('t20i');
  const query = useQuery({ queryKey: ['rankings'], queryFn: getRankings, staleTime: 120_000 });
  const data = query.data?.[format];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-ink dark:text-white">ICC Rankings</h1>
          <p className="text-[14px] text-muted">Demo rankings for teams, batters, and bowlers.</p>
        </div>
        <div className="flex gap-2">
          {(['t20i', 'odi', 'test'] as Fmt[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFormat(f)}
              className={`rounded-xl px-4 py-2 text-[13px] font-bold uppercase ${
                format === f
                  ? 'bg-ink text-white dark:bg-brand'
                  : 'border border-slate-200 bg-white text-ink dark:border-slate-700 dark:bg-surface dark:text-slate-200'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {data && (
        <div className="grid gap-5 lg:grid-cols-3">
          <section className="kb-card">
            <h2 className="mb-3 text-[18px] font-bold text-ink dark:text-white">Teams</h2>
            <ol className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.teams.map((t) => (
                <li key={t.shortName} className="flex items-center justify-between py-2.5 text-[14px]">
                  <Link to={`/teams/${t.shortName}`} className="flex items-center gap-2.5 font-semibold hover:text-brand">
                    <span className="w-5 text-muted">{t.rank}</span>
                    <TeamBadge team={t.shortName} size="sm" showLabel label={t.name} />
                  </Link>
                  <span className="font-bold tabular-nums text-muted">{t.rating}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="kb-card">
            <h2 className="mb-3 text-[18px] font-bold text-ink dark:text-white">Batters</h2>
            <ol className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.batters.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2.5 text-[14px]">
                  <Link to={`/players/${p.id}`} className="flex min-w-0 items-center gap-2.5 hover:text-brand">
                    <span className="w-5 shrink-0 text-muted">{p.rank}</span>
                    <PlayerAvatar name={p.name} team={p.teamShort} size="sm" />
                    <span className="min-w-0 truncate">
                      <strong className="block truncate text-ink dark:text-white">{p.name}</strong>
                      <span className="text-[12px] text-muted">{p.teamShort}</span>
                    </span>
                  </Link>
                  <span className="shrink-0 font-bold tabular-nums text-muted">{p.rating}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="kb-card">
            <h2 className="mb-3 text-[18px] font-bold text-ink dark:text-white">Bowlers</h2>
            <ol className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.bowlers.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2.5 text-[14px]">
                  <Link to={`/players/${p.id}`} className="flex min-w-0 items-center gap-2.5 hover:text-brand">
                    <span className="w-5 shrink-0 text-muted">{p.rank}</span>
                    <PlayerAvatar name={p.name} team={p.teamShort} size="sm" />
                    <span className="min-w-0 truncate">
                      <strong className="block truncate text-ink dark:text-white">{p.name}</strong>
                      <span className="text-[12px] text-muted">{p.teamShort}</span>
                    </span>
                  </Link>
                  <span className="shrink-0 font-bold tabular-nums text-muted">{p.rating}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </div>
  );
}
