import { useState } from 'react';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Award, Trophy } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState } from '../components/common/EmptyState';
import { TeamBadge } from '../components/common/TeamBadge';
import { TEAM_COLORS } from '../components/common/teamTheme';
import { getCatalogMatchDetail } from '../services/catalogApi';

export function CatalogMatchPage() {
  const { id = '' } = useParams();
  const [selectedInnings, setSelectedInnings] = useState(1);

  const query = useQuery({
    queryKey: ['catalog-match', id],
    queryFn: () => getCatalogMatchDetail(id),
    enabled: Boolean(id),
    refetchInterval: (q) => (q.state.data?.status === 'live' ? 4000 : false),
  });

  if (query.isLoading) {
    return <div className="py-12 text-center text-[15px] text-muted">Loading match scorecard...</div>;
  }
  if (!query.data) {
    return (
      <EmptyState
        title="Match not found"
        action={
          <Link to="/completed" className="rounded-xl bg-brand px-4 py-2 text-[14px] font-bold text-white">
            Back to Completed Matches
          </Link>
        }
      />
    );
  }

  const m = query.data;
  const heroColor = TEAM_COLORS[m.teamAShort]?.primary ?? '#0B1220';
  const activeInn = m.innings.find((i) => i.innings === selectedInnings) ?? m.innings[0];
  const maxOverRuns = Math.max(12, ...(activeInn?.manhattan.map((x) => x.runs) ?? [12]));

  return (
    <div className="space-y-5">
      <Link to={m.status === 'completed' ? '/completed' : '/live'} className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-muted hover:text-ink dark:hover:text-white">
        <ArrowLeft className="h-4 w-4" /> Back
      </Link>

      {/* Team-Branded Dark Match Hero */}
      <section
        className="rounded-[16px] p-6 text-white shadow-card"
        style={{ background: `linear-gradient(135deg, #0B1220 0%, ${heroColor} 100%)` }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-slate-200">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-white/15 px-2 py-0.5 text-[11px] font-bold uppercase text-white">
              {m.status}
            </span>
            <span>{m.tournamentName} · {m.format}</span>
          </div>
          <span>{new Date(m.date).toLocaleDateString()}</span>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-3">
            <TeamBadge team={m.teamAShort} size="lg" showLabel label={m.teamAName} />
            <span className="text-[22px] font-extrabold tabular-nums">{m.teamAScore}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <TeamBadge team={m.teamBShort} size="lg" showLabel label={m.teamBName} />
            <span className="text-[22px] font-extrabold tabular-nums">{m.teamBScore}</span>
          </div>
        </div>

        {m.result && (
          <p className="mt-4 flex items-center gap-2 text-[15px] font-semibold text-amber-300">
            <Trophy className="h-4 w-4" /> {m.result}
          </p>
        )}
        <p className="mt-1 text-[13px] text-slate-200">{m.venue}, {m.city} · {m.toss}</p>

        {m.winProbability && m.format !== 'Test' && (
          <div className="mt-4 border-t border-white/15 pt-3 text-[13px]">
            <div className="mb-1.5 flex justify-between font-semibold">
              <span>{m.teamAName} {m.winProbability.teamA}%</span>
              <span className="text-slate-300">Statistical Win Probability</span>
              <span>{m.winProbability.teamB}% {m.teamBName}</span>
            </div>
            <div className="flex h-2 overflow-hidden rounded-full bg-white/20">
              <div className="h-full bg-emerald-400" style={{ width: `${m.winProbability.teamA}%` }} />
              <div className="h-full bg-blue-400" style={{ width: `${m.winProbability.teamB}%` }} />
            </div>
            <p className="mt-1.5 text-slate-200">{m.winProbability.reason}</p>
          </div>
        )}
      </section>

      {/* Match Summary & Player of the Match */}
      {m.liveDetail && (
        <section className="kb-card">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[18px] font-bold text-ink dark:text-white">Live Match Situation</h2>
            {m.liveDetail.lastBallToken && (
              <motion.span
                key={`${m.liveDetail.lastBallSeq ?? 0}-${m.liveDetail.lastBallToken}`}
                initial={{ scale: 0.78, opacity: 0.6 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
                className="rounded-lg bg-brand px-2.5 py-1 text-[12px] font-extrabold uppercase text-white"
              >
                Last: {m.liveDetail.lastBallToken === 'W' ? 'OUT!' : m.liveDetail.lastBallToken === '4' ? 'FOUR!' : m.liveDetail.lastBallToken === '6' ? 'SIX!' : m.liveDetail.lastBallToken}
              </motion.span>
            )}
          </div>
          <dl className="grid grid-cols-2 gap-4 text-[14px] sm:grid-cols-3 lg:grid-cols-6">
            <div>
              <dt className="text-[12px] text-muted">At Crease</dt>
              <dd className="font-semibold text-ink dark:text-white">
                {m.liveDetail.striker}{m.liveDetail.nonStriker ? ` & ${m.liveDetail.nonStriker}` : ''}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-muted">Bowler</dt>
              <dd className="font-semibold text-ink dark:text-white">{m.liveDetail.bowler}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-muted">Partnership</dt>
              <dd className="font-semibold tabular-nums text-ink dark:text-white">{m.liveDetail.partnership}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-muted">Highest P&apos;ship</dt>
              <dd className="font-semibold tabular-nums text-ink dark:text-white">{m.liveDetail.highestPartnership ?? m.liveDetail.partnership}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-muted">Projected</dt>
              <dd className="font-semibold tabular-nums text-ink dark:text-white">{m.liveDetail.projectedScore ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-muted">Last Wicket</dt>
              <dd className="font-semibold text-ink dark:text-white">{m.liveDetail.lastWicket ?? 'None'}</dd>
            </div>
          </dl>
          {m.liveDetail.flowEvents && m.liveDetail.flowEvents.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
              {m.liveDetail.flowEvents.slice(0, 6).map((ev) => (
                <span
                  key={ev}
                  className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 dark:bg-amber-950/60 dark:text-amber-300"
                >
                  {ev}
                </span>
              ))}
            </div>
          )}
          {m.liveDetail.lastOverBalls.length > 0 && m.format !== 'Test' && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-[13px] dark:border-slate-800">
              <span className="text-muted">Last Over:</span>
              {m.liveDetail.lastOverBalls.map((b, i) => (
                <span
                  key={i}
                  className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-slate-100 px-1.5 text-[12px] font-bold text-ink dark:bg-slate-800 dark:text-white"
                >
                  {b}
                </span>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <section className="kb-card lg:col-span-2">
          <h2 className="mb-2 text-[18px] font-bold text-ink dark:text-white">Match Summary</h2>
          <p className="text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">{m.summary}</p>
        </section>
        {m.playerOfTheMatch && (
          <section className="kb-card flex items-center gap-3">
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600 dark:bg-amber-950/50">
              <Award className="h-6 w-6" />
            </span>
            <div>
              <div className="text-[12px] font-semibold uppercase tracking-wide text-muted">Player of the Match</div>
              <div className="text-[17px] font-bold text-ink dark:text-white">{m.playerOfTheMatch.name}</div>
              <div className="text-[13px] text-muted">{m.playerOfTheMatch.teamShort} · {m.playerOfTheMatch.stats}</div>
            </div>
          </section>
        )}
      </div>

      {/* Innings Tabs & Full Scorecard */}
      {m.innings.length > 0 && activeInn && (
        <div className="space-y-5">
          <div className="kb-card flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="flex flex-wrap gap-2">
              {m.innings.map((inn) => (
                <button
                  key={inn.innings}
                  type="button"
                  onClick={() => setSelectedInnings(inn.innings)}
                  className={`rounded-xl px-4 py-2 text-[14px] font-semibold ${
                    activeInn.innings === inn.innings
                      ? 'bg-ink text-white dark:bg-brand'
                      : 'bg-slate-100 text-ink dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {inn.innings === 1 ? '1st Innings' : '2nd Innings'} · {inn.battingTeam} ({inn.runs}/{inn.wickets})
                </button>
              ))}
            </div>
            <span className="text-[13px] text-muted">
              Extras: {activeInn.extras.total} (w {activeInn.extras.wides}, nb {activeInn.extras.noballs}, b {activeInn.extras.byes}, lb {activeInn.extras.legbyes})
            </span>
          </div>

          <section className="kb-card">
            <h2 className="mb-3 text-[18px] font-bold text-ink dark:text-white">Batting · {activeInn.battingTeamName}</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-[14px]">
                <thead className="border-b border-slate-200 text-[12px] text-muted dark:border-slate-700">
                  <tr>
                    <th className="pb-2.5 pr-3">Batter</th>
                    <th className="pb-2.5 px-2">Status</th>
                    <th className="pb-2.5 px-2 text-right">R</th>
                    <th className="pb-2.5 px-2 text-right">B</th>
                    <th className="pb-2.5 px-2 text-right">4s</th>
                    <th className="pb-2.5 px-2 text-right">6s</th>
                    <th className="pb-2.5 pl-2 text-right">SR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {activeInn.batting.map((b) => (
                    <tr key={b.name}>
                      <td className="py-2.5 pr-3 font-semibold text-ink dark:text-white">{b.name}</td>
                      <td className="px-2 py-2.5 text-[13px] text-muted">{b.status}</td>
                      <td className="px-2 py-2.5 text-right font-bold tabular-nums">{b.runs}</td>
                      <td className="px-2 py-2.5 text-right tabular-nums text-muted">{b.balls}</td>
                      <td className="px-2 py-2.5 text-right tabular-nums">{b.fours}</td>
                      <td className="px-2 py-2.5 text-right tabular-nums">{b.sixes}</td>
                      <td className="pl-2 py-2.5 text-right tabular-nums text-muted">{b.strikeRate}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="kb-card">
            <h2 className="mb-3 text-[18px] font-bold text-ink dark:text-white">Bowling · {activeInn.bowlingTeamName}</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-[14px]">
                <thead className="border-b border-slate-200 text-[12px] text-muted dark:border-slate-700">
                  <tr>
                    <th className="pb-2.5 pr-3">Bowler</th>
                    <th className="pb-2.5 px-2 text-right">O</th>
                    <th className="pb-2.5 px-2 text-right">M</th>
                    <th className="pb-2.5 px-2 text-right">R</th>
                    <th className="pb-2.5 px-2 text-right">W</th>
                    <th className="pb-2.5 px-2 text-right">Econ</th>
                    <th className="pb-2.5 pl-2 text-right">Dots</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {activeInn.bowling.map((w) => (
                    <tr key={w.name}>
                      <td className="py-2.5 pr-3 font-semibold text-ink dark:text-white">{w.name}</td>
                      <td className="px-2 py-2.5 text-right tabular-nums text-muted">{w.overs}</td>
                      <td className="px-2 py-2.5 text-right tabular-nums text-muted">{w.maidens ?? 0}</td>
                      <td className="px-2 py-2.5 text-right tabular-nums">{w.runs}</td>
                      <td className="px-2 py-2.5 text-right font-bold tabular-nums text-red-600 dark:text-red-400">{w.wickets}</td>
                      <td className="px-2 py-2.5 text-right tabular-nums">{w.economy}</td>
                      <td className="pl-2 py-2.5 text-right tabular-nums text-muted">{w.dots}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid gap-5 md:grid-cols-2">
            <section className="kb-card">
              <h2 className="mb-3 text-[18px] font-bold text-ink dark:text-white">Fall of Wickets</h2>
              <ul className="space-y-2 text-[14px]">
                {activeInn.fallOfWickets.map((f) => (
                  <li key={f.wicket} className="flex justify-between border-b border-slate-100 pb-2 last:border-b-0 dark:border-slate-800">
                    <span className="font-semibold text-ink dark:text-white">{f.score} · {f.batter}</span>
                    <span className="tabular-nums text-muted">{f.over} ov</span>
                  </li>
                ))}
              </ul>
            </section>
            <section className="kb-card">
              <h2 className="mb-3 text-[18px] font-bold text-ink dark:text-white">Partnerships</h2>
              <ul className="space-y-2 text-[14px]">
                {activeInn.partnerships.map((p, idx) => (
                  <li key={`${p.batters}-${idx}`} className="flex justify-between border-b border-slate-100 pb-2 last:border-b-0 dark:border-slate-800">
                    <span className="truncate pr-2 font-medium text-ink dark:text-white">{p.batters}</span>
                    <span className="shrink-0 font-semibold tabular-nums">{p.runs} ({p.balls})</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="kb-card">
            <h2 className="mb-3 text-[18px] font-bold text-ink dark:text-white">Manhattan Graph</h2>
            <div className="overflow-x-auto pb-2">
              <div className="flex h-40 min-w-[320px] items-end gap-1.5 border-b border-slate-200 pt-4 dark:border-slate-700">
                {activeInn.manhattan.slice(0, 20).map((bar) => (
                  <div key={bar.over} className="flex flex-1 flex-col items-center gap-1">
                    <span className="text-[10px] font-semibold tabular-nums text-muted">{bar.runs}</span>
                    <div
                      className="w-full max-w-[22px] rounded-t-md bg-emerald-600"
                      style={{ height: `${Math.max(6, Math.round((bar.runs / maxOverRuns) * 100))}px` }}
                      title={`Over ${bar.over}: ${bar.runs} runs`}
                    />
                    <span className="text-[10px] text-muted">{bar.over}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Key Commentary */}
      {m.commentary.length > 0 && (
        <section className="kb-card">
          <h2 className="mb-3 text-[18px] font-bold text-ink dark:text-white">Commentary Highlights</h2>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {m.commentary.map((c, idx) => (
              <li key={`${c.overLabel}-${idx}`} className="flex gap-3 py-3 text-[14px]">
                <span className="w-12 shrink-0 font-bold tabular-nums text-ink dark:text-white">{c.overLabel}</span>
                <div>
                  <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-ink dark:bg-slate-800 dark:text-slate-200">
                    {c.event}
                  </span>
                  <span className="text-slate-700 dark:text-slate-300">{c.text}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
