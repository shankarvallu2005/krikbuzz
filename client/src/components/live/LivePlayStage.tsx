import { memo, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Film, Sparkles, Trophy } from 'lucide-react';
import type { Ball } from '../../types';
import {
  PHASE_TIMINGS_MS,
  type LivePlayPhase,
  type OverBreakSummary,
  type SpecialEvent,
  type WicketSequenceStep,
} from '../../engine/LivePlayEngine';

interface LivePlayStageProps {
  phase: LivePlayPhase;
  statusText: string;
  activeBall: Ball | null;
  resultLabel: string;
  specialEvent: SpecialEvent;
  milestoneBanner: string | null;
  wicketStep: WicketSequenceStep;
  replayActive: boolean;
  pauseDurationMs: number;
  overBreak: OverBreakSummary | null;
  fallbackBowler: string;
  fallbackBatter: string;
}

const CONFETTI_PIECES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  x: ((i % 6) - 2.5) * 44,
  y: -60 - (i % 3) * 32,
  rotate: i * 47,
  color: i % 3 === 0 ? '#f5b82e' : i % 3 === 1 ? '#3b82f6' : '#a855f7',
}));

function stageBackdropClass(specialEvent: SpecialEvent, isOverBreak: boolean): string {
  if (isOverBreak) {
    return 'ring-2 ring-boundary/40 bg-gradient-to-br from-boundary/15 via-white to-slate-50 dark:from-boundary/20 dark:via-surface dark:to-navy';
  }
  switch (specialEvent) {
    case 'four':
      return 'ring-2 ring-boundary/60 bg-gradient-to-br from-boundary/20 via-white to-blue-50 dark:from-boundary/25 dark:via-surface dark:to-navy';
    case 'six':
      return 'ring-2 ring-momentum/60 bg-gradient-to-br from-momentum/25 via-white to-purple-50 dark:from-momentum/30 dark:via-surface dark:to-navy';
    case 'wicket':
      return 'ring-2 ring-wicket/70 bg-gradient-to-br from-wicket/25 via-white to-red-50 dark:from-wicket/30 dark:via-surface dark:to-navy';
    case 'wide':
      return 'ring-2 ring-pressure/60 bg-gradient-to-br from-pressure/20 via-white to-amber-50 dark:from-pressure/25 dark:via-surface dark:to-navy';
    case 'noball':
      return 'ring-2 ring-ai/60 bg-gradient-to-br from-ai/20 via-white to-orange-50 dark:from-ai/25 dark:via-surface dark:to-navy';
    case 'fifty':
    case 'hundred':
    case 'team200':
      return 'ring-2 ring-buzz/80 bg-gradient-to-br from-buzz/25 via-white to-amber-50 dark:from-buzz/25 dark:via-surface dark:to-navy';
    default:
      return 'border-slate-200 bg-white dark:border-white/10 dark:bg-surface';
  }
}

function resultStyle(
  specialEvent: SpecialEvent,
  label: string,
): { text: string; badge?: string; badgeClass?: string } {
  if (specialEvent === 'wicket' || label === 'OUT') {
    return {
      text: 'text-wicket drop-shadow-[0_0_24px_rgba(239,68,68,0.65)]',
      badge: 'WICKET',
      badgeClass: 'bg-wicket text-white',
    };
  }
  if (specialEvent === 'six' || label === 'SIX') {
    return {
      text: 'text-momentum drop-shadow-[0_0_26px_rgba(168,85,247,0.75)]',
      badge: 'MASSIVE SIX',
      badgeClass: 'bg-momentum text-white',
    };
  }
  if (specialEvent === 'four' || label === 'FOUR') {
    return {
      text: 'text-boundary drop-shadow-[0_0_24px_rgba(59,130,246,0.65)]',
      badge: 'BOUNDARY',
      badgeClass: 'bg-boundary text-white',
    };
  }
  if (specialEvent === 'wide' || label === 'WIDE') {
    return {
      text: 'text-pressure',
      badge: 'EXTRA · WIDE',
      badgeClass: 'bg-pressure text-slate-950',
    };
  }
  if (specialEvent === 'noball' || label === 'NO BALL') {
    return {
      text: 'text-ai',
      badge: 'NO BALL',
      badgeClass: 'bg-ai text-white',
    };
  }
  if (specialEvent === 'fifty' || specialEvent === 'hundred' || specialEvent === 'team200') {
    return {
      text: 'text-buzz drop-shadow-[0_0_28px_rgba(245,184,46,0.75)]',
      badge:
        specialEvent === 'hundred'
          ? 'CENTURY'
          : specialEvent === 'team200'
            ? 'TEAM 200'
            : 'HALF CENTURY',
      badgeClass: 'bg-buzz text-slate-950',
    };
  }
  if (label === 'DOT') {
    return { text: 'text-slate-500 dark:text-slate-300' };
  }
  return { text: 'text-score drop-shadow-[0_0_20px_rgba(34,197,94,0.5)]' };
}

