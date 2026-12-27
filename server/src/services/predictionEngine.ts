import { calculateMomentum, type MomentumOutput } from './momentumEngine';
import { calculatePressure, type PressureOutput } from './pressureEngine';

export type WinProbabilityConfidence = 'Low' | 'Medium' | 'High';
export type PredictionStability = 'Volatile' | 'Shifting' | 'Stable' | 'Locked';

export interface WinProbabilityTeam {
  name: string;
  probability: number;
}

export interface PredictionInputs {
  currentInnings: number;
  currentScore: number;
  target: number | null;
  oversCompleted: number;
  legalBalls: number;
  ballsRemaining: number;
  wicketsLost: number;
  wicketsRemaining: number;
  currentRunRate: number;
  requiredRunRate: number | null;
  last5OversRunRate: number;
  last12BallsRuns: number;
  last12BallsWickets: number;
  last12BallsMomentum: number;
  boundariesInLastOver: number;
  wicketsInLastTwoOvers: number;
  maxOvers: number;
  battingTeam: string;
  bowlingTeam: string;
  momentum: MomentumOutput;
  pressure: PressureOutput;
}

export interface PredictionCalculation {
  teamA: WinProbabilityTeam;
  teamB: WinProbabilityTeam;
  confidence: WinProbabilityConfidence;
  confidenceScore: number;
  stability: PredictionStability;
  stabilityScore: number;
}

const HISTORY_WINDOW = 6;
const probabilityHistory = new Map<string, number[]>();

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function getFormatParRunRate(maxOvers: number): number {
  if (maxOvers <= 10) return 9.0;
  if (maxOvers <= 20) return 8.25;
  if (maxOvers <= 50) return 5.6;
  return 3.4;
}

/** Smooth DLS-style resource fraction remaining given balls left and wickets left. */
function remainingResourceFactor(ballsRemaining: number, totalBalls: number, wicketsRemaining: number): number {
  const ballFrac = totalBalls > 0 ? clamp(ballsRemaining / totalBalls, 0, 1) : 0;
  const wicketCurve = Math.pow(clamp(wicketsRemaining / 10, 0, 1), 0.72);
  return ballFrac * wicketCurve;
}

/** Records a probability point to quantify prediction stability over recent balls. */
export function computeStability(
  matchId: string | undefined,
  teamAProbability: number,
  decided: boolean,
): { stability: PredictionStability; stabilityScore: number } {
  if (decided) {
    return { stability: 'Locked', stabilityScore: 100 };
  }
  if (!matchId) {
    return { stability: 'Stable', stabilityScore: 80 };
  }

  const history = probabilityHistory.get(matchId) ?? [];
  const next = [...history, teamAProbability].slice(-HISTORY_WINDOW);
  probabilityHistory.set(matchId, next);

  if (next.length < 2) {
    return { stability: 'Stable', stabilityScore: 75 };
  }

  let totalSwing = 0;
  for (let i = 1; i < next.length; i += 1) {
    totalSwing += Math.abs(next[i] - next[i - 1]);
  }
  const avgSwing = totalSwing / (next.length - 1);
  const stabilityScore = Math.round(clamp(100 - avgSwing * 5.5, 10, 100));

  let stability: PredictionStability;
  if (stabilityScore >= 85) stability = 'Stable';
  else if (stabilityScore >= 60) stability = 'Shifting';
  else stability = 'Volatile';

  return { stability, stabilityScore };
}

export function clearPredictionHistory(): void {
  probabilityHistory.clear();
}

/**
 * PredictionEngine — calibrated DLS-resource-inspired win probability model.
 * - Early overs are dampened so a single dot/boundary nudges ~1–3%, not 35%.
 * - Avoids quadruple-counting run-rate and wickets across momentum/pressure engines.
 * - Team A + Team B probabilities always total exactly 100%.
 */
