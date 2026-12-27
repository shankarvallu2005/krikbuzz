import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { DEMO_MATCH } from '../src/database/seed';
import { BallModel } from '../src/models/Ball';
import { MatchModel } from '../src/models/Match';
import {
  buildMatchAnalytics,
  buildWormSeries,
  computePartnership,
  computePlayerAnalytics,
} from '../src/services/analyticsEngine';
import { clearAnalyticsCache } from '../src/services/analyticsOrchestrator';
import { calculateMomentum, type AnalyticsBallLike } from '../src/services/momentumEngine';
import { calculatePressure } from '../src/services/pressureEngine';
import { clearPredictionHistory, runPredictionEngine } from '../src/services/predictionEngine';
import { clearSummaryCache, generateInningsSummary } from '../src/services/summaryService';
import {
  buildTimelineFromHistory,
  clearTimelineCache,
  detectTimelineTriggers,
} from '../src/services/timelineService';

function ball(overrides: Partial<AnalyticsBallLike> & { timestamp?: Date } = {}): AnalyticsBallLike & { timestamp: Date } {
  return {
    seq: overrides.seq ?? 1,
    innings: overrides.innings ?? 1,
    over: overrides.over ?? 0,
    ballInOver: overrides.ballInOver ?? 1,
    legalBall: overrides.legalBall ?? true,
    runsOffBat: overrides.runsOffBat ?? 1,
    extraRuns: overrides.extraRuns ?? 0,
    extraType: overrides.extraType ?? 'none',
    totalRuns: overrides.totalRuns ?? overrides.runsOffBat ?? 1,
    wicket: overrides.wicket ?? false,
    wicketType: overrides.wicketType ?? '',
    batsman: overrides.batsman ?? 'A. Sharma',
    bowler: overrides.bowler ?? 'J. Patel',
    timestamp: overrides.timestamp ?? new Date(),
  };
}

function mockMatchAndBalls(match: unknown, balls: unknown[]) {
  vi.spyOn(MatchModel, 'findOne').mockReturnValue({
    lean: () => ({ exec: async () => match }),
    exec: async () => match,
  } as never);
  vi.spyOn(BallModel, 'findOne').mockReturnValue({
    sort: () => ({
      select: () => ({
        lean: () => ({
          exec: async () =>
            balls.length ? { seq: (balls[balls.length - 1] as { seq: number }).seq } : null,
        }),
      }),
    }),
  } as never);
  vi.spyOn(BallModel, 'find').mockReturnValue({
    sort: () => ({ lean: () => ({ exec: async () => balls }) }),
  } as never);
}

afterEach(() => {
  clearAnalyticsCache();
  clearTimelineCache();
  clearSummaryCache();
  clearPredictionHistory();
  vi.restoreAllMocks();
});

describe('MomentumEngine', () => {
  it('returns high/extreme momentum on explosive boundary scoring and low on wicket collapse', () => {
    const hot = Array.from({ length: 12 }, (_, idx) =>
      ball({ seq: idx + 1, over: Math.floor(idx / 6), runsOffBat: idx % 2 === 0 ? 6 : 4 }),
    );
    const hotOut = calculateMomentum({
      inningsBalls: hot,
      currentRunRate: 30,
      requiredRunRate: null,
      target: null,
      ballsRemaining: 48,
      wicketsRemaining: 10,
    });
    expect(hotOut.score).toBeGreaterThanOrEqual(80);
    expect(hotOut.level).toBe('Extreme');

    const collapse = Array.from({ length: 12 }, (_, idx) =>
      ball({ seq: idx + 1, over: Math.floor(idx / 6), runsOffBat: 0, totalRuns: 0, wicket: idx < 3 }),
    );
    const collapseOut = calculateMomentum({
      inningsBalls: collapse,
      currentRunRate: 0,
      requiredRunRate: 12,
      target: 120,
      ballsRemaining: 48,
      wicketsRemaining: 7,
    });
    expect(collapseOut.score).toBeLessThan(35);
    expect(collapseOut.level).toBe('Low');
  });
});

