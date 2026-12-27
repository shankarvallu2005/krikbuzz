import { memo, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Award, Clock, PlayCircle, Star, Trophy } from 'lucide-react';
import type { Match } from '../../types';

interface MatchLifecycleBannerProps {
  match: Match;
  isAdmin: boolean;
  onStartMatch: () => void;
  onOpenScorecard: () => void;
}

const CONFETTI_PIECES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  leftPct: (i * 17 + 7) % 94,
  delay: (i % 6) * 0.12,
  color: i % 4 === 0 ? '#059669' : i % 4 === 1 ? '#2563eb' : i % 4 === 2 ? '#eab308' : '#7c3aed',
}));

export const MatchLifecycleBanner = memo(function MatchLifecycleBanner({
  match,
  isAdmin,
  onStartMatch,
  onOpenScorecard,
}: MatchLifecycleBannerProps) {
  const lifecycle = match.lifecycleState ?? (match.status === 'completed' ? 'FINISHED' : match.status === 'upcoming' ? 'UPCOMING' : 'LIVE');
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  useEffect(() => {
    if (lifecycle !== 'INNINGS_BREAK' || !match.inningsBreakEndsAt) {
      setSecondsLeft(0);
      return;
    }
    const update = () => {
      const endMs = new Date(match.inningsBreakEndsAt as string).getTime();
      setSecondsLeft(Math.max(0, Math.ceil((endMs - Date.now()) / 1000)));
    };
    update();
    const timer = window.setInterval(update, 250);
    return () => window.clearInterval(timer);
  }, [lifecycle, match.inningsBreakEndsAt]);

  if (lifecycle === 'UPCOMING') {
    return (
      <section className="kb-card flex flex-wrap items-center justify-between gap-4 border-l-4 border-l-blue-600">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            Upcoming Fixture
          </span>
          <h2 className="mt-1 text-[22px] font-bold text-ink dark:text-white">
            {match.teams.join(' vs ')}
          </h2>
          <p className="mt-0.5 text-[14px] text-muted">
            {match.format} ({match.maxOvers} overs) · {match.venue}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={onStartMatch}
            className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-[14px] font-bold text-white hover:opacity-90"
          >
            <PlayCircle className="h-4 w-4" aria-hidden="true" />
            Start Match
          </button>
        )}
      </section>
    );
  }

  if (lifecycle === 'INNINGS_BREAK') {
    const inn1 = match.innings.find((i) => i.innings === 1);
    const battingTeam = inn1 ? inn1.battingTeam : match.teams[0];
    const target = match.target ?? (inn1 ? inn1.runs + 1 : 0);

    return (
      <section
        aria-live="polite"
        className="kb-card border-l-4 border-l-amber-500 text-center"
      >
        <div className="text-[12px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">
          Innings Break
        </div>
        <h2 className="mt-2 text-[28px] font-extrabold text-ink dark:text-white">
          {battingTeam} {inn1 ? `${inn1.runs}/${inn1.wickets}` : '0/0'}
        </h2>
        <p className="mt-1 text-[16px] font-semibold text-ink dark:text-slate-200">
          Target <span className="tabular-nums text-amber-700 dark:text-amber-400">{target}</span>
        </p>
        <p className="mt-3 text-[14px] text-muted">
          {secondsLeft > 0
            ? `Second innings begins automatically in ${secondsLeft}s...`
            : 'Starting second innings...'}
        </p>
      </section>
    );
  }

  if (lifecycle === 'FINISHED') {
    const inn1 = match.innings.find((i) => i.innings === 1);
    const inn2 = match.innings.find((i) => i.innings === 2);
    const winnerLabel =
      match.winner && match.winner !== 'Tie'
        ? `${match.winner.toUpperCase()} WON`
        : 'MATCH TIED';
    const marginText =
      match.result && match.winner && match.winner !== 'Tie'
        ? match.result.replace(new RegExp(`^${match.winner}\\s+won\\s+`, 'i'), '')
        : '';

    return (
      <motion.section
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        aria-live="polite"
        className="kb-card relative overflow-hidden border-l-4 border-l-emerald-600 text-center"
      >
        {/* Lightweight one-shot confetti celebration */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {CONFETTI_PIECES.map((piece) => (
            <motion.span
              key={piece.id}
              initial={{ y: -20, opacity: 1, rotate: 0 }}
              animate={{ y: 240, opacity: 0, rotate: 360 }}
              transition={{ duration: 1.8, delay: piece.delay, ease: 'easeOut' }}
              className="absolute top-0 h-2.5 w-2 rounded-sm"
              style={{ left: `${piece.leftPct}%`, backgroundColor: piece.color }}
            />
          ))}
        </div>

        <div className="relative space-y-3">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <Trophy className="h-6 w-6" aria-hidden="true" />
          </div>

          <h2 className="text-[28px] font-extrabold tracking-tight text-ink dark:text-white">
            {winnerLabel}
          </h2>
          {marginText && (
            <p className="text-[16px] font-semibold text-brand">{marginText}</p>
          )}

          <div className="flex items-center justify-center gap-1 text-amber-500" aria-label="Victory">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star key={i} className="h-4 w-4 fill-amber-400" aria-hidden="true" />
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 pt-2 text-[14px] tabular-nums">
            {inn1 && (
              <div>
                <span className="font-semibold text-muted">{inn1.battingTeam} </span>
                <strong className="text-ink dark:text-white">
                  {inn1.runs}/{inn1.wickets}
                </strong>{' '}
                <span className="text-muted">({inn1.overs}.{inn1.ballsInCurrentOver})</span>
              </div>
            )}
            {inn2 && (
              <div>
                <span className="font-semibold text-muted">{inn2.battingTeam} </span>
                <strong className="text-ink dark:text-white">
                  {inn2.runs}/{inn2.wickets}
                </strong>{' '}
                <span className="text-muted">({inn2.overs}.{inn2.ballsInCurrentOver})</span>
              </div>
            )}
          </div>

          {match.playerOfTheMatch && (
            <div className="mx-auto mt-2 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-[13px] dark:border-slate-700 dark:bg-slate-800/60">
              <Award className="h-4 w-4 text-amber-500" aria-hidden="true" />
              <span className="text-muted">Player of the Match:</span>
              <strong className="text-ink dark:text-white">{match.playerOfTheMatch.name}</strong>
              <span className="text-muted">({match.playerOfTheMatch.reason})</span>
            </div>
          )}

          <div className="pt-2">
            <button
              type="button"
              onClick={onOpenScorecard}
              className="rounded-xl bg-brand px-5 py-2 text-[14px] font-bold text-white hover:opacity-90"
            >
              View Full Scorecard
            </button>
          </div>
        </div>
      </motion.section>
    );
  }

  return null;
});
