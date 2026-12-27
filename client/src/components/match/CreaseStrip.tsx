import { memo, useMemo } from 'react';
import { motion } from 'framer-motion';
import { PlayerAvatar } from '../common/PlayerAvatar';
import type { Ball, BatterAnalytics, BowlerAnalytics, PartnershipStats } from '../../types';
import { formatOver } from '../../utils/format';
import { ballColorClass, ballTextLabel } from './ballStyles';

interface CreaseStripProps {
  strikerName: string;
  nonStrikerName: string | null;
  bowlerName: string;
  batters: BatterAnalytics[];
  bowlers: BowlerAnalytics[];
  partnership: PartnershipStats | null;
  onSelectPlayer: (name: string) => void;
  dismissedBatter?: string | null;
  incomingBatter?: string | null;
  committedBalls?: Ball[];
  currentInnings?: number;
}

interface BatterCardProps {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  recentBalls: Ball[];
  recentKey: string;
  isStriker: boolean;
  isDismissed: boolean;
  onSelectPlayer: (name: string) => void;
}

const BatterCard = memo(
  function BatterCard({
    name,
    runs,
    balls,
    fours,
    sixes,
    strikeRate,
    recentBalls,
    isStriker,
    isDismissed,
    onSelectPlayer,
  }: BatterCardProps) {
    return (
      <div
        className={`rounded-[16px] border p-5 ${
          isDismissed
            ? 'border-red-200 bg-red-50/40 dark:border-red-900/40 dark:bg-red-950/20'
            : isStriker
              ? 'border-brand/40 bg-white dark:border-brand/50 dark:bg-surface'
              : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-surface'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectPlayer(name)}
            className="flex min-w-0 items-center gap-3 text-left hover:text-brand"
          >
            <PlayerAvatar name={name} team={isStriker ? 'IND' : 'AUS'} size="sm" />
            <span className="min-w-0">
              <span
                className={`flex items-center gap-1.5 truncate text-[16px] font-bold ${
                  isDismissed ? 'line-through text-red-600 dark:text-red-400' : 'text-ink dark:text-white'
                }`}
              >
                <span className="truncate">{name}</span>
                {isStriker && !isDismissed && (
                  <span aria-label="On strike" className="shrink-0 text-[14px]">🏏</span>
                )}
              </span>
              <span className="mt-0.5 inline-flex items-center gap-1.5 text-[11px]">
                <span
                  className={`rounded-md px-1.5 py-0.5 font-bold uppercase tracking-wide ${
                    isDismissed
                      ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                      : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  }`}
                >
                  {isDismissed ? 'OUT' : 'NOT OUT'}
                </span>
                {isStriker && !isDismissed && <span className="font-semibold text-brand">Striker</span>}
              </span>
            </span>
          </button>

          <div className="shrink-0 text-right">
            <motion.span
              key={runs}
              initial={{ opacity: 0.65, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="text-[28px] font-bold leading-none tabular-nums text-ink dark:text-white"
            >
              {runs}
            </motion.span>
            <span className="ml-1 text-[15px] font-medium tabular-nums text-muted">
              ({balls})
            </span>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-100 pt-3 text-[13px] dark:border-slate-800">
          <div>
            <dt className="text-muted">4s</dt>
            <dd className="font-semibold tabular-nums text-ink dark:text-white">{fours}</dd>
          </div>
          <div>
            <dt className="text-muted">6s</dt>
            <dd className="font-semibold tabular-nums text-ink dark:text-white">{sixes}</dd>
          </div>
          <div className="text-right">
            <dt className="text-muted">SR</dt>
            <dd className="font-semibold tabular-nums text-ink dark:text-white">
              {strikeRate.toFixed(1)}
            </dd>
          </div>
        </dl>

        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
          <span className="mr-1 text-[12px] font-medium text-muted">Recent</span>
          {recentBalls.length === 0 ? (
            <span className="text-[13px] text-muted">Yet to face</span>
          ) : (
            recentBalls.map((ball) => (
              <span
                key={ball.seq}
                title={ball.commentary || `Ball ${ball.over}.${ball.ballInOver}`}
                className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums ${ballColorClass(ball)}`}
              >
                {ballTextLabel(ball)}
              </span>
            ))
          )}
        </div>
      </div>
    );
  },
  (prev, next) =>
    prev.name === next.name &&
    prev.runs === next.runs &&
    prev.balls === next.balls &&
    prev.fours === next.fours &&
    prev.sixes === next.sixes &&
    prev.strikeRate === next.strikeRate &&
    prev.recentKey === next.recentKey &&
    prev.isStriker === next.isStriker &&
    prev.isDismissed === next.isDismissed &&
    prev.onSelectPlayer === next.onSelectPlayer,
);

const EMPTY_BALLS: Ball[] = [];