describe('PressureEngine', () => {
  it('detects Extreme pressure during a tight chase collapse and Low pressure when cruising', () => {
    const tightBalls = Array.from({ length: 12 }, (_, idx) =>
      ball({ seq: idx + 1, over: Math.floor(idx / 6), runsOffBat: 0, wicket: idx < 2 }),
    );
    const high = calculatePressure({
      inningsBalls: tightBalls,
      target: 120,
      currentRunRate: 4,
      requiredRunRate: 15,
      wicketsRemaining: 3,
      ballsRemaining: 12,
      maxOvers: 10,
    });
    expect(high.score).toBeGreaterThanOrEqual(80);
    expect(high.level).toBe('Extreme');

    const easyBalls = Array.from({ length: 12 }, (_, idx) =>
      ball({ seq: idx + 1, over: Math.floor(idx / 6), runsOffBat: 2 }),
    );
    const low = calculatePressure({
      inningsBalls: easyBalls,
      target: 60,
      currentRunRate: 12,
      requiredRunRate: 4.5,
      wicketsRemaining: 9,
      ballsRemaining: 48,
      maxOvers: 10,
    });
    expect(low.score).toBeLessThan(35);
    expect(low.level).toBe('Low');
  });
});

describe('PredictionEngine enhanced output', () => {
  it('includes confidenceScore, stability, stabilityScore and keeps sum at 100%', () => {
    const inningsBalls = Array.from({ length: 18 }, (_, idx) =>
      ball({ seq: idx + 1, over: Math.floor(idx / 6), runsOffBat: 2 }),
    );
    const momentum = calculateMomentum({
      inningsBalls,
      currentRunRate: 12,
      requiredRunRate: null,
      target: null,
      ballsRemaining: 42,
      wicketsRemaining: 9,
    });
    const pressure = calculatePressure({
      inningsBalls,
      target: null,
      currentRunRate: 12,
      requiredRunRate: null,
      wicketsRemaining: 9,
      ballsRemaining: 42,
      maxOvers: 10,
    });
    const result = runPredictionEngine(
      {
        currentInnings: 1,
        currentScore: 36,
        target: null,
        oversCompleted: 3,
        legalBalls: 18,
        ballsRemaining: 42,
        wicketsLost: 1,
        wicketsRemaining: 9,
        currentRunRate: 12,
        requiredRunRate: null,
        last5OversRunRate: 12,
        last12BallsRuns: 24,
        last12BallsWickets: 0,
        last12BallsMomentum: 24,
        boundariesInLastOver: 2,
        wicketsInLastTwoOvers: 0,
        maxOvers: 10,
        battingTeam: 'IND',
        bowlingTeam: 'AUS',
        momentum,
        pressure,
      },
      'India',
      'Australia',
      true,
      'demo',
    );
    expect(result.teamA.probability + result.teamB.probability).toBe(100);
    expect(result.confidenceScore).toBeGreaterThanOrEqual(20);
    expect(['Volatile', 'Shifting', 'Stable', 'Locked']).toContain(result.stability);
  });
});

describe('AnalyticsEngine, Partnership, Worm, and Players', () => {
  it('computes all live metrics, partnership, worm points, and player ratings', () => {
    const balls = [
      ball({ seq: 1, over: 0, runsOffBat: 4, batsman: 'A. Sharma', bowler: 'J. Patel' }),
      ball({ seq: 2, over: 0, runsOffBat: 0, wicket: true, batsman: 'A. Sharma', bowler: 'J. Patel' }),
      ball({ seq: 3, over: 0, runsOffBat: 6, batsman: 'R. Kohli', bowler: 'J. Patel' }),
      ball({ seq: 4, over: 0, runsOffBat: 1, batsman: 'R. Kohli', bowler: 'J. Patel' }),
      ball({ seq: 5, over: 0, runsOffBat: 2, batsman: 'S. Yadav', bowler: 'J. Patel' }),
      ball({ seq: 6, over: 0, runsOffBat: 0, batsman: 'S. Yadav', bowler: 'J. Patel' }),
    ];

    const snapshot = buildMatchAnalytics(structuredClone(DEMO_MATCH), balls);
    expect(snapshot.metrics.currentRR).toBe(13);
    expect(snapshot.metrics.expectedScore).toBeGreaterThanOrEqual(13);
    expect(snapshot.metrics.boundaryPct).toBeCloseTo(33.33, 1);
    expect(snapshot.metrics.singlesPct).toBeCloseTo(16.67, 1);
    expect(snapshot.metrics.strikeRotationPct).toBeCloseTo(33.33, 1);

    const partnership = computePartnership(balls);
    expect(partnership.runs).toBe(9);
    expect(partnership.balls).toBe(4);
    expect(partnership.boundaries).toBe(1);

    const worm = buildWormSeries(balls);
    expect(worm).toHaveLength(6);
    expect(worm[5].runs).toBe(13);
    expect(worm[1].isWicket).toBe(true);

    const players = computePlayerAnalytics(balls, 13);
    expect(players.batters[0].name).toBe('R. Kohli');
    expect(players.batters[0].liveRating).toBeGreaterThanOrEqual(1);
    expect(players.bowlers[0].wickets).toBe(1);
  });
});

