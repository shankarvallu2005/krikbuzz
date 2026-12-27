import type { BallDocument } from '../models/Ball';

export type IntensityLevel = 'Low' | 'Medium' | 'High' | 'Extreme';

export type AnalyticsBallLike = Pick<
  BallDocument,
  | 'seq'
  | 'innings'
  | 'over'
  | 'ballInOver'
  | 'legalBall'
  | 'runsOffBat'
  | 'extraRuns'
  | 'extraType'
  | 'totalRuns'
  | 'wicket'
  | 'wicketType'
  | 'batsman'
  | 'bowler'
>;

export interface MomentumFactors {
  runsLast3Overs: number;
  runsLastOver: number;
  dotBallPct: number;
  boundaryPct: number;
  wicketsLast3Overs: number;
  crrTrend: number;
  rrrTrend: number | null;
  pressureSituations: boolean;
}

export interface MomentumOutput {
  score: number;
  level: IntensityLevel;
  reason: string;
  factors: MomentumFactors;
}

export interface MomentumInput {
  inningsBalls: AnalyticsBallLike[];
  currentRunRate: number;
  requiredRunRate: number | null;
  target: number | null;
  ballsRemaining: number;
  wicketsRemaining: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundTwo(value: number): number {
  return Number(value.toFixed(2));
}

export function classifyIntensity(score: number): IntensityLevel {
  if (score >= 80) return 'Extreme';
  if (score >= 60) return 'High';
  if (score >= 35) return 'Medium';
  return 'Low';
}

/** Collects the most recent N legal deliveries (including any extras bowled between them). */
export function takeRecentOverBalls(balls: AnalyticsBallLike[], legalCount: number): AnalyticsBallLike[] {
  const slice: AnalyticsBallLike[] = [];
  let legalSeen = 0;
  for (let i = balls.length - 1; i >= 0; i -= 1) {
    const ball = balls[i];
    slice.push(ball);
    if (ball.legalBall) {
      legalSeen += 1;
      if (legalSeen >= legalCount) break;
    }
  }
  return slice.reverse();
}

function runRateOf(balls: AnalyticsBallLike[]): number {
  const legal = balls.filter((b) => b.legalBall).length;
  if (legal === 0) return 0;
  const runs = balls.reduce((sum, b) => sum + b.totalRuns, 0);
  return roundTwo((runs / legal) * 6);
}

/**
 * MomentumEngine — computes batting momentum (0–100) from recent scoring velocity,
 * boundary/dot percentages, wickets, run-rate trends, and pressure context.
 */
export function calculateMomentum(input: MomentumInput): MomentumOutput {
  const { inningsBalls, currentRunRate, requiredRunRate, target, ballsRemaining, wicketsRemaining } =
    input;

  if (inningsBalls.length === 0) {
    return {
      score: 50,
      level: 'Medium',
      reason: 'Innings has not started yet; momentum is neutral.',
      factors: {
        runsLast3Overs: 0,
        runsLastOver: 0,
        dotBallPct: 0,
        boundaryPct: 0,
        wicketsLast3Overs: 0,
        crrTrend: 0,
        rrrTrend: null,
        pressureSituations: false,
      },
    };
  }

  const last3OversBalls = takeRecentOverBalls(inningsBalls, 18);
  const lastOverBalls = takeRecentOverBalls(inningsBalls, 6);
  const last2OversBalls = takeRecentOverBalls(inningsBalls, 12);
  const legalInnings = inningsBalls.filter((b) => b.legalBall);
  const totalLegal = legalInnings.length;

  const runsLast3Overs = last3OversBalls.reduce((sum, b) => sum + b.totalRuns, 0);
  const runsLastOver = lastOverBalls.reduce((sum, b) => sum + b.totalRuns, 0);
  const wicketsLast3Overs = last3OversBalls.filter((b) => b.wicket).length;
  const dotBalls = legalInnings.filter((b) => b.totalRuns === 0 && !b.wicket).length;
  const boundaries = inningsBalls.filter((b) => b.runsOffBat === 4 || b.runsOffBat === 6).length;

  const dotBallPct = totalLegal === 0 ? 0 : roundTwo((dotBalls / totalLegal) * 100);
  const boundaryPct = totalLegal === 0 ? 0 : roundTwo((boundaries / totalLegal) * 100);

  const recentRR = runRateOf(last2OversBalls);
  const crrTrend = roundTwo(recentRR - currentRunRate);

  const rrrTrend =
    target !== null && requiredRunRate !== null ? roundTwo(currentRunRate - requiredRunRate) : null;

  const pressureSituations =
    (target !== null && requiredRunRate !== null && requiredRunRate >= 10) ||
    (target !== null && ballsRemaining <= 18 && wicketsRemaining <= 5) ||
    wicketsLast3Overs >= 2;

  let score = 50;
  // Scoring velocity
  score += clamp((runsLast3Overs - 21) * 1.1, -18, 22);
  score += clamp((runsLastOver - 8) * 1.6, -12, 16);
  // Ball-outcome composition
  score += clamp((boundaryPct - 15) * 0.45, -10, 12);
  score -= clamp((dotBallPct - 30) * 0.35, -8, 14);
  // Wickets sharply dampen batting momentum
  score -= Math.min(28, wicketsLast3Overs * 9);
  // Run-rate trend
  score += clamp(crrTrend * 1.8, -8, 8);
  if (rrrTrend !== null) {
    score += clamp(rrrTrend * 1.5, -10, 10);
  }
  // Pressure situations pull momentum slightly down unless scoring freely
  if (pressureSituations && runsLastOver < 10) {
    score -= 6;
  }

  const finalScore = Math.round(clamp(score, 0, 100));
  const level = classifyIntensity(finalScore);

  let reason: string;
  if (wicketsLast3Overs >= 2) {
    reason = `Bowling side surging after ${wicketsLast3Overs} wickets in the last 3 overs.`;
  } else if (runsLastOver >= 14) {
    reason = `Explosive over (${runsLastOver} runs) drives ${level.toLowerCase()} batting momentum.`;
  } else if (boundaryPct >= 25) {
    reason = `Frequent boundaries (${boundaryPct}%) keep batting momentum ${level.toLowerCase()}.`;
  } else if (dotBallPct >= 45) {
    reason = `High dot-ball rate (${dotBallPct}%) is stalling batting momentum.`;
  } else {
    reason = `${runsLast3Overs} runs in the last 3 overs with CRR ${currentRunRate}.`;
  }

  return {
    score: finalScore,
    level,
    reason,
    factors: {
      runsLast3Overs,
      runsLastOver,
      dotBallPct,
      boundaryPct,
      wicketsLast3Overs,
      crrTrend,
      rrrTrend,
      pressureSituations,
    },
  };
}
