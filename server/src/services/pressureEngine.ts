import { classifyIntensity, takeRecentOverBalls, type AnalyticsBallLike, type IntensityLevel } from './momentumEngine';

export interface PressureFactors {
  requiredRunRate: number | null;
  currentRunRate: number;
  wicketsRemaining: number;
  ballsRemaining: number;
  dotBallPct: number;
  recentWickets: number;
}

export interface PressureOutput {
  score: number;
  level: IntensityLevel;
  reason: string;
  factors: PressureFactors;
}

export interface PressureInput {
  inningsBalls: AnalyticsBallLike[];
  target: number | null;
  currentRunRate: number;
  requiredRunRate: number | null;
  wicketsRemaining: number;
  ballsRemaining: number;
  maxOvers: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundTwo(value: number): number {
  return Number(value.toFixed(2));
}

/**
 * PressureEngine — quantifies batting pressure (0–100) using run-rate gap,
 * wickets and balls remaining, dot-ball percentage, and recent wickets.
 */
export function calculatePressure(input: PressureInput): PressureOutput {
  const {
    inningsBalls,
    target,
    currentRunRate,
    requiredRunRate,
    wicketsRemaining,
    ballsRemaining,
    maxOvers,
  } = input;

  const legalInnings = inningsBalls.filter((b) => b.legalBall);
  const dotBalls = legalInnings.filter((b) => b.totalRuns === 0 && !b.wicket).length;
  const dotBallPct =
    legalInnings.length === 0 ? 0 : roundTwo((dotBalls / legalInnings.length) * 100);

  const recent2Overs = takeRecentOverBalls(inningsBalls, 12);
  const recentWickets = recent2Overs.filter((b) => b.wicket).length;

  if (inningsBalls.length === 0 && target === null) {
    return {
      score: 20,
      level: 'Low',
      reason: 'Early stage before the first delivery; minimal batting pressure.',
      factors: {
        requiredRunRate: null,
        currentRunRate: 0,
        wicketsRemaining,
        ballsRemaining,
        dotBallPct: 0,
        recentWickets: 0,
      },
    };
  }

  let score = 25;
  const totalBalls = Math.max(1, maxOvers * 6);
  const progress = 1 - ballsRemaining / totalBalls;

  // Wickets lost increase pressure non-linearly
  score += Math.pow(10 - wicketsRemaining, 1.35) * 2.1;
  // Dot ball pressure
  score += clamp((dotBallPct - 25) * 0.45, -5, 18);
  // Recent wickets spike pressure immediately
  score += Math.min(26, recentWickets * 11);

  if (target !== null && requiredRunRate !== null) {
    // Run-rate squeeze in a chase
    const gap = requiredRunRate - currentRunRate;
    score += clamp(gap * 4.5, -18, 28);
    if (requiredRunRate >= 12) score += 12;
    else if (requiredRunRate >= 10) score += 6;
    if (ballsRemaining <= 12 && requiredRunRate > 8) score += 10;
  } else {
    // First-innings pressure rises late if scoring below par (8 RPO)
    score += progress * 10;
    if (legalInnings.length >= 6 && currentRunRate < 8) {
      score += clamp((8 - currentRunRate) * 4, 0, 18);
    }
  }

  const finalScore = Math.round(clamp(score, 0, 100));
  const level = classifyIntensity(finalScore);

  let reason: string;
  if (recentWickets >= 2) {
    reason = `${recentWickets} wickets in the last 2 overs have pushed pressure to ${level.toLowerCase()}.`;
  } else if (target !== null && requiredRunRate !== null && requiredRunRate > currentRunRate + 2) {
    reason = `Required rate (${requiredRunRate}) exceeds current rate (${currentRunRate}) with ${wicketsRemaining} wickets left.`;
  } else if (dotBallPct >= 45) {
    reason = `Dot-ball build-up (${dotBallPct}%) is raising pressure on the batters.`;
  } else if (target !== null && requiredRunRate !== null) {
    reason = `Chase requires ${requiredRunRate} per over off ${ballsRemaining} balls with ${wicketsRemaining} wickets remaining.`;
  } else {
    reason = `Scoring at ${currentRunRate} RPO with ${wicketsRemaining} wickets remaining (${level.toLowerCase()} pressure).`;
  }

  return {
    score: finalScore,
    level,
    reason,
    factors: {
      requiredRunRate,
      currentRunRate,
      wicketsRemaining,
      ballsRemaining,
      dotBallPct,
      recentWickets,
    },
  };
}