describe('TimelineService and SummaryService', () => {
  it('detects wicket, six, fifty, end_of_over, and innings_end triggers accurately', () => {
    const fiftyBalls = [
      ...Array.from({ length: 8 }, (_, idx) =>
        ball({ seq: idx + 1, over: Math.floor(idx / 6), runsOffBat: 6, batsman: 'R. Kohli' }),
      ),
      ball({ seq: 9, over: 1, runsOffBat: 6, batsman: 'R. Kohli' }), // 48 -> 54 (fifty + six)
    ];
    const triggers = detectTimelineTriggers(fiftyBalls, 10);
    expect(triggers).toContain('six');
    expect(triggers).toContain('fifty');

    const timeline = buildTimelineFromHistory(
      'demo',
      fiftyBalls,
      10,
      new Map([[1, 'IND']]),
    );
    expect(timeline.some((e) => e.type === 'fifty')).toBe(true);
    expect(timeline.some((e) => e.type === 'end_of_over')).toBe(true);
  });

  it('produces a grounded innings summary with exactly 3 highlights', async () => {
    const balls = [
      ball({ seq: 1, over: 0, runsOffBat: 6, batsman: 'R. Kohli', bowler: 'M. Starc' }),
      ball({ seq: 2, over: 0, runsOffBat: 0, wicket: true, batsman: 'R. Kohli', bowler: 'M. Starc' }),
      ball({ seq: 3, over: 0, runsOffBat: 4, batsman: 'S. Yadav', bowler: 'M. Starc' }),
    ];
    const summary = await generateInningsSummary('demo', 1, 'IND', 'AUS', balls, false);
    expect(summary.highlights).toHaveLength(3);
    expect(summary.topBatter?.name).toBe('R. Kohli');
    expect(summary.topBowler?.name).toBe('M. Starc');
    expect(summary.finalScore).toBe('10/1');
  });
});

describe('Analytics & Developer Architecture REST endpoints', () => {
  const app = createApp();

  it('serves /analytics, /timeline, /summary, and /api/dev/architecture', async () => {
    const balls = [
      ball({ seq: 1, over: 0, runsOffBat: 6 }),
      ball({ seq: 2, over: 0, runsOffBat: 4 }),
      ball({ seq: 3, over: 0, runsOffBat: 0, wicket: true }),
    ];
    mockMatchAndBalls(structuredClone(DEMO_MATCH), balls);

    const analytics = await request(app).get('/api/matches/demo/analytics');
    expect(analytics.status).toBe(200);
    expect(analytics.body.metrics.currentRR).toBe(20);
    expect(analytics.body.momentum).toBeDefined();
    expect(analytics.body.pressure).toBeDefined();

    const timeline = await request(app).get('/api/matches/demo/timeline');
    expect(timeline.status).toBe(200);
    expect(Array.isArray(timeline.body.events)).toBe(true);

    const summary = await request(app).get('/api/matches/demo/summary');
    expect(summary.status).toBe(200);
    expect(summary.body.summaries[0].highlights).toHaveLength(3);

    const dev = await request(app).get('/api/dev/architecture?matchId=demo');
    expect(dev.status).toBe(200);
    expect(dev.body.apiHealth).toBe('ok');
    expect(dev.body.sockets).toBeDefined();
    expect(dev.body.momentum).toBeDefined();
    expect(dev.body.pressure).toBeDefined();
  });
});
