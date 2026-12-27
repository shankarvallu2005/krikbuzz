import { memo, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getMatches } from '../../services/api';
import type { Ball, LeaderboardEntry, MatchAnalyticsSnapshot, WinProbability } from '../../types';
import { formatOver } from '../../utils/format';

interface RightSidebarProps {
  currentMatchId: string;
  winProbability: WinProbability | null;
  analytics: MatchAnalyticsSnapshot | null;
  leaderboard: LeaderboardEntry[];
  balls: Ball[];
  onOpenStatistics: () => void;
  onSelectPlayer: (name: string) => void;
}

/**
 * Sticky 30% Right Sidebar (desktop sticky, stacked below on tablet/mobile).
 * Contains: Win Probability, Upcoming Matches, Top Performer, AI Insight,
 * Prediction Leaderboard, and Recent Wickets.
 */
export const RightSidebar = memo(function RightSidebar({
  currentMatchId,
  winProbability,
  analytics,
  leaderboard,
  balls,
  onOpenStatistics,
  onSelectPlayer,
}: RightSidebarProps) {
  const matchesQuery = useQuery({
    queryKey: ['matches'],
    queryFn: getMatches,
    refetchInterval: 30000,
  });

  const upcomingMatches = useMemo(() => {
    const list = matchesQuery.data ?? [];
    return list.filter((m) => m.matchId !== currentMatchId).slice(0, 3);
  }, [matchesQuery.data, currentMatchId]);

  const topPerformer = useMemo(() => {
    const batters = analytics?.players.batters ?? [];
    if (batters.length === 0) return null;
    return [...batters].sort((a, b) => b.runs - a.runs)[0];
  }, [analytics?.players.batters]);

  const recentWickets = useMemo(
    () => balls.filter((b) => b.wicket).slice(-4).reverse(),
    [balls],
  );

  return (
    <aside
      aria-label="Match sidebar"
      className="space-y-5 lg:sticky lg:top-[174px] lg:self-start"
    >
      {/* Win Probability */}
      <section className="kb-card-compact">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-[16px] font-bold text-ink dark:text-white">Win Probability</h3>
          {winProbability?.confidence && (
            <span className="text-[12px] font-semibold text-muted">
              {winProbability.confidence}
            </span>
          )}
        </div>

        {winProbability ? (
          <div className="space-y-3">
            <div>
              <div className="mb-1 flex justify-between text-[13px] font-semibold">
                <span className="text-ink dark:text-white">{winProbability.teamA.name}</span>
                <span className="tabular-nums text-emerald-700 dark:text-emerald-400">
                  {winProbability.teamA.probability}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <motion.div
                  className="h-full rounded-full bg-emerald-500"
                  initial={false}
                  animate={{ width: `${winProbability.teamA.probability}%` }}
                  transition={{ duration: 0.28, ease: 'easeOut' }}
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-[13px] font-semibold">
                <span className="text-ink dark:text-white">{winProbability.teamB.name}</span>
                <span className="tabular-nums text-blue-700 dark:text-blue-400">
                  {winProbability.teamB.probability}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <motion.div
                  className="h-full rounded-full bg-blue-600"
                  initial={false}
                  animate={{ width: `${winProbability.teamB.probability}%` }}
                  transition={{ duration: 0.28, ease: 'easeOut' }}
                />
              </div>
            </div>

            {/* Match Prediction / Rates Snapshot */}
            <dl className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center text-[12px] dark:border-slate-800">
              <div className="rounded-lg bg-slate-50 py-2 dark:bg-slate-800/60">
                <dt className="text-muted">Proj.</dt>
                <dd className="font-bold tabular-nums text-ink dark:text-white">
                  {analytics?.metrics.expectedScore ?? '—'}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 py-2 dark:bg-slate-800/60">
                <dt className="text-muted">CRR</dt>
                <dd className="font-bold tabular-nums text-ink dark:text-white">
                  {analytics ? analytics.metrics.currentRR.toFixed(2) : '—'}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 py-2 dark:bg-slate-800/60">
                <dt className="text-muted">RRR</dt>
                <dd className="font-bold tabular-nums text-ink dark:text-white">
                  {analytics && analytics.metrics.requiredRR !== null
                    ? analytics.metrics.requiredRR.toFixed(2)
                    : '—'}
                </dd>
              </div>
            </dl>
          </div>
        ) : (
          <p className="text-[13px] text-muted">Calculating live probabilities...</p>
        )}
      </section>

      {/* Pitch Report & Weather Placeholders */}
      <section className="kb-card-compact space-y-3">
        <h3 className="text-[16px] font-bold text-ink dark:text-white">Venue Conditions</h3>
        <div className="space-y-2 text-[13px]">
          <div className="flex justify-between gap-2">
            <span className="text-muted">Pitch Report</span>
            <span className="text-right font-semibold text-ink dark:text-white">Balanced · Good carry</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-muted">Weather</span>
            <span className="text-right font-semibold text-ink dark:text-white">28°C · Clear sky</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-muted">Wagon Wheel</span>
            <button
              type="button"
              onClick={onOpenStatistics}
              className="font-semibold text-brand hover:underline"
            >
              Open chart →
            </button>
          </div>
        </div>
      </section>

      {/* AI Insight */}
      <section className="kb-card-compact">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-[16px] font-bold text-ink dark:text-white">AI Insight</h3>
          <button
            type="button"
            onClick={onOpenStatistics}
            className="text-[13px] font-semibold text-brand hover:underline"
          >
            Ask AI
          </button>
        </div>
        <p className="text-[14px] leading-relaxed text-slate-700 dark:text-slate-300">
          {winProbability?.reason || 'Match insights update automatically after deliveries.'}
        </p>
      </section>

      {/* Top Performer */}
      <section className="kb-card-compact">
        <h3 className="mb-2 text-[16px] font-bold text-ink dark:text-white">Top Performer</h3>
        {topPerformer ? (
          <button
            type="button"
            onClick={() => onSelectPlayer(topPerformer.name)}
            className="flex w-full items-center justify-between text-left hover:text-brand"
          >
            <div>
              <div className="text-[15px] font-semibold text-ink dark:text-white">
                {topPerformer.name}
              </div>
              <div className="text-[13px] text-muted">SR {topPerformer.strikeRate.toFixed(1)}</div>
            </div>
            <div className="text-right tabular-nums">
              <div className="text-[20px] font-bold text-ink dark:text-white">
                {topPerformer.runs}
              </div>
              <div className="text-[12px] text-muted">({topPerformer.balls})</div>
            </div>
          </button>
        ) : (
          <p className="text-[13px] text-muted">No batting leader yet.</p>
        )}
      </section>

      {/* Recent Wickets */}
      <section className="kb-card-compact">
        <h3 className="mb-3 text-[16px] font-bold text-ink dark:text-white">Recent Wickets</h3>
        {recentWickets.length === 0 ? (
          <p className="text-[13px] text-muted">No wickets have fallen yet.</p>
        ) : (
          <ul className="space-y-2.5 text-[13px]">
            {recentWickets.map((ball) => (
              <li
                key={ball.seq}
                className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 last:border-b-0 last:pb-0 dark:border-slate-800"
              >
                <span className="truncate font-semibold text-ink dark:text-white">
                  {ball.batsman}
                </span>
                <span className="shrink-0 tabular-nums text-muted">
                  {ball.scoreAfter.runs}/{ball.scoreAfter.wickets} ({formatOver(ball.over, ball.ballInOver)})
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Prediction Leaderboard */}
      <section className="kb-card-compact">
        <h3 className="mb-3 text-[16px] font-bold text-ink dark:text-white">
          Prediction Leaderboard
        </h3>
        {leaderboard.length === 0 ? (
          <p className="text-[13px] text-muted">No scored predictions yet.</p>
        ) : (
          <ol className="space-y-2 text-[14px]">
            {leaderboard.slice(0, 5).map((entry, idx) => (
              <li
                key={entry.userId}
                className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-b-0 last:pb-0 dark:border-slate-800"
              >
                <span className="truncate text-ink dark:text-white">
                  <span className="mr-2 font-bold text-muted">{idx + 1}.</span>
                  {entry.username}
                </span>
                <span className="shrink-0 font-bold tabular-nums text-brand">
                  {entry.score} pts
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* Upcoming Matches */}
      <section className="kb-card-compact">
        <h3 className="mb-3 text-[16px] font-bold text-ink dark:text-white">Upcoming Matches</h3>
        {upcomingMatches.length === 0 ? (
          <p className="text-[13px] text-muted">No other matches scheduled in feed.</p>
        ) : (
          <ul className="space-y-2.5">
            {upcomingMatches.map((m) => (
              <li key={m.matchId}>
                <Link
                  to={`/match/${m.matchId}`}
                  className="block rounded-xl border border-slate-100 p-3 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700"
                >
                  <div className="text-[14px] font-semibold text-ink dark:text-white">
                    {m.teams.join(' vs ')}
                  </div>
                  <div className="mt-0.5 text-[12px] text-muted">
                    {m.format} · {m.venue}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  );
});
