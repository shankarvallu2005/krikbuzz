import { memo } from 'react';
import type { LiveMatchMetrics } from '../types';

interface LiveAnalyticsGridProps {
  metrics: LiveMatchMetrics | null;
}

export const LiveAnalyticsGrid = memo(function LiveAnalyticsGrid({ metrics }: LiveAnalyticsGridProps) {
  const cards: Array<{ label: string; value: string }> = metrics
    ? [
        { label: 'Expected Score', value: String(metrics.expectedScore) },
        { label: 'Boundary %', value: `${metrics.boundaryPct}%` },
        { label: 'Dot Ball %', value: `${metrics.dotBallPct}%` },
        { label: 'Singles %', value: `${metrics.singlesPct}%` },
        { label: 'Strike Rotation %', value: `${metrics.strikeRotationPct}%` },
        { label: 'Average Over', value: `${metrics.averageOver}` },
        { label: 'Powerplay RR', value: `${metrics.powerplayRR}` },
        { label: 'Death Overs RR', value: `${metrics.deathOversRR}` },
        { label: 'Current RR', value: `${metrics.currentRR}` },
        { label: 'Required RR', value: metrics.requiredRR !== null ? `${metrics.requiredRR}` : '—' },
      ]
    : [];

  return (
    <section className="kb-card">
      <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
        <h2 className="text-[20px] font-bold text-ink dark:text-white">Match Statistics</h2>
        <span className="text-[13px] text-muted">Ball-by-ball KPIs</span>
      </div>
      {metrics ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {cards.map((card) => (
            <div
              key={card.label}
              className="rounded-[12px] border border-slate-200 bg-slate-50 px-3.5 py-3 dark:border-slate-800 dark:bg-slate-800/50"
            >
              <div className="text-[12px] font-medium text-muted">{card.label}</div>
              <div className="mt-1 text-[20px] font-bold tabular-nums text-ink dark:text-white">
                {card.value}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[15px] text-muted">Waiting for delivery analytics...</p>
      )}
    </section>
  );
});
