import type { MatchDocument } from '../models/Match';
import { calculateMomentum, takeRecentOverBalls, type AnalyticsBallLike, type MomentumOutput } from './momentumEngine';
import { calculatePressure, type PressureOutput } from './pressureEngine';

export interface LiveMatchMetrics {
  expectedScore: number;
  boundaryPct: number;
  dotBallPct: number;
  singlesPct: number;
  strikeRotationPct: number;
  averageOver: number;
  powerplayRR: number;
  deathOversRR: number;
  currentRR: number;
  requiredRR: number | null;
}

export interface PartnershipStats {
  runs: number;
  balls: number;
  boundaries: number;
  runRate: number;
  impactScore: number;
  batters: string[];
}

export interface WormPoint {
  seq: number;
  innings: number;
  overLabel: string;
  legalBalls: number;
  runs: number;
  wickets: number;
  runRate: number;
  isWicket: boolean;
}

export interface BatterAnalytics {
  name: string;
  runs: number;
  balls: number;
  strikeRate: number;
  boundaryPct: number;
  dotPct: number;
  fours: number;
  sixes: number;
  contribution: number;
  liveRating: number;
}

export interface BowlerAnalytics {
  name: string;
  overs: string;
  runsConceded: number;
  wickets: number;
  economy: number;
  dotPct: number;
  liveRating: number;
}

export interface MatchAnalyticsSnapshot {
  matchId: string;
  seq: number;
  innings: number;
  metrics: LiveMatchMetrics;
  partnership: PartnershipStats;
  momentum: MomentumOutput;
  pressure: PressureOutput;
  worm: WormPoint[];
  players: {
    batters: BatterAnalytics[];
    bowlers: BowlerAnalytics[];
  };
  updatedAt: string;
}

type MatchLike = Pick<MatchDocument, 'matchId' | 'currentInnings' | 'maxOvers' | 'innings' | 'target'>;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundTwo(value: number): number {
  return Number(value.toFixed(2));
}

function phaseRunRate(
  balls: AnalyticsBallLike[],
  startOverInclusive: number,
  endOverExclusive: number,
): number {
  const phaseBalls = balls.filter(
    (ball) => ball.over >= startOverInclusive && ball.over < endOverExclusive,
  );
  const legal = phaseBalls.filter((b) => b.legalBall).length;
  if (legal === 0) return 0;
  const runs = phaseBalls.reduce((sum, b) => sum + b.totalRuns, 0);
  return roundTwo((runs / legal) * 6);
}

/** Computes live partnership stats since the last wicket in the current innings. */
export function computePartnership(inningsBalls: AnalyticsBallLike[]): PartnershipStats {
  let lastWicketIdx = -1;
  for (let i = inningsBalls.length - 1; i >= 0; i -= 1) {
    if (inningsBalls[i].wicket) {
      lastWicketIdx = i;
      break;
    }
  }
  const standBalls = inningsBalls.slice(lastWicketIdx + 1);
  const runs = standBalls.reduce((sum, b) => sum + b.totalRuns, 0);
  const legalBalls = standBalls.filter((b) => b.legalBall).length;
  const boundaries = standBalls.filter((b) => b.runsOffBat === 4 || b.runsOffBat === 6).length;
  const runRate = legalBalls === 0 ? 0 : roundTwo((runs / legalBalls) * 6);
  const batters = [...new Set(standBalls.map((b) => b.batsman))];

  // Impact score (0–100) rewards runs, scoring speed, and boundary hitting.
  const impactRaw = runs * 1.4 + runRate * 2.2 + boundaries * 5;
  const impactScore = standBalls.length === 0 ? 0 : Math.round(clamp(impactRaw, 5, 100));

  return { runs, balls: legalBalls, boundaries, runRate, impactScore, batters };
}

