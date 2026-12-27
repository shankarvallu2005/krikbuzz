import { memo, useMemo } from 'react';
import { motion } from 'framer-motion';
import type { Ball } from '../../types';
import { ballColorClass, ballTextLabel } from './ballStyles';

interface CurrentOverStripProps {
  balls: Ball[];
  currentInnings: number;
  currentOverIndex: number;
  newestOverSeq?: number | null;
}

const OverBallCircle = memo(function OverBallCircle({
  label,
  title,
  colorClass,
  isNewest,
}: {
  label: string;
  title: string;
  colorClass: string;
  isNewest: boolean;
}) {
  return (
    <motion.span
      initial={isNewest ? { scale: 0.75, opacity: 0.5 } : false}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.24, ease: 'easeOut' }}
      title={title}
      className={`inline-flex h-9 min-w-9 items-center justify-center rounded-full px-2 text-[13px] font-bold tabular-nums ${colorClass}`}
    >
      {label}
    </motion.span>
  );
});

/** Displays the current over with exact modern cricket circle colors (animates newest ball only). */
export const CurrentOverStrip = memo(function CurrentOverStrip({
  balls,
  currentInnings,
  currentOverIndex,
  newestOverSeq = null,
}: CurrentOverStripProps) {
  const { overBalls, labelOver, overRuns } = useMemo(() => {
    const inningsBalls = balls.filter((b) => b.innings === currentInnings);
    let filtered = inningsBalls.filter((b) => b.over === currentOverIndex);
    let ovLabel = currentOverIndex + 1;
    if (filtered.length === 0 && currentOverIndex > 0) {
      filtered = inningsBalls.filter((b) => b.over === currentOverIndex - 1);
      ovLabel = currentOverIndex;
    }
    return {
      overBalls: filtered,
      labelOver: ovLabel,
      overRuns: filtered.reduce((sum, b) => sum + b.totalRuns, 0),
    };
  }, [balls, currentInnings, currentOverIndex]);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-[13px] font-semibold uppercase tracking-wide text-muted dark:text-slate-400">
          Over {labelOver}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {overBalls.length === 0 ? (
            <span className="text-[15px] text-muted">Waiting for delivery...</span>
          ) : (
            overBalls.map((ball) => (
              <OverBallCircle
                key={ball.seq}
                label={ballTextLabel(ball)}
                title={ball.commentary || `Ball ${ball.over}.${ball.ballInOver}`}
                colorClass={ballColorClass(ball)}
                isNewest={newestOverSeq !== null && ball.seq === newestOverSeq}
              />
            ))
          )}
        </div>
      </div>

      {overBalls.length > 0 && (
        <span className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">
          {overRuns} run{overRuns === 1 ? '' : 's'}
        </span>
      )}
    </div>
  );
});
