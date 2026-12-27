import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { PlayerAvatar } from '../components/common/PlayerAvatar';
import { getPlayers } from '../services/catalogApi';

export function StatsPage() {
  const query = useQuery({
    queryKey: ['players-all'],
    queryFn: () => getPlayers(),
    staleTime: 120_000,
  });

  const players = query.data?.players ?? [];
  const topRuns = [...players].sort((a, b) => b.careerRuns - a.careerRuns).slice(0, 8);
  const topWickets = [...players].sort((a, b) => b.wickets - a.wickets).slice(0, 8);
  const topSr = [...players].filter((p) => p.careerRuns >= 1500).sort((a, b) => b.strikeRate - a.strikeRate).slice(0, 8);
  const bestEcon = [...players].filter((p) => p.wickets >= 40).sort((a, b) => a.economy - b.economy).slice(0, 8);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-bold text-ink dark:text-white">Cricket Statistics</h1>
        <p className="text-[14px] text-muted">Top performers across batting and bowling leaderboards (demo stats).</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <LeaderCard title="Most Runs" items={topRuns.map((p) => ({ id: p.id, name: p.name, team: p.teamShort, value: p.careerRuns.toLocaleString() }))} />
        <LeaderCard title="Most Wickets" items={topWickets.map((p) => ({ id: p.id, name: p.name, team: p.teamShort, value: String(p.wickets) }))} />
        <LeaderCard title="Highest Strike Rate" items={topSr.map((p) => ({ id: p.id, name: p.name, team: p.teamShort, value: String(p.strikeRate) }))} />
        <LeaderCard title="Best Economy" items={bestEcon.map((p) => ({ id: p.id, name: p.name, team: p.teamShort, value: String(p.economy) }))} />
      </div>
    </div>
  );
}

function LeaderCard({
  title,
  items,
}: {
  title: string;
  items: Array<{ id: string; name: string; team: string; value: string }>;
}) {
  return (
    <section className="kb-card">
      <h2 className="mb-3 text-[18px] font-bold text-ink dark:text-white">{title}</h2>
      <ol className="divide-y divide-slate-100 dark:divide-slate-800">
        {items.map((item, idx) => (
          <li key={item.id} className="flex items-center justify-between py-2.5 text-[14px]">
            <Link to={`/players/${item.id}`} className="flex min-w-0 items-center gap-2.5 hover:text-brand">
              <span className="w-5 shrink-0 text-muted">{idx + 1}</span>
              <PlayerAvatar name={item.name} team={item.team} size="sm" />
              <span className="truncate font-semibold text-ink dark:text-white">
                {item.name} <span className="font-normal text-muted">({item.team})</span>
              </span>
            </Link>
            <span className="shrink-0 font-bold tabular-nums text-brand">{item.value}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
