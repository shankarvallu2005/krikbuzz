import { memo, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PlayCircle } from 'lucide-react';
import type { Ball } from '../../types';
import { TeamBadge } from '../common/TeamBadge';
import { ballColorClass, ballTextLabel } from './ballStyles';

export interface MatchHeroProps {
  seriesName: string;
  teamsLabel: string;
  isLive: boolean;
  lifecycleLabel?: string;
  freeHit?: boolean;
  battingTeamName?: string;
  battingTeamShort?: string;
  bowlingTeamName?: string;
  currentInningsNumber?: number;
  firstInningsSummary?: string | null;
  runs: number;
  wickets: number;
  overs: string;
  runRate: number;
  requiredRunRate: number | null;
  target: number | null;
  ballsRemaining: number;
  teamAName: string;
  teamBName: string;
  teamAProb: number;
  teamBProb: number;
  lastBall: Ball | null;
  isAdmin: boolean;
  onSimulate: () => void;
  simulateError: string | null;
}

/**
 * Premium Dark Match Hero — the only gradient surface in the design system.
 * Animates only Score, Win Probability, and Last Ball Result (250ms easeOut).
 */
export const HeroMatchCard = memo(function HeroMatchCard({
  seriesName,
  teamsLabel,
  isLive,
  lifecycleLabel,
  freeHit = false,
  battingTeamName,
  battingTeamShort,
  bowlingTeamName,
  currentInningsNumber,
  firstInningsSummary,
  runs,
  wickets,
  overs,
  runRate,
  requiredRunRate,
  target,
  ballsRemaining,
  teamAName,
  teamBName,
  teamAProb,
  teamBProb,
  lastBall,
  isAdmin,
  onSimulate,
  simulateError,
}: MatchHeroProps) {
  const runsNeeded = target !== null ? Math.max(0, target - runs) : null;
  const [floatingBadge, setFloatingBadge] = useState<{ key: number; label: string; className: string } | null>(null);

  useEffect(() => {
    if (!lastBall) return;
    let badge: { label: string; className: string } | null = null;
    if (lastBall.wicket) badge = { label: 'OUT!', className: 'bg-red-600 text-white' };
    else if (lastBall.extraType === 'wide') badge = { label: 'WIDE', className: 'bg-yellow-400 text-slate-950' };
    else if (lastBall.extraType === 'noball') badge = { label: 'NO BALL', className: 'bg-pink-500 text-white' };
    else if (lastBall.runsOffBat === 6) badge = { label: 'SIX!', className: 'bg-purple-600 text-white' };
    else if (lastBall.runsOffBat === 4) badge = { label: 'FOUR!', className: 'bg-orange-500 text-white' };
    if (!badge) return;

    setFloatingBadge({ key: lastBall.seq, ...badge });
    const timer = window.setTimeout(() => setFloatingBadge(null), 2000);
    return () => window.clearTimeout(timer);
  }, [lastBall]);

  return (
    <section
      aria-label="Match hero scoreboard"
      className="relative overflow-hidden rounded-[16px] bg-gradient-to-br from-hero-start to-hero-end p-6 text-white shadow-card"
    >
      {/* Floating Event Badge (FOUR / SIX / OUT / WIDE / NO BALL) — disappears after 2s */}
      <AnimatePresence>
        {floatingBadge && (
          <motion.div
            key={floatingBadge.key}
            initial={{ opacity: 0, y: -12, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.9 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className={`pointer-events-none absolute right-6 top-16 z-10 rounded-xl px-4 py-1.5 text-[16px] font-black uppercase tracking-wider shadow-lg ${floatingBadge.className}`}
          >
            {floatingBadge.label}
          </motion.div>
        )}
      </AnimatePresence>
      {/* Top Meta Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {isLive ? (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
              </span>
              LIVE
            </span>
          ) : lifecycleLabel ? (
            <span className="inline-flex items-center rounded-md bg-white/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-100">
              {lifecycleLabel}
            </span>
          ) : null}
          {freeHit && isLive && (
            <span className="inline-flex items-center rounded-md bg-amber-400 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-950">
              FREE HIT
            </span>
          )}
          <span className="text-[13px] font-medium text-slate-300">{seriesName}</span>
        </div>

        <div className="flex items-center gap-2">
          {lastBall && (
            <div className="flex items-center gap-2 text-[13px] text-slate-300">
              <span>Last Ball</span>
              <motion.span
                key={lastBall.seq}
                initial={{ scale: 0.8, opacity: 0.6 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
                className={`inline-flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-[13px] font-bold ${ballColorClass(lastBall)}`}
              >
                {ballTextLabel(lastBall)}
              </motion.span>
            </div>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={onSimulate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-white/20"
            >
              <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Simulate
            </button>
          )}
        </div>
      </div>

      {/* Main Heading & Score */}
      <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1
            aria-label={teamsLabel}
            className="flex flex-wrap items-center gap-2.5 text-[28px] font-bold leading-tight tracking-tight text-white"
          >
            <span
              className={`inline-flex items-center gap-2 ${
                battingTeamName && battingTeamName !== teamAName && isLive ? 'opacity-70' : ''
              }`}
            >
              <TeamBadge team={teamAName} size="md" showLabel label={teamAName} />
              {battingTeamName === teamAName && isLive && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-400/40">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Batting
                </span>
              )}
            </span>
            <span className="text-[18px] font-normal text-slate-400">vs</span>
            <span
              className={`inline-flex items-center gap-2 ${
                battingTeamName && battingTeamName !== teamBName && isLive ? 'opacity-70' : ''
              }`}
            >
              <TeamBadge team={teamBName} size="md" showLabel label={teamBName} />
              {battingTeamName === teamBName && isLive && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-400/40">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Batting
                </span>
              )}
            </span>
          </h1>

          {(battingTeamName || firstInningsSummary) && (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-medium text-slate-300">
              {battingTeamName && (
                <span>
                  {currentInningsNumber === 2 ? '2nd Innings' : '1st Innings'} ·{' '}
                  <span className="font-semibold text-white">{battingTeamName} batting</span>
                  {bowlingTeamName ? ` · ${bowlingTeamName} bowling` : ''}
                </span>
              )}
              {firstInningsSummary && (
                <span className="rounded-md bg-white/10 px-2 py-0.5 text-[12px] font-semibold tabular-nums text-slate-200">
                  1st Inn: {firstInningsSummary}
                </span>
              )}
            </div>
          )}

          <div className="mt-2 flex flex-wrap items-baseline gap-3" aria-live="polite" aria-atomic="true">
            {battingTeamShort && (
              <span className="text-[20px] font-bold uppercase tracking-wide text-emerald-300">
                {battingTeamShort}
              </span>
            )}
            <motion.span
              key={`${runs}-${wickets}`}
              initial={{ opacity: 0.7, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="text-[48px] font-extrabold leading-none tracking-tight tabular-nums text-white"
            >
              {runs}/{wickets}
            </motion.span>
            <span className="text-[20px] font-semibold tabular-nums text-slate-300">
              ({overs} ov)
            </span>
          </div>

          {runsNeeded !== null && target !== null && (
            <p className="mt-2 text-[15px] font-medium text-amber-300">
              {runsNeeded === 0
                ? 'Target achieved'
                : `Need ${runsNeeded} run${runsNeeded === 1 ? '' : 's'} from ${ballsRemaining} ball${ballsRemaining === 1 ? '' : 's'}`}
            </p>
          )}
          {simulateError && <p className="mt-2 text-[13px] text-red-300">{simulateError}</p>}
        </div>

        {/* Rates & Target */}
        <dl className="grid grid-cols-2 gap-4 sm:flex sm:flex-wrap sm:gap-6">
          <div>
            <dt className="text-[13px] font-normal text-slate-400">Current RR</dt>
            <dd className="text-[20px] font-bold tabular-nums text-white">
              {runRate.toFixed(2)}
            </dd>
          </div>
          {requiredRunRate !== null && (
            <div>
              <dt className="text-[13px] font-normal text-slate-400">Required RR</dt>
              <dd className="text-[20px] font-bold tabular-nums text-amber-300">
                {requiredRunRate.toFixed(2)}
              </dd>
            </div>
          )}
          {target !== null && (
            <div>
              <dt className="text-[13px] font-normal text-slate-400">Target</dt>
              <dd className="text-[20px] font-bold tabular-nums text-white">{target}</dd>
            </div>
          )}
        </dl>
      </div>

      {/* Win Probability Bar */}
      <div className="mt-5 border-t border-white/10 pt-4">
        <div className="mb-2 flex items-center justify-between text-[13px] font-semibold">
          <span className="text-slate-200">
            {teamAName} <span className="tabular-nums text-emerald-400">{teamAProb}%</span>
          </span>
          <span className="font-normal text-slate-400">Win Probability</span>
          <span className="text-slate-200">
            <span className="tabular-nums text-blue-400">{teamBProb}%</span> {teamBName}
          </span>
        </div>
        <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/15">
          <motion.div
            className="h-full bg-emerald-500"
            initial={false}
            animate={{ width: `${teamAProb}%` }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
          />
          <motion.div
            className="h-full bg-blue-500"
            initial={false}
            animate={{ width: `${teamBProb}%` }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
          />
        </div>
      </div>
    </section>
  );
});