const CountdownBadge = memo(function CountdownBadge({ endsAt }: { endsAt: number }) {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)),
  );

  useEffect(() => {
    const tick = () => {
      const next = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setSecondsLeft((prev) => (prev === next ? prev : next));
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [endsAt]);

  return (
    <div className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold tabular-nums text-buzz">
      Next over in {secondsLeft}s
    </div>
  );
});

const WICKET_LABELS: Record<Exclude<WicketSequenceStep, null>, string> = {
  alert: '🚨 WICKET!',
  replay: 'Replay Animation',
  dismissed: 'Dismissed Batter',
  celebration: 'Bowler Celebration',
  walking_in: 'New Batter Walking In...',
};

export const LivePlayStage = memo(function LivePlayStage({
  phase,
  statusText,
  activeBall,
  resultLabel,
  specialEvent,
  milestoneBanner,
  wicketStep,
  replayActive,
  pauseDurationMs,
  overBreak,
  fallbackBowler,
  fallbackBatter,
}: LivePlayStageProps) {
  const bowler = activeBall?.bowler ?? fallbackBowler;
  const batter = activeBall?.batsman ?? fallbackBatter;
  const showResult = phase === 'result' && Boolean(resultLabel);
  const showBall = phase === 'travel' || phase === 'prepare' || phase === 'impact' || replayActive;
  const showConfetti =
    showResult && (specialEvent === 'hundred' || specialEvent === 'team200');
  const style = resultStyle(specialEvent, resultLabel);
  const isOverBreak = phase === 'overBreak' && overBreak !== null;

  return (
    <motion.section
      aria-label="Live Play broadcast stage"
      animate={
        specialEvent === 'wicket' && showResult
          ? { x: [0, -8, 8, -6, 6, -3, 3, 0] }
          : { x: 0 }
      }
      transition={{ duration: 0.45 }}
      className={`relative overflow-hidden rounded-3xl border px-4 py-5 shadow-sm transition-colors duration-300 sm:px-7 sm:py-6 ${stageBackdropClass(
        showResult || replayActive ? specialEvent : null,
        isOverBreak,
      )}`}
    >
      {/* SIX expanding crowd pulse (stable key per ball — plays once without restart) */}
      <AnimatePresence>
        {(showResult || replayActive) && specialEvent === 'six' && (
          <motion.div
            key={`six-pulse-${activeBall?.seq ?? 0}`}
            initial={{ scale: 0.4, opacity: 0.65 }}
            animate={{ scale: 2.3, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.1, ease: 'easeOut' }}
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-momentum"
          />
        )}
      </AnimatePresence>

      {/* FOUR blue flash + crowd pulse (stable key per ball) */}
      <AnimatePresence>
        {(showResult || replayActive) && specialEvent === 'four' && (
          <motion.div
            key={`four-flash-${activeBall?.seq ?? 0}`}
            initial={{ opacity: 0.5 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.85 }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-boundary/25"
          />
        )}
      </AnimatePresence>

      {/* WICKET red pulse */}
      <AnimatePresence>
        {showResult && specialEvent === 'wicket' && (
          <motion.div
            key="wicket-flash"
            initial={{ opacity: 0.65 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9 }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-wicket/25"
          />
        )}
      </AnimatePresence>

      {/* Broadcast Header & Status Panel (no developer/debug indicators) */}
      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
          <span className="text-base" aria-hidden="true">🏏</span>
          <span>Live Play</span>
          {activeBall && (
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700 dark:bg-white/10 dark:text-slate-200">
              Ball {activeBall.over}.{activeBall.ballInOver}
            </span>
          )}
          {replayActive && (
            <span className="inline-flex items-center gap-1 rounded-full bg-wicket px-2 py-0.5 text-[10px] font-black text-white">
              <Film className="h-3 w-3" aria-hidden="true" />
              REPLAY
            </span>
          )}
        </div>

        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
        >
          <span>{statusText}</span>
        </div>
      </div>

      {/* End of Over Broadcast Break Card */}
      <AnimatePresence mode="wait">
        {isOverBreak && overBreak ? (
          <motion.div
            key={`over-break-${overBreak.overNumber}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.35 }}
            className="relative mt-5 rounded-2xl border border-boundary/30 bg-slate-950/90 p-5 text-white shadow-xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-widest text-boundary">
                  End of Over
                </div>
                <div className="text-2xl font-black">Over {overBreak.overNumber} Complete</div>
              </div>
              <CountdownBadge endsAt={overBreak.endsAt} />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              <BreakStat label="Current Score" value={overBreak.score} accent="text-score" />
              <BreakStat label="Runs in Over" value={String(overBreak.runsInOver)} accent="text-boundary" />
              <BreakStat label="Current RR" value={overBreak.runRate.toFixed(2)} accent="text-white" />
              <BreakStat
                label="Win Probability"
                value={
                  overBreak.winProbability
                    ? `${overBreak.winProbability.teamA.name} ${overBreak.winProbability.teamA.probability}%`
                    : '—'
                }
                accent="text-ai"
              />
              <BreakStat
                label="Partnership"
                value={`${overBreak.partnershipRuns} (${overBreak.partnershipBalls})`}
                accent="text-momentum"
              />
            </div>

            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <motion.div
                initial={{ width: '100%' }}
                animate={{ width: '0%' }}
                transition={{ duration: overBreak.durationMs / 1000, ease: 'linear' }}
                className="h-full rounded-full bg-gradient-to-r from-score to-boundary"
              />
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="pitch-lane"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative mt-5 flex h-24 items-center justify-between gap-2 rounded-2xl border border-emerald-500/20 bg-gradient-to-r from-pitch/90 via-emerald-900/75 to-pitch/90 px-3 sm:h-28 sm:px-6 lg:h-32"
          >
            {/* Pitch strip */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-14 right-14 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-amber-200/35 sm:left-28 sm:right-28"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-14 top-1/2 h-10 w-0.5 -translate-y-1/2 bg-white/40 sm:left-28"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-14 top-1/2 h-10 w-0.5 -translate-y-1/2 bg-white/40 sm:right-28"
            />

            {/* Bowler */}
            <motion.div
              animate={
                phase === 'prepare'
                  ? { x: [0, 8, 0] }
                  : wicketStep === 'celebration'
                    ? { scale: [1, 1.18, 1] }
                    : { x: 0, scale: 1 }
              }
              transition={{ duration: 0.45 }}
              className="relative z-10 flex w-20 shrink-0 flex-col items-center text-center sm:w-28"
            >
              <span className="text-xl sm:text-2xl" aria-hidden="true">🏃</span>
              <span className="mt-1 max-w-full truncate text-[10px] font-bold text-emerald-100 sm:text-xs">
                {bowler}
              </span>
              <span className="text-[9px] uppercase tracking-wider text-emerald-300/80">Bowler</span>
            </motion.div>

            {/* Ball Travel Track (GPU transform only — 60 FPS) */}
            <div className="relative mx-2 h-8 flex-1 overflow-visible">
              {showBall && (
                <motion.div
                  key={`ball-${activeBall?.seq ?? 0}-${replayActive ? 'rep' : 'live'}`}
                  initial={{ x: '0%' }}
                  animate={
                    phase === 'travel' || replayActive
                      ? { x: '94%' }
                      : phase === 'impact'
                        ? { x: '98%' }
                        : { x: '0%' }
                  }
                  transition={{
                    duration: replayActive
                      ? 0.9
                      : phase === 'travel'
                        ? PHASE_TIMINGS_MS.travel / 1000
                        : 0.2,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="absolute inset-y-0 left-0 right-0 flex items-center"
                >
                  <motion.span
                    animate={
                      phase === 'travel' || replayActive
                        ? { scale: [0.95, 1.25, 1], opacity: 1 }
                        : phase === 'impact'
                          ? { scale: 1.5, opacity: 0.15 }
                          : { scale: 0.9, opacity: 1 }
                    }
                    transition={{ duration: replayActive ? 0.9 : 0.7 }}
                    className={`inline-block h-4 w-4 rounded-full ring-1 ring-white/50 sm:h-5 sm:w-5 ${
                      replayActive
                        ? 'bg-gradient-to-br from-amber-300 via-buzz to-orange-600 shadow-[0_0_18px_rgba(245,184,46,0.9)]'
                        : 'bg-gradient-to-br from-rose-400 via-red-600 to-red-900 shadow-[0_0_16px_rgba(239,68,68,0.85)]'
                    }`}
                  />
                </motion.div>
              )}

              {/* Impact Burst */}
              <AnimatePresence>
                {phase === 'impact' && (
                  <motion.div
                    key={`impact-${activeBall?.seq}`}
                    initial={{ scale: 0.2, opacity: 1 }}
                    animate={{ scale: 1.9, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.24, ease: 'easeOut' }}
                    aria-hidden="true"
                    className="pointer-events-none absolute right-0 top-1/2 z-20 h-10 w-10 -translate-y-1/2 rounded-full border-2 border-buzz bg-buzz/30"
                  />
                )}
              </AnimatePresence>
            </div>

            {/* Batter */}
            <motion.div
              animate={
                phase === 'impact'
                  ? { scale: [1, 1.15, 1] }
                  : wicketStep === 'dismissed'
                    ? { opacity: 0.35, x: -10 }
                    : { scale: 1, opacity: 1, x: 0 }
              }
              transition={{ duration: 0.3 }}
              className="relative z-10 flex w-20 shrink-0 flex-col items-center text-center sm:w-28"
            >
              <span className="text-xl sm:text-2xl" aria-hidden="true">🏏</span>
              <span className="mt-1 max-w-full truncate text-[10px] font-bold text-emerald-100 sm:text-xs">
                {batter}
              </span>
              <span className="text-[9px] uppercase tracking-wider text-emerald-300/80">Batter</span>
            </motion.div>

            {/* Giant Center Result / Wicket Broadcast Overlay (stable key avoids backdrop remount flicker) */}
            <AnimatePresence>
              {(showResult || wicketStep !== null) && (
                <motion.div
                  key={`result-${activeBall?.seq ?? 0}`}
                  initial={{ scale: 0.55, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 1.1, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 250, damping: 20 }}
                  className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center rounded-2xl bg-slate-950/72 backdrop-blur-[2px]"
                >
                  {showConfetti &&
                    CONFETTI_PIECES.map((piece) => (
                      <motion.span
                        key={piece.id}
                        initial={{ x: 0, y: 0, opacity: 1, scale: 0.8, rotate: 0 }}
                        animate={{
                          x: piece.x * 2,
                          y: piece.y,
                          opacity: 0,
                          scale: 1.1,
                          rotate: piece.rotate,
                        }}
                        transition={{ duration: 0.95, ease: 'easeOut' }}
                        style={{ backgroundColor: piece.color }}
                        className="absolute h-2.5 w-2.5 rounded-sm"
                      />
                    ))}

                  {wicketStep ? (
                    <>
                      <span className="mb-1 rounded-full bg-wicket px-3 py-0.5 text-[10px] font-black uppercase tracking-widest text-white">
                        {WICKET_LABELS[wicketStep]}
                      </span>
                      <div className="text-center text-2xl font-black text-white sm:text-4xl">
                        {wicketStep === 'dismissed'
                          ? `${activeBall?.batsman ?? ''} OUT`
                          : wicketStep === 'celebration'
                            ? `${activeBall?.bowler ?? ''} Strikes!`
                            : wicketStep === 'walking_in'
                              ? 'New Batter Walking In...'
                              : 'WICKET!'}
                      </div>
                    </>
                  ) : (
                    <>
                      {style.badge && (
                        <span
                          className={`mb-1 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-widest ${style.badgeClass}`}
                        >
                          {specialEvent === 'hundred' || specialEvent === 'team200' ? (
                            <Trophy className="h-3 w-3" />
                          ) : (
                            <Sparkles className="h-3 w-3" />
                          )}
                          {style.badge}
                        </span>
                      )}
                      <div
                        className={`text-4xl font-black tracking-tight sm:text-5xl lg:text-6xl ${style.text}`}
                      >
                        {milestoneBanner ?? resultLabel}
                      </div>
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Subtle Crowd Pause breathing bar */}
      {phase === 'pause' && pauseDurationMs > 0 && (
        <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
          <motion.div
            key={`pause-${activeBall?.seq}`}
            initial={{ width: '100%' }}
            animate={{ width: '0%' }}
            transition={{ duration: pauseDurationMs / 1000, ease: 'linear' }}
            className="h-full rounded-full bg-score/70"
          />
        </div>
      )}
    </motion.section>
  );
});

function BreakStat({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </div>
      <div className={`mt-0.5 text-sm font-extrabold tabular-nums sm:text-base ${accent}`}>
        {value}
      </div>
    </div>
  );
}
