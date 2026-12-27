import { askGroq } from '../ai/groqClient';
import { BallModel, type BallDocument } from '../models/Ball';
import { MatchModel, type MatchDocument } from '../models/Match';
import { socketRegistry } from '../socket/registry';
import { emitToMatch } from '../socket/socketIo';
import { HttpError } from '../utils/HttpError';
import {
  calculateMomentum,
  calculatePressure,
  clearPredictionHistory,
  runPredictionEngine,
  type PredictionInputs,
  type PredictionStability,
  type WinProbabilityConfidence,
  type WinProbabilityTeam,
} from './predictionEngine';
import { takeRecentOverBalls, type AnalyticsBallLike } from './momentumEngine';

export type { WinProbabilityConfidence, WinProbabilityTeam, PredictionStability };

export interface WinProbabilityResult {
  teamA: WinProbabilityTeam;
  teamB: WinProbabilityTeam;
  confidence: WinProbabilityConfidence;
  reason: string;
  // Additive enhanced fields (backwards-compatible with original contract)
  seq?: number;
  confidenceScore?: number;
  stability?: PredictionStability;
  stabilityScore?: number;
  momentumScore?: number;
  pressureScore?: number;
  inputs?: {
    currentInnings: number;
    currentScore: number;
    target: number | null;
    oversCompleted: number;
    ballsRemaining: number;
    wicketsLost: number;
    wicketsRemaining: number;
    currentRunRate: number;
    requiredRunRate: number | null;
    last5OversRunRate: number;
    boundariesInLastOver: number;
    wicketsInLastTwoOvers: number;
  };
}

// Re-export inputs type for existing tests & callers
export type WinProbabilityInputs = PredictionInputs;

interface CachedEntry {
  seq: number;
  result: WinProbabilityResult;
}

const cache = new Map<string, CachedEntry>();
const MAX_INSIGHT_WORDS = 30;

