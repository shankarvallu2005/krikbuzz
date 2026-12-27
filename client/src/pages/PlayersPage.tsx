import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Search } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { PlayerAvatar } from '../components/common/PlayerAvatar';
import { TeamBadge } from '../components/common/TeamBadge';
import { TEAM_COLORS } from '../components/common/teamTheme';
import { getPlayerProfile, getPlayers } from '../services/catalogApi';

export function PlayersPage() {
  const { id } = useParams();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('all');

  const listQuery = useQuery({
    queryKey: ['players', role, search],
    queryFn: () => getPlayers({ role: role === 'all' ? undefined : role, q: search || undefined }),
    enabled: !id,
    staleTime: 60_000,
  });

  const detailQuery = useQuery({
    queryKey: ['player-profile', id],
    queryFn: () => getPlayerProfile(id!),
    enabled: Boolean(id),
    staleTime: 60_000,
  });

  if (id) {
    if (detailQuery.isLoading) {
      return <div className="py-12 text-center text-[15px] text-muted">Loading player profile...</div>;
    }
    const data = detailQuery.data;
    if (!data) return <EmptyState title="Player not found" />;
    const { player, team } = data;
    const brand = TEAM_COLORS[player.teamShort]?.primary ?? '#0B1220';

    return (
      <div className="space-y-6">
        <Link to="/players" className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-muted hover:text-ink dark:hover:text-white">
          <ArrowLeft className="h-4 w-4" /> All Players
        </Link>

        <section
          className="rounded-[16px] p-6 text-white shadow-card"
          style={{ background: `linear-gradient(135deg, #0B1220 0%, ${brand} 100%)` }}
        >
          <div className="flex flex-wrap items-center gap-5">
            <PlayerAvatar name={player.name} team={player.teamShort} jerseyNumber={player.jerseyNumber} size="lg" />
            <div>
              <h1 className="text-[28px] font-extrabold">{player.name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-[14px] text-slate-200">
                <TeamBadge team={player.teamShort} size="sm" showLabel label={team?.name ?? player.teamName} />
                <span>{player.role}</span>
                <span>Age {player.age}</span>
                <span>Rank #{player.iccRanking}</span>
              </div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-6 border-t border-white/15 pt-4 text-[13px] text-slate-200">
            <span>Batting: <strong className="text-white">{player.battingStyle}</strong></span>
            <span>Bowling: <strong className="text-white">{player.bowlingStyle}</strong></span>
            <span>Jersey: <strong className="text-white">#{player.jerseyNumber}</strong></span>
          </div>
        </section>

        <div className="grid gap-5 md:grid-cols-2">
          <section className="kb-card">
            <h2 className="mb-4 text-[18px] font-bold text-ink dark:text-white">Batting Career</h2>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Stat label="Career Runs" value={player.careerRuns.toLocaleString()} />
              <Stat label="Average" value={String(player.average)} />
              <Stat label="Strike Rate" value={String(player.strikeRate)} />
              <Stat label="Highest Score" value={String(player.highestScore)} />
              <Stat label="50s" value={String(player.fifties)} />
              <Stat label="100s" value={String(player.hundreds)} />
            </dl>
          </section>

          <section className="kb-card">
            <h2 className="mb-4 text-[18px] font-bold text-ink dark:text-white">Bowling Career</h2>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Stat label="Wickets" value={String(player.wickets)} />
              <Stat label="Economy" value={String(player.economy)} />
              <Stat label="Best Figures" value={player.bestBowling} />
            </dl>
            <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="mb-2 text-[13px] font-semibold text-muted">Recent Form (Last 5)</div>
              <div className="flex flex-wrap gap-2">
                {player.recentForm.map((val, idx) => (
                  <span key={idx} className="rounded-lg bg-slate-100 px-3 py-1.5 text-[14px] font-bold tabular-nums text-ink dark:bg-slate-800 dark:text-white">
                    {val}
                  </span>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>
    );
  }

  const players = listQuery.data?.players ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-ink dark:text-white">Players</h1>
          <p className="text-[14px] text-muted">{listQuery.data?.total ?? players.length} player profiles with demo career statistics.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search player or team..."
              aria-label="Search players"
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-[14px] text-ink outline-none focus:border-brand dark:border-slate-700 dark:bg-surface dark:text-white"
            />
          </div>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            aria-label="Filter by role"
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-[14px] text-ink outline-none focus:border-brand dark:border-slate-700 dark:bg-surface dark:text-white"
          >
            <option value="all">All roles</option>
            <option value="batter">Batter</option>
            <option value="all-rounder">All-Rounder</option>
            <option value="wicketkeeper">Wicketkeeper</option>
            <option value="bowler">Bowler</option>
          </select>
        </div>
      </div>

      {players.length === 0 ? (
        <EmptyState title="No players found" description="Try another name or role filter." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {players.slice(0, 60).map((p) => (
            <Link key={p.id} to={`/players/${p.id}`} className="kb-card-compact hover:border-slate-300 dark:hover:border-slate-600">
              <div className="flex items-center gap-3">
                <PlayerAvatar name={p.name} team={p.teamShort} jerseyNumber={p.jerseyNumber} size="md" />
                <div className="min-w-0">
                  <h2 className="truncate text-[15px] font-bold text-ink dark:text-white">{p.name}</h2>
                  <p className="text-[12px] text-muted">{p.teamShort} · {p.role}</p>
                </div>
              </div>
              <div className="mt-3 flex justify-between border-t border-slate-100 pt-2.5 text-[12px] text-muted dark:border-slate-800">
                <span>Runs <strong className="text-ink dark:text-white">{p.careerRuns}</strong></span>
                <span>SR <strong className="text-ink dark:text-white">{p.strikeRate}</strong></span>
                <span>Wkts <strong className="text-ink dark:text-white">{p.wickets}</strong></span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className="mt-0.5 text-[22px] font-bold tabular-nums text-ink dark:text-white">{value}</dd>
    </div>
  );
}
