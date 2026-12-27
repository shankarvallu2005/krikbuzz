import type { ExtraType } from '../models/Ball';
import type { BallPayload } from '../types';
import { getPlayerAttributes } from './playerProfiles';
import { isLegalDelivery, MAX_WICKETS } from './ScoreEngine';

export interface InningsContext {
  innings: 1 | 2;
  battingTeamShort: string;
  bowlingTeamShort: string;
  batsman: string;
  bowler: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  maxOvers: number;
  target: number | null;
  freeHit: boolean;
  recentBalls: BallPayload[];
}

export interface SimulatedDelivery {
  runsOffBat: number;
  extraRuns: number;
  extraType: ExtraType;
  totalRuns: number;
  legalBall: boolean;
  wicket: boolean;
  wicketType: string;
  batsman: string;
  bowler: string;
  nextFreeHit: boolean;
  wagonAngle: number;
  wagonDistance: number;
}

type Outcome =
  | 'dot'
  | 'single'
  | 'double'
  | 'triple'
  | 'four'
  | 'six'
  | 'wicket'
  | 'wide'
  | 'noball'
  | 'bye'
  | 'legbye';

const WICKET_TYPES = ['caught', 'bowled', 'lbw', 'caught behind', 'stumped', 'run out'];

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Computes momentum factor (-0.35 to +0.45) from the last 12 balls.
 * A batting side cruising at 80/0 builds positive momentum rather than randomly collapsing.
 */
function computeRecentMomentum(recentBalls: BallPayload[]): number {
  const window = recentBalls.slice(-12);
  if (window.length === 0) return 0;

  let runs = 0;
  let boundaries = 0;
  let wickets = 0;
  for (const ball of window) {
    runs += ball.totalRuns;
    if (ball.runsOffBat === 4 || ball.runsOffBat === 6) boundaries += 1;
    if (ball.wicket) wickets += 1;
  }

  const runMomentum = (runs / window.length - 1.25) * 0.25;
  const boundaryBoost = boundaries * 0.05;
  const wicketDrag = wickets * 0.18;
  return clamp(runMomentum + boundaryBoost - wicketDrag, -0.35, 0.45);
}

export function shouldEndInnings(params: {
  innings: number;
  runs: number;
  wickets: number;
  legalBalls: number;
  maxOvers: number;
  target: number | null;
}): boolean {
  if (params.wickets >= MAX_WICKETS) return true;
  if (params.legalBalls >= params.maxOvers * 6) return true;
  if (params.innings === 2 && params.target !== null && params.runs >= params.target) return true;
  return false;
}

/**
 * Generates an authentic T20 delivery weighted by:
 * - Batter attributes (batting, aggression, wicketChance)
 * - Bowler attributes (bowling)
 * - Match phase (Powerplay 0-5, Middle 6-15, Death 16-19)
 * - Recent batting momentum (last 12 balls)
 * - Chase pressure (RRR vs CRR)
 * - Free Hit protection (no bowled/caught/lbw/stumped)
 */