/** Builds batter and bowler analytics with contribution % and 0–10 live rating. */
export function computePlayerAnalytics(
  inningsBalls: AnalyticsBallLike[],
  teamRuns: number,
): { batters: BatterAnalytics[]; bowlers: BowlerAnalytics[] } {
  const batterMap = new Map<
    string,
    { runs: number; balls: number; fours: number; sixes: number; dots: number }
  >();
  const bowlerMap = new Map<
    string,
    { runsConceded: number; legalBalls: number; wickets: number; dots: number }
  >();

  for (const ball of inningsBalls) {
    const batter = batterMap.get(ball.batsman) ?? {
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      dots: 0,
    };
    batter.runs += ball.runsOffBat;
    if (ball.legalBall) {
      batter.balls += 1;
      if (ball.runsOffBat === 0 && !ball.wicket) batter.dots += 1;
    }
    if (ball.runsOffBat === 4) batter.fours += 1;
    if (ball.runsOffBat === 6) batter.sixes += 1;
    batterMap.set(ball.batsman, batter);

    const bowler = bowlerMap.get(ball.bowler) ?? {
      runsConceded: 0,
      legalBalls: 0,
      wickets: 0,
      dots: 0,
    };
    bowler.runsConceded += ball.totalRuns;
    if (ball.legalBall) {
      bowler.legalBalls += 1;
      if (ball.totalRuns === 0 && !ball.wicket) bowler.dots += 1;
    }
    if (ball.wicket) bowler.wickets += 1;
    bowlerMap.set(ball.bowler, bowler);
  }

  const batters: BatterAnalytics[] = [...batterMap.entries()]
    .map(([name, stats]) => {
      const strikeRate = stats.balls === 0 ? 0 : roundTwo((stats.runs / stats.balls) * 100);
      const boundaryBalls = stats.fours + stats.sixes;
      const boundaryPct = stats.balls === 0 ? 0 : roundTwo((boundaryBalls / stats.balls) * 100);
      const dotPct = stats.balls === 0 ? 0 : roundTwo((stats.dots / stats.balls) * 100);
      const contribution = teamRuns === 0 ? 0 : roundTwo((stats.runs / teamRuns) * 100);
      const ratingRaw =
        4.5 +
        Math.min(2.5, stats.runs / 18) +
        clamp((strikeRate - 110) / 55, -1.5, 2.2) +
        Math.min(0.8, boundaryBalls * 0.15);
      return {
        name,
        runs: stats.runs,
        balls: stats.balls,
        strikeRate,
        boundaryPct,
        dotPct,
        fours: stats.fours,
        sixes: stats.sixes,
        contribution,
        liveRating: roundTwo(clamp(ratingRaw, 1, 10)),
      };
    })
    .sort((a, b) => b.runs - a.runs || b.strikeRate - a.strikeRate);

  const bowlers: BowlerAnalytics[] = [...bowlerMap.entries()]
    .map(([name, stats]) => {
      const economy =
        stats.legalBalls === 0 ? 0 : roundTwo((stats.runsConceded / stats.legalBalls) * 6);
      const dotPct = stats.legalBalls === 0 ? 0 : roundTwo((stats.dots / stats.legalBalls) * 100);
      const overs = `${Math.floor(stats.legalBalls / 6)}.${stats.legalBalls % 6}`;
      const ratingRaw =
        5.0 +
        Math.min(3.0, stats.wickets * 1.4) +
        clamp((8.5 - economy) * 0.4, -2.5, 2.0) +
        clamp((dotPct - 30) / 30, -0.5, 1.0);
      return {
        name,
        overs,
        runsConceded: stats.runsConceded,
        wickets: stats.wickets,
        economy,
        dotPct,
        liveRating: roundTwo(clamp(ratingRaw, 1, 10)),
      };
    })
    .sort((a, b) => b.wickets - a.wickets || a.economy - b.economy);

  return { batters, bowlers };
}

/** Builds cumulative worm-graph data points from stored deliveries. */
export function buildWormSeries(inningsBalls: AnalyticsBallLike[]): WormPoint[] {
  const points: WormPoint[] = [];
  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;

  for (const ball of inningsBalls) {
    runs += ball.totalRuns;
    if (ball.wicket) wickets += 1;
    if (ball.legalBall) legalBalls += 1;
    points.push({
      seq: ball.seq,
      innings: ball.innings,
      overLabel: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
      legalBalls,
      runs,
      wickets,
      runRate: legalBalls === 0 ? 0 : roundTwo((runs / legalBalls) * 6),
      isWicket: ball.wicket,
    });
  }
  return points;
}

/**
 * AnalyticsEngine — single entry point that derives all live KPIs, partnership stats,
 * worm graph series, player ratings, momentum, and pressure from persisted deliveries.
 */