export const CreaseStrip = memo(function CreaseStrip({
  strikerName,
  nonStrikerName,
  bowlerName,
  batters,
  bowlers,
  partnership,
  onSelectPlayer,
  dismissedBatter = null,
  committedBalls = EMPTY_BALLS,
  currentInnings = 1,
}: CreaseStripProps) {
  const { batterCards, bowler, pRuns, pBalls, pRate, lastWicket } = useMemo(() => {
    const inningsBalls = committedBalls.filter((b) => b.innings === currentInnings);

    const buildBatter = (name: string, isStriker: boolean) => {
      const faced = inningsBalls.filter((b) => b.batsman === name);
      const recentBalls = faced.slice(-6);
      const recentKey = recentBalls.map((b) => b.seq).join(',');
      if (faced.length > 0) {
        const runs = faced.reduce((sum, b) => sum + b.runsOffBat, 0);
        const legal = faced.filter((b) => b.legalBall).length;
        const fours = faced.filter((b) => b.runsOffBat === 4).length;
        const sixes = faced.filter((b) => b.runsOffBat === 6).length;
        const strikeRate = legal === 0 ? 0 : Number(((runs / legal) * 100).toFixed(1));
        return {
          name,
          runs,
          balls: legal,
          fours,
          sixes,
          strikeRate,
          recentBalls,
          recentKey,
          isStriker,
          isDismissed: dismissedBatter === name,
        };
      }
      const fallback = batters.find((b) => b.name === name);
      return {
        name,
        runs: fallback?.runs ?? 0,
        balls: fallback?.balls ?? 0,
        fours: fallback?.fours ?? 0,
        sixes: fallback?.sixes ?? 0,
        strikeRate: fallback?.strikeRate ?? 0,
        recentBalls: EMPTY_BALLS,
        recentKey: '',
        isStriker,
        isDismissed: dismissedBatter === name,
      };
    };

    const resolvedNonStrikerName =
      nonStrikerName ??
      partnership?.batters.find((n) => n !== strikerName) ??
      batters.find((b) => b.name !== strikerName)?.name ??
      null;

    const cards = [buildBatter(strikerName, true)];
    if (resolvedNonStrikerName) {
      cards.push(buildBatter(resolvedNonStrikerName, false));
    }

    const bowlerBalls = inningsBalls.filter((b) => b.bowler === bowlerName);
    const bowlerLegal = bowlerBalls.filter((b) => b.legalBall).length;
    const bowlerRuns = bowlerBalls.reduce((sum, b) => sum + b.totalRuns, 0);
    const bowlerWickets = bowlerBalls.filter((b) => b.wicket).length;
    const fallbackBowler = bowlers.find((w) => w.name === bowlerName);
    const activeBowler =
      bowlerBalls.length > 0
        ? {
            name: bowlerName,
            overs: `${Math.floor(bowlerLegal / 6)}.${bowlerLegal % 6}`,
            runsConceded: bowlerRuns,
            wickets: bowlerWickets,
            economy: bowlerLegal === 0 ? 0 : Number(((bowlerRuns / bowlerLegal) * 6).toFixed(2)),
          }
        : (fallbackBowler ?? {
            name: bowlerName,
            overs: '0.0',
            runsConceded: 0,
            wickets: 0,
            economy: 0,
          });

    let lastWicketIdx = -1;
    for (let i = inningsBalls.length - 1; i >= 0; i -= 1) {
      if (inningsBalls[i].wicket) {
        lastWicketIdx = i;
        break;
      }
    }
    const standBalls = inningsBalls.slice(lastWicketIdx + 1);
    const runs =
      standBalls.length > 0
        ? standBalls.reduce((sum, b) => sum + b.totalRuns, 0)
        : (partnership?.runs ?? 0);
    const balls =
      standBalls.length > 0
        ? standBalls.filter((b) => b.legalBall).length
        : (partnership?.balls ?? 0);
    const rate = balls === 0 ? 0 : Number(((runs / balls) * 6).toFixed(2));
    const wicketBall = lastWicketIdx >= 0 ? inningsBalls[lastWicketIdx] : null;

    return {
      batterCards: cards,
      bowler: activeBowler,
      pRuns: runs,
      pBalls: balls,
      pRate: rate,
      lastWicket: wicketBall,
    };
  }, [
    committedBalls,
    currentInnings,
    strikerName,
    nonStrikerName,
    bowlerName,
    batters,
    bowlers,
    partnership,
    dismissedBatter,
  ]);

  return (
    <section aria-label="Current batters, bowler, and partnership" className="space-y-5">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {batterCards.map((card) => (
          <BatterCard
            key={card.name}
            name={card.name}
            runs={card.runs}
            balls={card.balls}
            fours={card.fours}
            sixes={card.sixes}
            strikeRate={card.strikeRate}
            recentBalls={card.recentBalls}
            recentKey={card.recentKey}
            isStriker={card.isStriker}
            isDismissed={card.isDismissed}
            onSelectPlayer={onSelectPlayer}
          />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Current Bowler */}
        <div className="rounded-[16px] border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-surface">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onSelectPlayer(bowler.name)}
              className="flex min-w-0 items-center gap-3 text-left hover:text-brand"
            >
              <PlayerAvatar name={bowler.name} team="AUS" size="sm" />
              <span className="min-w-0">
                <span className="block truncate text-[16px] font-bold text-ink dark:text-white">
                  {bowler.name}
                </span>
                <span className="block text-[13px] text-muted">Current Bowler</span>
              </span>
            </button>
            <div className="shrink-0 text-right">
              <span className="text-[22px] font-bold tabular-nums text-red-600 dark:text-red-400">
                {bowler.wickets}/{bowler.runsConceded}
              </span>
              <span className="block text-[13px] tabular-nums text-muted">
                {bowler.overs} ov · Econ {bowler.economy.toFixed(2)}
              </span>
            </div>
          </div>
        </div>

        {/* Partnership & Last Wicket */}
        <div className="rounded-[16px] border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-surface">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-[13px] font-medium text-muted">Partnership</div>
              <div className="mt-0.5 text-[22px] font-bold tabular-nums text-ink dark:text-white">
                {pRuns}{' '}
                <span className="text-[15px] font-normal text-muted">
                  ({pBalls} balls · RR {pRate.toFixed(2)})
                </span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[13px] font-medium text-muted">Last Wicket</div>
              <div className="mt-0.5 max-w-[180px] truncate text-[14px] font-semibold text-ink dark:text-white">
                {lastWicket
                  ? `${lastWicket.batsman} (${formatOver(lastWicket.over, lastWicket.ballInOver)})`
                  : 'None yet'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});
