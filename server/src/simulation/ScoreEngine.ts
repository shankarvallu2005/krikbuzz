import type { ExtraType } from '../models/Ball';
import type { BallPayload, ScoreAfter } from '../types';

export const DEFAULT_MAX_OVERS = 20;
export const MAX_WICKETS = 10;

export interface ReconstructedInnings {
  innings: number;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: number;
  ballsInCurrentOver: number;
  isComplete: boolean;
  dismissed: Set<string>;
  lastBall: BallPayload | null;
}

export function isLegalDelivery(extraType: ExtraType | string): boolean {
  return extraType !== 'wide' && extraType !== 'noball';
}

export function computeScoreAfter(runs: number, wickets: number, legalBalls: number): ScoreAfter {
  const completedOvers = Math.floor(legalBalls / 6);
  const ballsInOver = legalBalls % 6;
  const runRate = legalBalls === 0 ? 0 : Number(((runs / legalBalls) * 6).toFixed(2));
  return {
    runs,
    wickets,
    overs: `${completedOvers}.${ballsInOver}`,
    runRate,
  };
}

export function computeRequiredMetrics(params: {
  target: number | null;
  runs: number;
  legalBalls: number;
  maxOvers: number;
}): { runsLeft: number | null; ballsLeft: number; requiredRunRate: number | null } {
  const maxLegalBalls = params.maxOvers * 6;
  const ballsLeft = Math.max(0, maxLegalBalls - params.legalBalls);
  if (params.target === null) {
    return { runsLeft: null, ballsLeft, requiredRunRate: null };
  }
  const runsLeft = Math.max(0, params.target - params.runs);
  const requiredRunRate =
    ballsLeft === 0 ? (runsLeft > 0 ? 99.9 : 0) : Number(((runsLeft / ballsLeft) * 6).toFixed(2));
  return { runsLeft, ballsLeft, requiredRunRate };
}

/**
 * Reconstructs an innings strictly from persisted BallPayload events.
 * Guarantees refreshing or restarting the server NEVER drifts from stored balls.
 */
export function reconstructInningsFromBalls(
  balls: BallPayload[],
  inningsNumber: number,
  maxOvers: number,
  target: number | null,
): ReconstructedInnings {
  const inningsBalls = balls
    .filter((b) => b.innings === inningsNumber)
    .sort((a, b) => a.seq - b.seq);

  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  const dismissed = new Set<string>();

  for (const ball of inningsBalls) {
    runs += ball.totalRuns;
    if (ball.wicket) {
      wickets += 1;
      dismissed.add(ball.batsman);
    }
    if (ball.legalBall) {
      legalBalls += 1;
    }
  }

  const maxLegalBalls = maxOvers * 6;
  const targetReached = inningsNumber === 2 && target !== null && runs >= target;
  const isComplete = wickets >= MAX_WICKETS || legalBalls >= maxLegalBalls || targetReached;

  return {
    innings: inningsNumber,
    runs,
    wickets,
    legalBalls,
    overs: Math.floor(legalBalls / 6),
    ballsInCurrentOver: legalBalls % 6,
    isComplete,
    dismissed,
    lastBall: inningsBalls.length > 0 ? inningsBalls[inningsBalls.length - 1] : null,
  };
}
