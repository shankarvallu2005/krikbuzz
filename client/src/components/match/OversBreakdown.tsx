import { memo, useMemo } from 'react';
import type { Ball } from '../../types';
import { ballColorClass, ballTextLabel } from './ballStyles';

interface OversBreakdownProps {
  balls: Ball[];
  currentInnings: number;
}

export const OversBreakdown = memo(function OversBreakdown({
  balls,
  currentInnings,
}: OversBreakdownProps) {
  const overs = useMemo(() => {
    const map = new Map<number, Ball[]>();
    for (const ball of balls) {
      if (ball.innings !== currentInnings) continue;
      const list = map.get(ball.over) ?? [];
      list.push(ball);
      map.set(ball.over, list);
    }
    return [...map.entries()]
      .sort((a, b) => b[0] - a[0])
      .map(([overIndex, list]) => {
        const sorted = [...list].sort((a, b) => a.seq - b.seq);
        const runs = sorted.reduce((sum, b) => sum + b.totalRuns, 0);
        const wickets = sorted.filter((b) => b.wicket).length;
        const last = sorted[sorted.length - 1];
        return {
          overNumber: overIndex + 1,
          balls: sorted,
          runs,
          wickets,
          scoreAfter: `${last.scoreAfter.runs}/${last.scoreAfter.wickets}`,
          bowler: last.bowler,
        };
      });
  }, [balls, currentInnings]);

  return (
    <section className="kb-card">
      <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
        <h2 className="text-[20px] font-bold text-ink dark:text-white">
          Over Summaries
        </h2>
        <span className="text-[13px] text-muted">
          {overs.length} over{overs.length === 1 ? '' : 's'}
        </span>
      </div>

      {overs.length === 0 ? (
        <p className="py-8 text-center text-[15px] text-muted">
          Over-by-over summary will appear once deliveries are bowled.
        </p>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {overs.map((over) => (
            <div
              key={over.overNumber}
              className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex flex-wrap items-center gap-4">
                <div className="min-w-[80px]">
                  <div className="text-[15px] font-bold text-ink dark:text-white">
                    Over {over.overNumber}
                  </div>
                  <div className="text-[13px] text-muted">{over.bowler}</div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {over.balls.map((ball) => (
                    <span
                      key={ball.seq}
                      title={ball.commentary || `Ball ${ball.over}.${ball.ballInOver}`}
                      className={`inline-flex h-8 min-w-8 items-center justify-center rounded-full px-1.5 text-[12px] font-bold tabular-nums ${ballColorClass(ball)}`}
                    >
                      {ballTextLabel(ball)}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-5 text-[13px] tabular-nums sm:shrink-0">
                <span>
                  <span className="text-muted">Runs </span>
                  <strong className="text-ink dark:text-white">
                    {over.runs}
                    {over.wickets > 0 ? ` (${over.wickets}W)` : ''}
                  </strong>
                </span>
                <span>
                  <span className="text-muted">Score </span>
                  <strong className="text-ink dark:text-white">{over.scoreAfter}</strong>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
});