export function buildMatchAnalytics(
  match: MatchLike,
  balls: AnalyticsBallLike[],
): MatchAnalyticsSnapshot {
  const currentInnings = match.currentInnings;
  const inningsBalls = balls
    .filter((ball) => ball.innings === currentInnings)
    .sort((a, b) => a.seq - b.seq);

  const lastSeq = inningsBalls.length > 0 ? inningsBalls[inningsBalls.length - 1].seq : 0;
  const totalRuns = inningsBalls.reduce((sum, b) => sum + b.totalRuns, 0);
  const wicketsLost = Math.min(10, inningsBalls.filter((b) => b.wicket).length);
  const legalInnings = inningsBalls.filter((b) => b.legalBall);
  const legalBalls = legalInnings.length;
  const totalBalls = match.maxOvers * 6;
  const ballsRemaining = Math.max(0, totalBalls - legalBalls);
  const wicketsRemaining = Math.max(0, 10 - wicketsLost);
  const currentRR = legalBalls === 0 ? 0 : roundTwo((totalRuns / legalBalls) * 6);

  const isChasing = currentInnings > 1 && typeof match.target === 'number' && match.target > 0;
  const target = isChasing ? (match.target as number) : null;
  let requiredRR: number | null = null;
  if (target !== null) {
    const runsNeeded = Math.max(0, target - totalRuns);
    requiredRR =
      runsNeeded === 0
        ? 0
        : ballsRemaining > 0
          ? roundTwo((runsNeeded / ballsRemaining) * 6)
          : roundTwo(runsNeeded * 6);
  }

  // Ball outcome percentages (legal balls denominator for clean cricket stats)
  const boundaryBalls = inningsBalls.filter((b) => b.runsOffBat === 4 || b.runsOffBat === 6).length;
  const dotBalls = legalInnings.filter((b) => b.totalRuns === 0 && !b.wicket).length;
  const singleBalls = legalInnings.filter((b) => b.runsOffBat === 1).length;
  const rotationBalls = legalInnings.filter(
    (b) => b.runsOffBat === 1 || b.runsOffBat === 2 || b.runsOffBat === 3,
  ).length;

  const boundaryPct = legalBalls === 0 ? 0 : roundTwo((boundaryBalls / legalBalls) * 100);
  const dotBallPct = legalBalls === 0 ? 0 : roundTwo((dotBalls / legalBalls) * 100);
  const singlesPct = legalBalls === 0 ? 0 : roundTwo((singleBalls / legalBalls) * 100);
  const strikeRotationPct = legalBalls === 0 ? 0 : roundTwo((rotationBalls / legalBalls) * 100);

  const oversPlayed = legalBalls / 6;
  const averageOver = oversPlayed === 0 ? 0 : roundTwo(totalRuns / oversPlayed);

  // Adaptive phase boundaries for 10-over demo vs 20-over T20 matches
  const powerplayOvers = match.maxOvers <= 10 ? 2 : Math.min(6, Math.round(match.maxOvers * 0.3));
  const deathStartOver = Math.max(powerplayOvers, match.maxOvers - (match.maxOvers <= 10 ? 2 : 4));
  const powerplayRR = phaseRunRate(inningsBalls, 0, powerplayOvers);
  const deathOversRR = phaseRunRate(inningsBalls, deathStartOver, match.maxOvers);

  // Expected score adjusted slightly for wickets in hand and recent tempo
  const recentBalls = takeRecentOverBalls(inningsBalls, 12);
  const recentLegal = recentBalls.filter((b) => b.legalBall).length;
  const recentRR =
    recentLegal === 0 ? currentRR : (recentBalls.reduce((s, b) => s + b.totalRuns, 0) / recentLegal) * 6;
  const blendedRR = legalBalls === 0 ? 8.0 : currentRR * 0.7 + recentRR * 0.3;
  const resourceAdjustment = 0.75 + (wicketsRemaining / 10) * 0.3;
  const expectedScore =
    legalBalls === 0
      ? Math.round(match.maxOvers * 8)
      : Math.max(totalRuns, Math.round(totalRuns + (ballsRemaining / 6) * blendedRR * resourceAdjustment));

  const momentum = calculateMomentum({
    inningsBalls,
    currentRunRate: currentRR,
    requiredRunRate: requiredRR,
    target,
    ballsRemaining,
    wicketsRemaining,
  });

  const pressure = calculatePressure({
    inningsBalls,
    target,
    currentRunRate: currentRR,
    requiredRunRate: requiredRR,
    wicketsRemaining,
    ballsRemaining,
    maxOvers: match.maxOvers,
  });

  return {
    matchId: match.matchId,
    seq: lastSeq,
    innings: currentInnings,
    metrics: {
      expectedScore,
      boundaryPct,
      dotBallPct,
      singlesPct,
      strikeRotationPct,
      averageOver,
      powerplayRR,
      deathOversRR,
      currentRR,
      requiredRR,
    },
    partnership: computePartnership(inningsBalls),
    momentum,
    pressure,
    worm: buildWormSeries(inningsBalls),
    players: computePlayerAnalytics(inningsBalls, totalRuns),
    updatedAt: new Date().toISOString(),
  };
}
