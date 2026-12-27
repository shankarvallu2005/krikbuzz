import { memo, useMemo } from 'react';
import { MatchSummaryCard } from '../MatchSummaryCard';
import type { Ball, InningsSummary } from '../../types';
import { formatClock, formatOver } from '../../utils/format';
import { ballColorClass, ballTextLabel } from './ballStyles';

interface HighlightsTabProps {
  summaries: InningsSummary[];
  balls: Ball[];
}

export const HighlightsTab = memo(function HighlightsTab({
  summaries,
  balls,
}: HighlightsTabProps) {
  const keyMoments = useMemo(
    () =>
      balls
        .filter((b) => b.wicket || b.runsOffBat === 4 || b.runsOffBat === 6)
        .reverse()
        .slice(0, 30),
    [balls],
  );

  return (
    <div className="space-y-5">
      <MatchSummaryCard summaries={summaries} />

      <section className="kb-card">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <h2 className="text-[20px] font-bold text-ink dark:text-white">
            Key Moments
          </h2>
          <span className="text-[13px] text-muted">{keyMoments.length} moments</span>
        </div>

        {keyMoments.length === 0 ? (
          <p className="py-8 text-center text-[15px] text-muted">
            Boundaries and wickets will appear here as highlights.
          </p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {keyMoments.map((ball) => (
              <li
                key={ball.seq}
                className="rounded-[12px] border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-bold tabular-nums text-ink dark:text-white">
                      {formatOver(ball.over, ball.ballInOver)}
                    </span>
                    <span
                      className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[11px] font-bold ${ballColorClass(ball)}`}
                    >
                      {ballTextLabel(ball)}
                    </span>
                  </div>
                  <span className="text-[12px] text-muted">{formatClock(ball.timestamp)}</span>
                </div>
                <p className="mt-2 text-[14px] text-slate-700 dark:text-slate-200">
                  {ball.commentary || `${ball.bowler} to ${ball.batsman}`}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
});

export default HighlightsTab;
