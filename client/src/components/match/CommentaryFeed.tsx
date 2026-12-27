import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { buildCommentaryEntry } from '../../engine/CommentaryEngine';
import type { Ball } from '../../types';
import { formatClock, formatOver } from '../../utils/format';
import { ballColorClass, ballTextLabel } from './ballStyles';

interface CommentaryFeedProps {
  balls: Ball[];
  highlightedSeq?: number | null;
  target?: number | null;
  maxOvers?: number;
  currentInnings?: number;
}

type TimelineRow =
  | {
      kind: 'ball';
      key: string;
      seq: number;
      overLabel: string;
      timeLabel: string;
      bowler: string;
      batter: string;
      mainText: string;
      aiInsight: string | null;
      ball: Ball;
    }
  | {
      kind: 'over_summary';
      key: string;
      overNumber: number;
      runs: number;
      wickets: number;
      scoreAfter: string;
      requiredText: string | null;
    };

const INITIAL_VISIBLE = 40;
const LOAD_STEP = 40;

const BallTimelineItem = memo(function BallTimelineItem({
  row,
  isLatest,
}: {
  row: Extract<TimelineRow, { kind: 'ball' }>;
  isLatest: boolean;
}) {
  return (
    <motion.li
      initial={isLatest ? { opacity: 0.65, y: -6 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: 'easeOut' }}
      className="flex gap-4 border-b border-slate-100 py-4 last:border-b-0 dark:border-slate-800"
    >
      <div className="flex w-12 shrink-0 flex-col items-center gap-1.5 pt-0.5">
        <span className="text-[13px] font-bold tabular-nums text-ink dark:text-white">
          {row.overLabel}
        </span>
        <span
          className={`inline-flex h-8 min-w-8 items-center justify-center rounded-full px-1.5 text-[12px] font-bold tabular-nums ${ballColorClass(row.ball)}`}
        >
          {ballTextLabel(row.ball)}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-[15px] font-semibold text-ink dark:text-white">
            {row.bowler} to {row.batter}
          </span>
          <span className="text-[13px] text-muted">{row.timeLabel}</span>
        </div>

        <p className="mt-1 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
          {row.mainText}
        </p>

        {row.aiInsight && (
          <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-[13px] text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
            <span className="font-semibold text-ink dark:text-white">Insight: </span>
            {row.aiInsight}
          </p>
        )}
      </div>
    </motion.li>
  );
});

const OverSummaryCard = memo(function OverSummaryCard({
  row,
}: {
  row: Extract<TimelineRow, { kind: 'over_summary' }>;
}) {
  return (
    <li className="my-3 rounded-[12px] border border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-slate-700 dark:bg-slate-800/60">
      <div className="flex flex-wrap items-center justify-between gap-3 text-[13px]">
        <span className="font-bold uppercase tracking-wide text-ink dark:text-white">
          Over {row.overNumber}
        </span>
        <div className="flex flex-wrap items-center gap-5 tabular-nums">
          <span>
            <span className="text-muted">Runs </span>
            <strong className="text-ink dark:text-white">
              {row.runs}
              {row.wickets > 0 ? ` (${row.wickets}W)` : ''}
            </strong>
          </span>
          <span>
            <span className="text-muted">Score </span>
            <strong className="text-ink dark:text-white">{row.scoreAfter}</strong>
          </span>
          {row.requiredText && (
            <span>
              <span className="text-muted">Required </span>
              <strong className="text-amber-700 dark:text-amber-400">{row.requiredText}</strong>
            </span>
          )}
        </div>
      </div>
    </li>
  );
});

/**
 * Clean timeline Commentary Feed (newest first) with Over Summary cards
 * and windowed rendering so long histories stay fast.
 */
