import type { Ball } from '../types';

export type DeliveryKind =
  | 'dot'
  | 'single'
  | 'double'
  | 'triple'
  | 'four'
  | 'six'
  | 'wide'
  | 'noball'
  | 'wicket';

export type OverMood = 'Calm' | 'Pressure' | 'Attacking' | 'Wicket Over';

export interface BallTimingPlan {
  kind: DeliveryKind;
  overMood: OverMood;
  totalDurationMs: number;
  prepareMs: number;
  travelMs: number;
  impactMs: number;
  resultMs: number;
  replayMs: number;
  scoreboardMs: number;
  playerStatsMs: number;
  overMs: number;
  winProbMs: number;
  commentaryMs: number;
  audiencePauseMs: number;
  overBreakMs: number;
  isBoundary: boolean;
  isWicket: boolean;
  endsOver: boolean;
}

/** Target total experience ranges (ms) for calm, readable broadcast pacing. */
export const DELIVERY_TOTAL_RANGES_MS: Record<DeliveryKind, [number, number]> = {
  dot: [3500, 4500],
  single: [3500, 4500],
  double: [3500, 4500],
  triple: [3500, 4500],
  wide: [3500, 4500],
  noball: [3500, 4500],
  four: [5000, 6000],
  six: [6000, 7000],
  wicket: [8000, 10000],
};

export const OVER_BREAK_RANGE_MS: [number, number] = [6000, 8000];

/** Base short, smooth animation step durations (ms). */
export const BASE_PLAYBACK_TIMELINE_MS = {
  prepare: 250,
  travel: 600,
  impact: 220,
  result: 850,
  scoreboard: 360,
  playerStats: 320,
  over: 320,
  winProbability: 220,
  commentary: 360,
} as const;

export function randomInRange(min: number, max: number, random = Math.random): number {
  return Math.round(min + random() * (max - min));
}

export function classifyDelivery(ball: Ball): DeliveryKind {
  if (ball.wicket) return 'wicket';
  if (ball.extraType === 'wide') return 'wide';
  if (ball.extraType === 'noball') return 'noball';
  if (ball.runsOffBat === 6) return 'six';
  if (ball.runsOffBat === 4) return 'four';
  if (ball.totalRuns === 0) return 'dot';
  if (ball.totalRuns === 1) return 'single';
  if (ball.totalRuns === 2) return 'double';
  return 'triple';
}

export function detectOverMood(historyBefore: Ball[], current: Ball): OverMood {
  const overBalls = [
    ...historyBefore.filter((b) => b.innings === current.innings && b.over === current.over),
    current,
  ];
  const wickets = overBalls.filter((b) => b.wicket).length;
  const boundaries = overBalls.filter((b) => b.runsOffBat === 4 || b.runsOffBat === 6).length;
  const dots = overBalls.filter(
    (b) => b.extraType === 'none' && b.totalRuns === 0 && !b.wicket,
  ).length;

  if (wickets >= 1) return 'Wicket Over';
  if (boundaries >= 2) return 'Attacking';
  if (dots >= 3) return 'Pressure';
  return 'Calm';
}

function didBallEndOver(ball: Ball): boolean {
  if (!ball.legalBall) return false;
  const [, ballPart = '0'] = ball.scoreAfter.overs.split('.');
  const ballsMod = Number.parseInt(ballPart, 10) || 0;
  return ballsMod === 0 && ball.scoreAfter.overs !== '0.0';
}

/**
 * Computes calm, strictly sequential timing budgets:
 * Regular ball 3.5–4.5s | Four 5–6s | Six 6–7s | Wicket 8–10s | End of Over 6–8s.
 */
export function computeBallTimingPlan(
  historyBefore: Ball[],
  ball: Ball,
  random = Math.random,
): BallTimingPlan {
  const kind = classifyDelivery(ball);
  const overMood = detectOverMood(historyBefore, ball);
  const isWicket = kind === 'wicket';
  const isFour = kind === 'four';
  const isSix = kind === 'six';
  const isBoundary = isFour || isSix;
  const endsOver = didBallEndOver(ball);

  const [minTotal, maxTotal] = DELIVERY_TOTAL_RANGES_MS[kind];
  const targetTotalMs = randomInRange(minTotal, maxTotal, random);

  const prepareMs = BASE_PLAYBACK_TIMELINE_MS.prepare;
  const travelMs = BASE_PLAYBACK_TIMELINE_MS.travel;
  const impactMs = BASE_PLAYBACK_TIMELINE_MS.impact;
  const resultMs = isWicket ? 2200 : isSix ? 1500 : isFour ? 1200 : BASE_PLAYBACK_TIMELINE_MS.result;
  const replayMs = isWicket ? 2800 : isSix ? 1300 : isFour ? 1000 : 0;
  const scoreboardMs = BASE_PLAYBACK_TIMELINE_MS.scoreboard;
  const playerStatsMs = BASE_PLAYBACK_TIMELINE_MS.playerStats;
  const overMs = BASE_PLAYBACK_TIMELINE_MS.over;
  const winProbMs = BASE_PLAYBACK_TIMELINE_MS.winProbability;
  const commentaryMs = BASE_PLAYBACK_TIMELINE_MS.commentary;

  const fixedSum =
    prepareMs +
    travelMs +
    impactMs +
    resultMs +
    replayMs +
    scoreboardMs +
    playerStatsMs +
    overMs +
    winProbMs +
    commentaryMs;

  const audiencePauseMs = Math.max(250, targetTotalMs - fixedSum);
  const overBreakMs = endsOver
    ? randomInRange(OVER_BREAK_RANGE_MS[0], OVER_BREAK_RANGE_MS[1], random)
    : 0;

  return {
    kind,
    overMood,
    totalDurationMs: fixedSum + audiencePauseMs,
    prepareMs,
    travelMs,
    impactMs,
    resultMs,
    replayMs,
    scoreboardMs,
    playerStatsMs,
    overMs,
    winProbMs,
    commentaryMs,
    audiencePauseMs,
    overBreakMs,
    isBoundary,
    isWicket,
    endsOver,
  };
}
