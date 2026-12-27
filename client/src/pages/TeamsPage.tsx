import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Trophy } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { PlayerAvatar } from '../components/common/PlayerAvatar';
import { TeamBadge } from '../components/common/TeamBadge';
import { getTeamProfile, getTeams } from '../services/catalogApi';

export function TeamsPage() {
  const { shortName } = useParams();

  const listQuery = useQuery({
    queryKey: ['teams'],
    queryFn: getTeams,
    enabled: !shortName,
    staleTime: 120_000,
  });

  const profileQuery = useQuery({
    queryKey: ['team-profile', shortName],
    queryFn: () => getTeamProfile(shortName!),
    enabled: Boolean(shortName),
    staleTime: 60_000,
  });

  if (shortName) {
    if (profileQuery.isLoading) {
      return <div className="py-12 text-center text-[15px] text-muted">Loading team profile...</div>;
    }
    const data = profileQuery.data;
    if (!data) return <div className="py-12 text-center text-muted">Team not found.</div>;
    const { team, squad, recentMatches } = data;

    return (
      <div className="space-y-6">
        <Link to="/teams" className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-muted hover:text-ink dark:hover:text-white">
          <ArrowLeft className="h-4 w-4" /> All Teams
        </Link>

        {/* Branded Team Header */}
        <section
          className="rounded-[16px] p-6 text-white shadow-card"
          style={{ background: `linear-gradient(135deg, #0B1220 0%, ${team.primaryColor} 100%)` }}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <TeamBadge team={team.shortName} size="lg" />
              <div>
                <h1 className="text-[28px] font-extrabold leading-tight">{team.name}</h1>
                <p className="text-[14px] text-slate-200">{team.stadium}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {team.form.map((f, i) => (
                <span
                  key={i}
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-md text-[12px] font-bold ${
                    f === 'W' ? 'bg-emerald-500 text-white' : f === 'L' ? 'bg-red-500 text-white' : 'bg-slate-500 text-white'
                  }`}
                >
                  {f}
                </span>
              ))}
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-white/15 pt-4 text-[13px] sm:grid-cols-5">
            <div><dt className="text-slate-300">Captain</dt><dd className="font-bold">{team.captain}</dd></div>
            <div><dt className="text-slate-300">Coach</dt><dd className="font-bold">{team.coach}</dd></div>
            <div><dt className="text-slate-300">T20I Rank</dt><dd className="font-bold">#{team.iccRanking.t20i}</dd></div>
            <div><dt className="text-slate-300">ODI Rank</dt><dd className="font-bold">#{team.iccRanking.odi}</dd></div>
            <div><dt className="text-slate-300">Win %</dt><dd className="font-bold">{team.winPct}%</dd></div>
          </dl>
        </section>

        {/* Squad */}
        <section className="kb-card">
          <h2 className="mb-4 text-[20px] font-bold text-ink dark:text-white">Squad ({squad.length})</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {squad.map((p) => (
              <Link
                key={p.id}
                to={`/players/${p.id}`}
                className="flex items-center gap-3 rounded-xl border border-slate-100 p-3 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-600"
              >
                <PlayerAvatar name={p.name} team={team.shortName} jerseyNumber={p.jerseyNumber} size="sm" />
                <div className="min-w-0">
                  <div className="truncate text-[14px] font-bold text-ink dark:text-white">{p.name}</div>
                  <div className="text-[12px] text-muted">{p.role} · {p.battingStyle}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Recent Matches */}
        <section className="kb-card">
          <h2 className="mb-4 text-[20px] font-bold text-ink dark:text-white">Recent Matches</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {recentMatches.map((m) => (
              <Link key={m.id} to={`/history/${m.id}`} className="rounded-xl border border-slate-200 p-4 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-600">
                <div className="mb-2 flex justify-between text-[12px] text-muted">
                  <span>{m.tournamentName}</span>
                  <span>{m.format}</span>
                </div>
                <div className="space-y-1 text-[14px] font-semibold">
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

  const teams = listQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-bold text-ink dark:text-white">International Teams</h1>
        <p className="text-[14px] text-muted">{teams.length} international cricket nations.</p>
      </div>

      <section className="space-y-3">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {teams.map((t) => (
            <Link key={t.shortName} to={`/teams/${t.shortName}`} className="kb-card-compact hover:border-slate-300 dark:hover:border-slate-600">
              <div className="flex items-center gap-3">
                <TeamBadge team={t.shortName} size="lg" />
                <div className="min-w-0">
                  <h3 className="truncate text-[16px] font-bold text-ink dark:text-white">{t.name}</h3>
                  <p className="text-[12px] text-muted">T20I #{t.iccRanking.t20i} · {t.winPct}% wins</p>
                </div>
              </div>
              <p className="mt-3 truncate text-[12px] text-muted">Capt: {t.captain} · Coach: {t.coach}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
