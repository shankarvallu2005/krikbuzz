import { memo, useMemo } from 'react';
import type { Ball } from '../../types';

interface ManhattanGraphCardProps {
  balls: Ball[];
  innings: number;
}

export const ManhattanGraphCard = memo(function ManhattanGraphCard({
  balls,
  innings,
}: ManhattanGraphCardProps) {
  const { bars, maxRuns } = useMemo(() => {
    const map = new Map<number, { over: number; runs: number; wickets: number }>();
    for (const ball of balls) {
      if (ball.innings !== innings) continue;
      const entry = map.get(ball.over) ?? { over: ball.over + 1, runs: 0, wickets: 0 };
      entry.runs += ball.totalRuns;
      if (ball.wicket) entry.wickets += 1;
      map.set(ball.over, entry);
    }
    const list = [...map.values()].sort((a, b) => a.over - b.over);
    const max = Math.max(12, ...list.map((b) => b.runs));
    return { bars: list, maxRuns: max };
  }, [balls, innings]);

  return (
    <section className="kb-card">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-[20px] font-bold text-ink dark:text-white">Manhattan Graph</h2>
        <span className="text-[13px] text-muted">Runs per over (Innings {innings})</span>
      </div>

      {bars.length === 0 ? (
        <p className="py-6 text-[15px] text-muted">No completed overs to display yet.</p>
      ) : (
        <div className="overflow-x-auto pb-2">
          <div className="flex h-44 min-w-[320px] items-end gap-2 border-b border-slate-200 px-1 pt-6 dark:border-slate-700">
            {bars.map((bar) => {
              const heightPct = Math.max(4, Math.round((bar.runs / maxRuns) * 100));
              return (
                <div
                  key={bar.over}
                  className="flex flex-1 flex-col items-center gap-1"
                  title={`Over ${bar.over}: ${bar.runs} runs${bar.wickets ? `, ${bar.wickets} wicket(s)` : ''}`}
                >
                  <div className="relative flex w-full flex-col items-center justify-end" style={{ height: '132px' }}>
                    {bar.wickets > 0 && (
                      <div className="mb-1 flex gap-0.5">
                        {Array.from({ length: Math.min(3, bar.wickets) }).map((_, idx) => (
                          <span
                            key={idx}
                            className="inline-block h-2 w-2 rounded-full bg-red-600"
                            aria-label="Wicket"
                          />
                        ))}
                      </div>
                    )}
                    <span className="mb-0.5 text-[10px] font-semibold tabular-nums text-muted">
                      {bar.runs}
                    </span>
                    <div
                      className="w-full max-w-[26px] rounded-t-md bg-emerald-600"
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-medium tabular-nums text-muted">
                    {bar.over}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
});
