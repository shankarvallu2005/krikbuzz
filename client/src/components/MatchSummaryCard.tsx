import { memo } from 'react';
import type { InningsSummary } from '../types';

interface MatchSummaryCardProps {
  summaries: InningsSummary[];
}

export const MatchSummaryCard = memo(function MatchSummaryCard({ summaries }: MatchSummaryCardProps) {
  if (summaries.length === 0) return null;
  const latest = summaries[summaries.length - 1];

  return (
    <section className="kb-card">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
        <h2 className="text-[20px] font-bold text-ink dark:text-white">
          Match Summary · Innings {latest.innings}
        </h2>
        <span className="text-[14px] font-bold tabular-nums text-ink dark:text-white">
          {latest.battingTeam} {latest.finalScore} ({latest.overs} ov)
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-[12px] border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
          <div className="text-[12px] font-medium text-muted">Top Batter</div>
          {latest.topBatter ? (
            <div className="mt-1 text-[15px] font-semibold text-ink dark:text-white">
              {latest.topBatter.name}{' '}
              <span className="font-normal text-muted">
                {latest.topBatter.runs} ({latest.topBatter.balls}) · SR {latest.topBatter.strikeRate}
              </span>
            </div>
          ) : (
            <div className="mt-1 text-muted">—</div>
          )}
        </div>
        <div className="rounded-[12px] border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
          <div className="text-[12px] font-medium text-muted">Top Bowler</div>
          {latest.topBowler ? (
            <div className="mt-1 text-[15px] font-semibold text-ink dark:text-white">
              {latest.topBowler.name}{' '}
              <span className="font-normal text-muted">
                {latest.topBowler.wickets}/{latest.topBowler.runsConceded} · Econ {latest.topBowler.economy}
              </span>
            </div>
          ) : (
            <div className="mt-1 text-muted">—</div>
          )}
        </div>
      </div>

      <div className="mt-4 space-y-2 text-[14px] text-slate-700 dark:text-slate-300">
        <p>
          <strong className="text-ink dark:text-white">Turning Point:</strong> {latest.turningPoint}
        </p>
        <p>
          <strong className="text-ink dark:text-white">Momentum Summary:</strong> {latest.momentumGraphSummary}
        </p>
      </div>

      <div className="mt-4">
        <div className="mb-2 text-[13px] font-semibold text-ink dark:text-white">Highlights</div>
        <ul className="space-y-2 text-[14px] text-slate-700 dark:text-slate-200">
          {latest.highlights.map((highlight, idx) => (
            <li
              key={`${latest.innings}-${highlight.slice(0, 24)}`}
              className="flex gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/40"
            >
              <span className="font-bold text-ink dark:text-white">{idx + 1}.</span>
              <span>{highlight}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
});