export function runPredictionEngine(
  inputs: PredictionInputs,
  teamAName: string,
  teamBName: string,
  battingIsTeamA: boolean,
  matchId?: string,
): PredictionCalculation {
  const buildOutput = (
    battingProb: number,
    confidence: WinProbabilityConfidence,
    confidenceScore: number,
    decided: boolean,
  ): PredictionCalculation => {
    const clampedBatting = clamp(Math.round(battingProb), 0, 100);
    const bowling = 100 - clampedBatting;
    const teamA: WinProbabilityTeam = {
      name: teamAName,
      probability: battingIsTeamA ? clampedBatting : bowling,
    };
    const teamB: WinProbabilityTeam = {
      name: teamBName,
      probability: battingIsTeamA ? bowling : clampedBatting,
    };
    const { stability, stabilityScore } = computeStability(matchId, teamA.probability, decided);
    return { teamA, teamB, confidence, confidenceScore, stability, stabilityScore };
  };

  const totalBalls = Math.max(6, inputs.maxOvers * 6);
  const parRR = getFormatParRunRate(inputs.maxOvers);
  const isChasing = inputs.target !== null;

  if (isChasing) {
    if (inputs.currentScore >= (inputs.target as number)) {
      return buildOutput(100, 'High', 100, true);
    }
    if (inputs.wicketsRemaining === 0 || inputs.ballsRemaining === 0) {
      return buildOutput(0, 'High', 100, true);
    }
  } else if (inputs.legalBalls === 0 && inputs.currentScore === 0 && inputs.wicketsLost === 0) {
    return buildOutput(50, 'Low', 25, false);
  }

  // Mild, clamped momentum adjustment (prevents double-counting CRR/wickets).
  const momentumNudge = clamp(((inputs.momentum.score - 50) / 50) * 0.22, -0.22, 0.22);

  let logit: number;
  if (isChasing && inputs.requiredRunRate !== null) {
    const target = inputs.target as number;
    const runsNeeded = Math.max(0, target - inputs.currentScore);
    const rrr = inputs.requiredRunRate;

    // Achievable par run rate drops sharply once fewer than 5 wickets remain.
    const wicketMultiplier =
      inputs.wicketsRemaining >= 7
        ? 1.06
        : inputs.wicketsRemaining >= 5
          ? 0.98
          : inputs.wicketsRemaining >= 3
            ? 0.84
            : inputs.wicketsRemaining === 2
              ? 0.68
              : 0.5;
    const achievableRR = parRR * wicketMultiplier;

    // Smooth logistic edge: chasing team is 50/50 when RRR matches achievableRR
    // and resources align with required runs.
    const rateEdge = (achievableRR - rrr) * 0.42;
    const wicketBalance = (inputs.wicketsRemaining - 5) * 0.16;

    // Late-innings tightening: when very few balls remain, rate gap matters far more.
    const urgency = 1 + clamp((1 - inputs.ballsRemaining / totalBalls) * 0.7, 0, 0.7);
    const recentWicketShock = Math.min(0.45, inputs.wicketsInLastTwoOvers * 0.16);

    // Light dampening at the very start of the chase so ball 1 doesn't whipsaw.
    const earlyChaseDamp = clamp((inputs.legalBalls + 12) / 24, 0.6, 1);

    // Exact dominance safeguard when runs needed is tiny relative to balls & wickets left
    const resourceRatio =
      (remainingResourceFactor(inputs.ballsRemaining, totalBalls, inputs.wicketsRemaining) *
        target) /
      Math.max(1, runsNeeded);
    const resourceTerm = clamp(Math.log(Math.max(0.15, Math.min(6.5, resourceRatio))) * 0.55, -1.0, 1.0);

    logit =
      (rateEdge * urgency + resourceTerm + wicketBalance - recentWicketShock + momentumNudge) *
      earlyChaseDamp;
  } else {
    // 1st innings: Bayesian-smoothed run rate toward format par so ball 1 stays ~48–54%
    // while sustained high scoring or collapses move probability decisively.
    const progress = clamp(inputs.legalBalls / totalBalls, 0, 1);
    const priorBalls = Math.min(24, Math.max(12, totalBalls * 0.2));
    const smoothedRR =
      (inputs.currentScore + (parRR * priorBalls) / 6) / ((inputs.legalBalls + priorBalls) / 6);
    const expectedWicketsRemaining = 10 - progress * 5.8;
    const sampleWeight = inputs.legalBalls / (inputs.legalBalls + 12);

    const crrEdge = (smoothedRR - parRR) * 0.34;
    const wicketEdge = (inputs.wicketsRemaining - expectedWicketsRemaining) * 0.22;
    const recentWicketShock = Math.min(0.35, inputs.wicketsInLastTwoOvers * 0.1) * sampleWeight;

    logit = crrEdge + wicketEdge - recentWicketShock + momentumNudge * 0.5 * sampleWeight;
    const maxLogit = progress < 0.35 ? 1.2 : 2.4;
    logit = clamp(logit, -maxLogit, maxLogit);
  }

  const rawPercent = (1 / (1 + Math.exp(-logit))) * 100;
  const battingProb = clamp(Math.round(rawPercent), 1, 99);
  const spread = Math.abs(battingProb - 50);

  const progressFactor = clamp(inputs.legalBalls / totalBalls, 0, 1);
  const confidenceScore = Math.round(
    clamp(25 + spread * 1.1 + progressFactor * 28 + (isChasing ? 10 : 0), 20, 99),
  );

  let confidence: WinProbabilityConfidence;
  if (spread >= 20 && (inputs.legalBalls >= 12 || isChasing)) {
    confidence = 'High';
  } else if (spread >= 10 || inputs.legalBalls >= 6) {
    confidence = 'Medium';
  } else {
    confidence = 'Low';
  }

  return buildOutput(battingProb, confidence, confidenceScore, false);
}

export { calculateMomentum, calculatePressure };
