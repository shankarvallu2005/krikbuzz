import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { BatterAnalytics, BowlerAnalytics } from '../types';

interface PlayerAnalyticsModalProps {
  playerName: string | null;
  batter?: BatterAnalytics;
  bowler?: BowlerAnalytics;
  onClose: () => void;
}

export function PlayerAnalyticsModal({
  playerName,
  batter,
  bowler,
  onClose,
}: PlayerAnalyticsModalProps) {
  useEffect(() => {
    if (!playerName) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [playerName, onClose]);

  if (!playerName) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${playerName} analytics`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[16px] border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-surface"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <div className="text-[12px] font-medium text-muted">Player Analytics</div>
            <h3 className="text-[20px] font-bold text-ink dark:text-white">{playerName}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close player analytics"
            className="rounded-xl border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {batter && (
            <div>
              <div className="mb-2 text-[13px] font-semibold text-muted">Batting</div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <StatBox label="Runs" value={String(batter.runs)} />
                <StatBox label="Balls" value={String(batter.balls)} />
                <StatBox label="Strike Rate" value={`${batter.strikeRate}`} />
                <StatBox label="Boundary %" value={`${batter.boundaryPct}%`} />
                <StatBox label="Dot %" value={`${batter.dotPct}%`} />
                <StatBox label="Contribution" value={`${batter.contribution}%`} />
              </div>
              <div className="mt-3 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[14px] dark:border-slate-800 dark:bg-slate-800/60">
                <span className="font-semibold text-ink dark:text-white">Live Rating</span>
                <span className="text-[18px] font-bold tabular-nums text-brand">
                  {batter.liveRating}/10
                </span>
              </div>
            </div>
          )}

          {bowler && (
            <div>
              <div className="mb-2 text-[13px] font-semibold text-muted">Bowling</div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <StatBox label="Wickets" value={String(bowler.wickets)} />
                <StatBox label="Runs" value={String(bowler.runsConceded)} />
                <StatBox label="Overs" value={bowler.overs} />
                <StatBox label="Economy" value={`${bowler.economy}`} />
                <StatBox label="Dot %" value={`${bowler.dotPct}%`} />
                <StatBox label="Live Rating" value={`${bowler.liveRating}/10`} />
              </div>
            </div>
          )}

          {!batter && !bowler && (
            <p className="text-[14px] text-muted">
              No ball-by-ball statistics recorded for this player yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-800/50">
      <div className="text-[12px] text-muted">{label}</div>
      <div className="mt-0.5 text-[18px] font-bold tabular-nums text-ink dark:text-white">
        {value}
      </div>
    </div>
  );
}
