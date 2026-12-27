import { memo } from 'react';
import type { TimelineEvent, TimelineTriggerType } from '../types';

interface TimelineInsightsCardProps {
  events: TimelineEvent[];
}

const BADGE_MAP: Record<TimelineTriggerType, { label: string; className: string }> = {
  wicket: { label: 'WICKET', className: 'bg-red-600 text-white' },
  six: { label: 'SIX', className: 'bg-purple-600 text-white' },
  fifty: { label: '50', className: 'bg-blue-600 text-white' },
  hundred: { label: '100', className: 'bg-orange-500 text-white' },
  end_of_over: { label: 'OVER', className: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100' },
  innings_end: { label: 'INNINGS', className: 'bg-ink text-white dark:bg-brand' },
};

export const TimelineInsightsCard = memo(function TimelineInsightsCard({ events }: TimelineInsightsCardProps) {
  return (
    <section className="kb-card">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
        <h2 className="text-[20px] font-bold text-ink dark:text-white">AI Timeline &amp; Insights</h2>
        <span className="text-[13px] text-muted">Key match moments</span>
      </div>

      {events.length === 0 ? (
        <p className="py-6 text-center text-[15px] text-muted">
          Key match moments and AI insights will appear here automatically.
        </p>
      ) : (
        <ol className="kb-scroll max-h-96 space-y-3 overflow-y-auto pr-1">
          {events.map((event) => {
            const badge = BADGE_MAP[event.type];
            return (
              <li
                key={event.id}
                className="rounded-[12px] border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-bold tabular-nums text-ink dark:text-white">
                      {event.overLabel}
                    </span>
                    <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${badge.className}`}>
                      {badge.label}
                    </span>
                  </div>
                  <span className="text-[13px] text-muted">
                    Momentum {event.momentumScore}/100
                  </span>
                </div>
                <p className="mt-2 text-[15px] font-semibold text-ink dark:text-white">
                  {event.headline}
                </p>
                <div className="mt-2 grid gap-1.5 text-[13px] text-slate-700 dark:text-slate-300 sm:grid-cols-2">
                  <div>
                    <span className="text-muted">Turning Point:</span> {event.insight.turningPoint}
                  </div>
                  <div>
                    <span className="text-muted">Momentum Shift:</span> {event.insight.momentumShift}
                  </div>
                  <div>
                    <span className="text-muted">Key Performer:</span>{' '}
                    <span className="font-semibold text-ink dark:text-white">
                      {event.insight.keyPerformer}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted">Insight:</span> {event.insight.shortInsight}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
});