export const CommentaryFeed = memo(function CommentaryFeed({
  balls,
  highlightedSeq = null,
  target = null,
  maxOvers = 20,
  currentInnings = 1,
}: CommentaryFeedProps) {
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE);
  const listRef = useRef<HTMLUListElement | null>(null);
  const prevScrollHeightRef = useRef(0);
  const prevLengthRef = useRef(balls.length);

  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (balls.length > prevLengthRef.current && el.scrollTop > 40) {
      const delta = el.scrollHeight - prevScrollHeightRef.current;
      if (delta > 0) el.scrollTop += delta;
    }
    prevScrollHeightRef.current = el.scrollHeight;
    prevLengthRef.current = balls.length;
  }, [balls.length]);

  const { rows, totalRows } = useMemo(() => {
    const batterTotals = new Map<string, number>();
    const overStats = new Map<string, { runs: number; wickets: number }>();

    const entries: TimelineRow[] = [];
    for (let i = 0; i < balls.length; i += 1) {
      const ball = balls[i];
      const key = `${ball.innings}:${ball.batsman}`;
      const prevRuns = batterTotals.get(key) ?? 0;
      const syntheticPrior: Ball[] = prevRuns > 0 ? [{ ...ball, runsOffBat: prevRuns, seq: -1 }] : [];
      const built = buildCommentaryEntry(ball, syntheticPrior);
      batterTotals.set(key, prevRuns + ball.runsOffBat);

      const overKey = `${ball.innings}:${ball.over}`;
      const stats = overStats.get(overKey) ?? { runs: 0, wickets: 0 };
      stats.runs += ball.totalRuns;
      if (ball.wicket) stats.wickets += 1;
      overStats.set(overKey, stats);

      entries.push({
        kind: 'ball',
        key: `b-${ball.seq}`,
        seq: ball.seq,
        overLabel: formatOver(ball.over, ball.ballInOver),
        timeLabel: formatClock(ball.timestamp),
        bowler: ball.bowler,
        batter: ball.batsman,
        mainText: built.mainText,
        aiInsight: built.aiInsight,
        ball,
      });

      const nextBall = balls[i + 1];
      const overFinished =
        (nextBall && (nextBall.over !== ball.over || nextBall.innings !== ball.innings)) ||
        (ball.legalBall && ball.ballInOver === 6);

      if (overFinished) {
        const [ovPart = '0', ballPart = '0'] = ball.scoreAfter.overs.split('.');
        const legalDone = (Number.parseInt(ovPart, 10) || 0) * 6 + (Number.parseInt(ballPart, 10) || 0);
        const ballsLeft = Math.max(0, maxOvers * 6 - legalDone);
        const requiredText =
          target !== null && ball.innings === currentInnings && ball.innings > 1
            ? `${Math.max(0, target - ball.scoreAfter.runs)} from ${ballsLeft}`
            : null;

        entries.push({
          kind: 'over_summary',
          key: `ov-${ball.innings}-${ball.over}-${ball.seq}`,
          overNumber: ball.over + 1,
          runs: stats.runs,
          wickets: stats.wickets,
          scoreAfter: `${ball.scoreAfter.runs}/${ball.scoreAfter.wickets}`,
          requiredText,
        });
      }
    }

    const reversed = entries.reverse();
    return {
      rows: reversed.slice(0, visibleCount),
      totalRows: reversed.length,
    };
  }, [balls, visibleCount, target, maxOvers, currentInnings]);

  const latestBallSeq = balls.length > 0 ? balls[balls.length - 1].seq : null;

  return (
    <section aria-label="Ball-by-ball commentary" className="kb-card">
      <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
        <h2 className="text-[20px] font-bold text-ink dark:text-white">Commentary</h2>
        <span className="text-[13px] font-medium text-muted">
          {balls.length} deliveries
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="py-12 text-center text-[15px] text-muted">
          Live commentary will appear here as deliveries are bowled.
        </p>
      ) : (
        <>
          <ul
            ref={listRef}
            aria-live="polite"
            style={{ overflowAnchor: 'none' }}
            className="kb-scroll max-h-[760px] overflow-y-auto pr-1"
          >
            {rows.map((row) =>
              row.kind === 'over_summary' ? (
                <OverSummaryCard key={row.key} row={row} />
              ) : (
                <BallTimelineItem
                  key={row.key}
                  row={row}
                  isLatest={
                    row.seq === latestBallSeq ||
                    (highlightedSeq !== null && row.seq === highlightedSeq)
                  }
                />
              ),
            )}
          </ul>

          {totalRows > rows.length && (
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + LOAD_STEP)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-[13px] font-semibold text-ink hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                Show older deliveries ({totalRows - rows.length} more)
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
});