export function simulateDelivery(
  ctx: InningsContext,
  random: () => number = Math.random,
): SimulatedDelivery {
  const batter = getPlayerAttributes(ctx.battingTeamShort, ctx.batsman);
  const bowler = getPlayerAttributes(ctx.bowlingTeamShort, ctx.bowler);

  const over = Math.floor(ctx.legalBalls / 6);
  const isPowerplay = over < 6;
  const isDeath = over >= Math.max(1, ctx.maxOvers - 4);
  const momentum = computeRecentMomentum(ctx.recentBalls);

  const skillEdge = (batter.batting - bowler.bowling) / 100; // roughly -0.6 to +0.6
  const aggressionFactor = batter.aggression / 80; // ~0.4 to 1.2

  let chaseBoost = 0;
  let chaseRisk = 0;
  if (ctx.innings === 2 && ctx.target !== null) {
    const ballsLeft = Math.max(1, ctx.maxOvers * 6 - ctx.legalBalls);
    const runsLeft = Math.max(0, ctx.target - ctx.runs);
    const rrr = (runsLeft / ballsLeft) * 6;
    if (rrr > 10.5) {
      chaseBoost = 0.25;
      chaseRisk = 0.25;
    } else if (rrr > 8.5) {
      chaseBoost = 0.12;
      chaseRisk = 0.1;
    } else if (rrr < 6.0) {
      chaseBoost = -0.15;
      chaseRisk = -0.2;
    }
  }

  const phaseBoundaryMult = isDeath ? 1.4 : isPowerplay ? 1.2 : 0.95;
  const phaseWicketMult = isDeath ? 1.3 : isPowerplay ? 0.92 : 0.85;

  const weights: Array<{ type: Outcome; weight: number }> = [
    { type: 'dot', weight: clamp(29 - skillEdge * 14 - momentum * 10 - (isDeath ? 7 : 0), 10, 48) },
    { type: 'single', weight: clamp(30 + skillEdge * 5 - (isDeath ? 4 : 0), 18, 42) },
    { type: 'double', weight: clamp(9 + skillEdge * 3, 4, 15) },
    { type: 'triple', weight: 1.5 },
    {
      type: 'four',
      weight: clamp(
        11 * aggressionFactor * phaseBoundaryMult * (1 + skillEdge * 0.6 + momentum * 0.5 + chaseBoost),
        3,
        24,
      ),
    },
    {
      type: 'six',
      weight: clamp(
        5.5 * aggressionFactor * phaseBoundaryMult * (1 + skillEdge * 0.7 + momentum * 0.6 + chaseBoost),
        1,
        18,
      ),
    },
    {
      type: 'wicket',
      weight: ctx.freeHit
        ? 0.6 // Only run-out allowed on a free hit
        : clamp(
            4.2 * batter.wicketChance * phaseWicketMult * (1 - skillEdge * 0.55 - momentum * 0.45 + chaseRisk),
            1.4,
            13,
          ),
    },
    { type: 'wide', weight: clamp(3.5 - (bowler.bowling - 75) * 0.04, 1.5, 5.5) },
    { type: 'noball', weight: clamp(1.4 - (bowler.bowling - 75) * 0.02, 0.5, 2.5) },
    { type: 'bye', weight: 0.8 },
    { type: 'legbye', weight: 1.6 },
  ];

  const totalWeight = weights.reduce((sum, w) => sum + w.weight, 0);
  let pick = random() * totalWeight;
  let outcome: Outcome = 'dot';
  for (const w of weights) {
    pick -= w.weight;
    if (pick < 0) {
      outcome = w.type;
      break;
    }
  }

  const baseAngle = Math.floor(random() * 360);
  const baseDistance =
    outcome === 'six'
      ? 0.92 + random() * 0.08
      : outcome === 'four'
        ? 0.82 + random() * 0.1
        : outcome === 'dot' || outcome === 'wicket'
          ? 0.15 + random() * 0.25
          : 0.35 + random() * 0.35;

  const base = {
    batsman: ctx.batsman,
    bowler: ctx.bowler,
    wagonAngle: baseAngle,
    wagonDistance: Number(baseDistance.toFixed(2)),
  };

  if (outcome === 'wide') {
    return {
      ...base,
      runsOffBat: 0,
      extraRuns: 1,
      extraType: 'wide',
      totalRuns: 1,
      legalBall: false,
      wicket: false,
      wicketType: '',
      nextFreeHit: ctx.freeHit, // free hit carries over on a wide
    };
  }

  if (outcome === 'noball') {
    const batHit = random() > 0.72 ? 4 : random() > 0.45 ? 1 : 0;
    return {
      ...base,
      runsOffBat: batHit,
      extraRuns: 1,
      extraType: 'noball',
      totalRuns: batHit + 1,
      legalBall: false,
      wicket: false,
      wicketType: '',
      nextFreeHit: true,
    };
  }

  if (outcome === 'bye' || outcome === 'legbye') {
    const runs = random() > 0.75 ? 2 : 1;
    return {
      ...base,
      runsOffBat: 0,
      extraRuns: runs,
      extraType: outcome,
      totalRuns: runs,
      legalBall: true,
      wicket: false,
      wicketType: '',
      nextFreeHit: false,
    };
  }

  if (outcome === 'wicket') {
    const wicketType = ctx.freeHit
      ? 'run out'
      : WICKET_TYPES[Math.floor(random() * WICKET_TYPES.length)];
    return {
      ...base,
      runsOffBat: 0,
      extraRuns: 0,
      extraType: 'none',
      totalRuns: 0,
      legalBall: isLegalDelivery('none'),
      wicket: true,
      wicketType,
      nextFreeHit: false,
    };
  }

  const runsMap: Record<'dot' | 'single' | 'double' | 'triple' | 'four' | 'six', number> = {
    dot: 0,
    single: 1,
    double: 2,
    triple: 3,
    four: 4,
    six: 6,
  };
  const runsOffBat = runsMap[outcome];
  return {
    ...base,
    runsOffBat,
    extraRuns: 0,
    extraType: 'none',
    totalRuns: runsOffBat,
    legalBall: true,
    wicket: false,
    wicketType: '',
    nextFreeHit: false,
  };
}