function roundTwo(value: number): number {
  return Number(value.toFixed(2));
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** Keeps the insight strictly single-sentence, grounded, and <= 30 words. */
export function isGroundedInsight(text: string, factsText: string): boolean {
  const cleaned = text.trim();
  if (!cleaned) return false;
  if (countWords(cleaned) > MAX_INSIGHT_WORDS) return false;
  const answerNumbers = cleaned.match(/\d+(?:\.\d+)?/g) ?? [];
  const factNumbers = new Set(factsText.match(/\d+(?:\.\d+)?/g) ?? []);
  return answerNumbers.every((number) => factNumbers.has(number));
}

function toSingleSentence(text: string): string {
  const oneLine = text.replace(/\s+/g, ' ').trim();
  const match = oneLine.match(/^[^.!?]+[.!?]?/);
  const sentence = (match ? match[0] : oneLine).trim();
  if (!sentence) return '';
  return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`;
}

/** Checks whether the batting team string matches match.teamA. */
export function isTeamABatting(
  battingTeam: string,
  teamA: { name: string; shortName: string },
): boolean {
  const normalized = battingTeam.trim().toLowerCase();
  return (
    normalized === teamA.shortName.trim().toLowerCase() ||
    normalized === teamA.name.trim().toLowerCase()
  );
}

type MatchLike = Pick<
  MatchDocument,
  'matchId' | 'currentInnings' | 'maxOvers' | 'teamA' | 'teamB' | 'innings' | 'target'
> & { loopStartSeq?: number | null };

type BallLike = Pick<
  BallDocument,
  'seq' | 'innings' | 'over' | 'legalBall' | 'runsOffBat' | 'totalRuns' | 'wicket'
> &
  Partial<Pick<BallDocument, 'ballInOver' | 'extraRuns' | 'extraType' | 'wicketType' | 'batsman' | 'bowler'>>;

function toAnalyticsBall(ball: BallLike): AnalyticsBallLike {
  return {
    seq: ball.seq,
    innings: ball.innings,
    over: ball.over,
    ballInOver: ball.ballInOver ?? 1,
    legalBall: ball.legalBall,
    runsOffBat: ball.runsOffBat,
    extraRuns: ball.extraRuns ?? 0,
    extraType: ball.extraType ?? 'none',
    totalRuns: ball.totalRuns,
    wicket: ball.wicket,
    wicketType: ball.wicketType ?? '',
    batsman: ball.batsman ?? '',
    bowler: ball.bowler ?? '',
  };
}

/** Computes all match-state inputs strictly from persisted deliveries of the current innings. */
export function buildWinProbabilityInputs(
  match: MatchLike,
  balls: BallLike[],
): WinProbabilityInputs {
  const currentInnings = match.currentInnings;
  const inningsBalls = balls
    .filter((ball) => ball.innings === currentInnings)
    .sort((a, b) => a.seq - b.seq)
    .map(toAnalyticsBall);

  const inningsState = match.innings.find((item) => item.innings === currentInnings);
  const battingTeam = inningsState?.battingTeam ?? match.teamA.shortName;
  const bowlingTeam = inningsState?.bowlingTeam ?? match.teamB.shortName;

  const currentScore = inningsBalls.reduce((sum, ball) => sum + ball.totalRuns, 0);
  const wicketsLost = Math.min(10, inningsBalls.filter((ball) => ball.wicket).length);
  const legalBalls = inningsBalls.filter((ball) => ball.legalBall).length;
  const totalBalls = match.maxOvers * 6;
  const ballsRemaining = Math.max(0, totalBalls - legalBalls);
  const wicketsRemaining = Math.max(0, 10 - wicketsLost);
  const oversCompleted = roundTwo(legalBalls / 6);
  const currentRunRate = legalBalls === 0 ? 0 : roundTwo((currentScore / legalBalls) * 6);

  const isChasing = currentInnings > 1 && typeof match.target === 'number' && match.target > 0;
  const target = isChasing ? (match.target as number) : null;
  let requiredRunRate: number | null = null;
  if (target !== null) {
    const runsNeeded = Math.max(0, target - currentScore);
    if (runsNeeded === 0) {
      requiredRunRate = 0;
    } else if (ballsRemaining > 0) {
      requiredRunRate = roundTwo((runsNeeded / ballsRemaining) * 6);
    } else {
      requiredRunRate = roundTwo(runsNeeded * 6);
    }
  }

  // Last 12 deliveries momentum
  const last12 = inningsBalls.slice(-12);
  const last12BallsRuns = last12.reduce((sum, ball) => sum + ball.totalRuns, 0);
  const last12BallsWickets = last12.filter((ball) => ball.wicket).length;
  const last12BallsMomentum = last12BallsRuns - last12BallsWickets * 4;

  // Last 5 overs run rate
  const last5OversBalls = takeRecentOverBalls(inningsBalls, 30);
  const last5Legal = last5OversBalls.filter((b) => b.legalBall).length;
  const last5OversRunRate =
    last5Legal === 0
      ? currentRunRate
      : roundTwo((last5OversBalls.reduce((sum, b) => sum + b.totalRuns, 0) / last5Legal) * 6);

  // Boundaries in the last over (most recent 6 legal deliveries)
  const lastOverBalls = takeRecentOverBalls(inningsBalls, 6);
  const boundariesInLastOver = lastOverBalls.filter(
    (b) => b.runsOffBat === 4 || b.runsOffBat === 6,
  ).length;

  // Wickets in the last two overs (most recent 12 legal deliveries)
  const lastTwoOversBalls = takeRecentOverBalls(inningsBalls, 12);
  const wicketsInLastTwoOvers = lastTwoOversBalls.filter((b) => b.wicket).length;

  const momentum = calculateMomentum({
    inningsBalls,
    currentRunRate,
    requiredRunRate,
    target,
    ballsRemaining,
    wicketsRemaining,
  });

  const pressure = calculatePressure({
    inningsBalls,
    target,
    currentRunRate,
    requiredRunRate,
    wicketsRemaining,
    ballsRemaining,
    maxOvers: match.maxOvers,
  });

  return {
    currentInnings,
    currentScore,
    target,
    oversCompleted,
    legalBalls,
    ballsRemaining,
    wicketsLost,
    wicketsRemaining,
    currentRunRate,
    requiredRunRate,
    last5OversRunRate,
    last12BallsRuns,
    last12BallsWickets,
    last12BallsMomentum,
    boundariesInLastOver,
    wicketsInLastTwoOvers,
    maxOvers: match.maxOvers,
    battingTeam,
    bowlingTeam,
    momentum,
    pressure,
  };
}

/** Deterministic formula delegating to PredictionEngine (probabilities always sum to 100%). */
export function calculateWinProbability(
  inputs: WinProbabilityInputs,
  teamAName: string,
  teamBName: string,
  battingIsTeamA: boolean,
  matchId?: string,
): { teamA: WinProbabilityTeam; teamB: WinProbabilityTeam; confidence: WinProbabilityConfidence } {
  const result = runPredictionEngine(inputs, teamAName, teamBName, battingIsTeamA, matchId);
  return {
    teamA: result.teamA,
    teamB: result.teamB,
    confidence: result.confidence,
  };
}

/** Deterministic, grounded one-sentence insight using supplied match facts only. */
export function buildFallbackReason(
  inputs: WinProbabilityInputs,
  teamA: WinProbabilityTeam,
  teamB: WinProbabilityTeam,
): string {
  const favourite = teamA.probability >= teamB.probability ? teamA : teamB;

  if (
    inputs.legalBalls === 0 &&
    inputs.currentScore === 0 &&
    inputs.wicketsLost === 0 &&
    inputs.target === null
  ) {
    return `${teamA.name} and ${teamB.name} are evenly poised before the first ball is bowled.`;
  }

  if (inputs.target !== null && inputs.currentScore >= inputs.target) {
    return `${favourite.name} reached the target of ${inputs.target} with ${inputs.wicketsRemaining} wickets remaining.`;
  }

  if (inputs.target !== null && (inputs.wicketsRemaining === 0 || inputs.ballsRemaining === 0)) {
    return `${favourite.name} defend the target of ${inputs.target} as the chase finishes at ${inputs.currentScore}.`;
  }

  if (inputs.target !== null && inputs.requiredRunRate !== null) {
    return `${favourite.name} hold ${favourite.probability}% probability with ${inputs.requiredRunRate} required run rate and ${inputs.wicketsRemaining} wickets remaining.`;
  }

  if (inputs.wicketsInLastTwoOvers >= 2) {
    return `${favourite.name} hold ${favourite.probability}% probability after ${inputs.wicketsInLastTwoOvers} wickets in the last two overs.`;
  }

  return `${favourite.name} hold ${favourite.probability}% probability at a run rate of ${inputs.currentRunRate} with ${inputs.wicketsRemaining} wickets remaining.`;
}

/** Generates a single grounded explanation sentence via Groq with deterministic fallback. */
export async function generateWinInsight(
  inputs: WinProbabilityInputs,
  teamA: WinProbabilityTeam,
  teamB: WinProbabilityTeam,
  confidence: WinProbabilityConfidence,
): Promise<string> {
  const fallback = buildFallbackReason(inputs, teamA, teamB);
  const facts = {
    teamA,
    teamB,
    confidence,
    currentInnings: inputs.currentInnings,
    currentScore: inputs.currentScore,
    target: inputs.target,
    oversCompleted: inputs.oversCompleted,
    ballsRemaining: inputs.ballsRemaining,
    wicketsLost: inputs.wicketsLost,
    wicketsRemaining: inputs.wicketsRemaining,
    currentRunRate: inputs.currentRunRate,
    requiredRunRate: inputs.requiredRunRate,
    last5OversRunRate: inputs.last5OversRunRate,
    momentumScore: inputs.momentum.score,
    pressureScore: inputs.pressure.score,
    boundariesInLastOver: inputs.boundariesInLastOver,
    wicketsInLastTwoOvers: inputs.wicketsInLastTwoOvers,
  };
  const factsText = JSON.stringify(facts);

  const response = await askGroq(
    [
      {
        role: 'system',
        content:
          'You are a cricket analyst. Write EXACTLY one sentence (maximum 30 words) explaining why the calculated win probabilities exist using ONLY the JSON facts provided. Never calculate or change probabilities, and never invent any number or statistic. No markdown.',
      },
      { role: 'user', content: `Facts: ${factsText}` },
    ],
    1500,
  );

  if (!response) return fallback;
  const sentence = toSingleSentence(response);
  if (!isGroundedInsight(sentence, factsText)) return fallback;
  return sentence;
}

async function computeFullResult(
  match: MatchLike,
  balls: BallLike[],
  lastSeq?: number,
): Promise<WinProbabilityResult> {
  const inputs = buildWinProbabilityInputs(match, balls);
  const battingIsTeamA = isTeamABatting(inputs.battingTeam, match.teamA);
  const calc = runPredictionEngine(
    inputs,
    match.teamA.name,
    match.teamB.name,
    battingIsTeamA,
    match.matchId,
  );
  const reason = await generateWinInsight(inputs, calc.teamA, calc.teamB, calc.confidence);

  return {
    teamA: calc.teamA,
    teamB: calc.teamB,
    confidence: calc.confidence,
    reason,
    seq: lastSeq,
    confidenceScore: calc.confidenceScore,
    stability: calc.stability,
    stabilityScore: calc.stabilityScore,
    momentumScore: inputs.momentum.score,
    pressureScore: inputs.pressure.score,
    inputs: {
      currentInnings: inputs.currentInnings,
      currentScore: inputs.currentScore,
      target: inputs.target,
      oversCompleted: inputs.oversCompleted,
      ballsRemaining: inputs.ballsRemaining,
      wicketsLost: inputs.wicketsLost,
      wicketsRemaining: inputs.wicketsRemaining,
      currentRunRate: inputs.currentRunRate,
      requiredRunRate: inputs.requiredRunRate,
      last5OversRunRate: inputs.last5OversRunRate,
      boundariesInLastOver: inputs.boundariesInLastOver,
      wicketsInLastTwoOvers: inputs.wicketsInLastTwoOvers,
    },
  };
}

/** Recalculates, caches, and emits the latest win probability for a match. */
export async function recalculateWinProbability(
  matchId: string,
): Promise<WinProbabilityResult | null> {
  const match = await MatchModel.findOne({ matchId }).exec();
  if (!match) return null;

  const loopStartSeq = match.loopStartSeq ?? 0;
  const ballFilter =
    loopStartSeq > 0
      ? { matchId, innings: match.currentInnings, seq: { $gt: loopStartSeq } }
      : { matchId, innings: match.currentInnings };
  const balls = await BallModel.find(ballFilter)
    .sort({ seq: 1 })
    .lean()
    .exec();

  const lastSeq = balls.length > 0 ? balls[balls.length - 1].seq : loopStartSeq;
  const result = await computeFullResult(
    match as unknown as MatchLike,
    balls as unknown as BallLike[],
    lastSeq,
  );

  // Guard against out-of-order async Groq completion overwriting a newer ball's probability.
  const existing = cache.get(matchId);
  if (existing && lastSeq < existing.seq) {
    return existing.result;
  }
  cache.set(matchId, { seq: lastSeq, result });

  if (socketRegistry.io) {
    emitToMatch(socketRegistry.io, matchId, 'winProbability', result);
    socketRegistry.hub?.recordEvent('winProbability', matchId, lastSeq);
  }

  return result;
}

/** Returns the current win probability for a match, computing on demand if uncached or stale. */
export async function getWinProbability(matchId: string): Promise<WinProbabilityResult> {
  const match = await MatchModel.findOne({ matchId }).lean().exec();
  if (!match) throw new HttpError(404, 'Match not found');

  const loopStartSeq = match.loopStartSeq ?? 0;
  const ballFilter =
    loopStartSeq > 0
      ? { matchId, innings: match.currentInnings, seq: { $gt: loopStartSeq } }
      : { matchId, innings: match.currentInnings };

  const latestBall = await BallModel.findOne(ballFilter)
    .sort({ seq: -1 })
    .select('seq')
    .lean()
    .exec();
  const latestSeq = latestBall?.seq ?? loopStartSeq;

  const cached = cache.get(matchId);
  if (cached && cached.seq === latestSeq) {
    return cached.result;
  }

  const balls = await BallModel.find(ballFilter)
    .sort({ seq: 1 })
    .lean()
    .exec();
  const result = await computeFullResult(
    match as unknown as MatchLike,
    balls as unknown as BallLike[],
    latestSeq,
  );

  cache.set(matchId, { seq: latestSeq, result });
  return result;
}

/** Returns the last cached win probability without hitting the DB (for telemetry). */
export function getCachedWinProbability(matchId: string): WinProbabilityResult | null {
  return cache.get(matchId)?.result ?? null;
}

/** Clears cached probabilities and stability history (useful for isolated unit tests). */
export function clearWinProbabilityCache(): void {
  cache.clear();
  clearPredictionHistory();
}
