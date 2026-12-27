import { memo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { LivePlayPhase } from '../../engine/LivePlayEngine';
import type { Ball } from '../../types';

interface LiveBallBannerProps {
  phase: LivePlayPhase;
  statusText: string;
  activeBall: Ball | null;
  resultLabel: string;
  milestoneBanner: string | null;
  fallbackBowler: string;
  fallbackBatter: string;
}

function resultBadgeClass(label: string): string {
  const u = label.toUpperCase();
  if (u.includes('OUT') || u.includes('WICKET')) return 'bg-red-600 text-white';
  if (u.includes('SIX')) return 'bg-purple-600 text-white';
  if (u.includes('FOUR')) return 'bg-orange-500 text-white';
  if (u.includes('WIDE')) return 'bg-yellow-400 text-slate-950';
  if (u.includes('NO BALL')) return 'bg-pink-500 text-white';
  if (u.includes('DOT')) return 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100';
  return 'bg-blue-600 text-white';
}

function stageProgress(phase: LivePlayPhase): number {
  switch (phase) {
    case 'prepare':
      return 14;
    case 'travel':
      return 58;
    case 'impact':
      return 88;
    case 'result':
    case 'replay':
    case 'scoreboard':
    case 'over':
    case 'playerStats':
    case 'winProbability':
    case 'commentary':
    case 'pause':
      return 92;
    default:
      return 8;
  }
}

/**
 * Clean Cricbuzz-style Live Delivery Animation Strip powered by Framer Motion.
 * Shows bowler run-up -> ball released -> "Ball in Air..." -> giant result pill.
 */
export const LiveBallBanner = memo(function LiveBallBanner({
  phase,
  statusText,
  activeBall,
  resultLabel,
  milestoneBanner,
  fallbackBowler,
  fallbackBatter,
}: LiveBallBannerProps) {
  const bowler = activeBall?.bowler ?? fallbackBowler;
  const batter = activeBall?.batsman ?? fallbackBatter;
  const progress = stageProgress(phase);
  const showResult =
    phase === 'result' ||
    phase === 'replay' ||
    phase === 'scoreboard' ||
    phase === 'over' ||
    phase === 'playerStats' ||
    phase === 'winProbability' ||
    phase === 'commentary' ||
    phase === 'pause';

  return (
    <section
      aria-label="Live delivery tracker"
      className="rounded-[16px] border border-slate-200 bg-slate-50 px-5 py-4 dark:border-slate-800 dark:bg-slate-900/60"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
        <span className="font-semibold text-ink dark:text-white">
          {bowler} <span className="font-normal text-muted">to</span> {batter}
        </span>
        <span className="font-medium text-muted">
          {phase === 'prepare'
            ? 'Bowler runs in...'
            : phase === 'travel'
              ? 'Ball in Air...'
              : phase === 'impact'
                ? 'Impact!'
                : statusText}
        </span>
      </div>

      {/* Pitch Track */}
      <div className="relative mt-3 h-2.5 w-full overflow-hidden rounded-full bg-emerald-100 dark:bg-emerald-950/60">
        <motion.div
          className="absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-red-600 shadow-sm"
          initial={false}
          animate={{ left: `${progress}%` }}
          transition={{ duration: phase === 'travel' ? 0.55 : 0.28, ease: 'easeOut' }}
        />
      </div>

      <div className="mt-3 flex min-h-[36px] flex-wrap items-center justify-between gap-2">
        <AnimatePresence mode="wait">
          {showResult && resultLabel ? (
            <motion.span
              key={`${activeBall?.seq ?? 0}-${resultLabel}`}
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
              className={`inline-flex items-center rounded-lg px-3 py-1 text-[14px] font-extrabold uppercase tracking-wide ${resultBadgeClass(resultLabel)}`}
            >
              {resultLabel}
            </motion.span>
          ) : (
            <motion.span
              key="waiting"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-[13px] text-muted"
            >
              {activeBall ? `Ball ${activeBall.over + 1}.${activeBall.ballInOver}` : 'Waiting for next delivery...'}
            </motion.span>
          )}
        </AnimatePresence>

        {milestoneBanner && (
          <motion.span
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="rounded-full bg-amber-100 px-3 py-1 text-[12px] font-bold text-amber-900 dark:bg-amber-950/70 dark:text-amber-300"
          >
            {milestoneBanner}
          </motion.span>
        )}
      </div>
    </section>
  );
});
