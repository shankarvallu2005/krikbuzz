import { afterEach, describe, expect, it, vi } from 'vitest';
import { BallModel } from '../src/models/Ball';
import { MatchModel } from '../src/models/Match';
import { DEMO_MATCH } from '../src/database/seed';
import {
  generateDelivery,
  isLegalDelivery,
  nextPlayer,
  pickOutcome,
  SQUADS,
} from '../src/simulator/ballGenerator';
import { simulateNextBall, reconcileMatchState } from '../src/simulator/simulator';
import { isSimulatorRunning, startSimulatorJob, stopSimulatorJob } from '../src/jobs/simulatorJob';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Ball generator', () => {
  it('maps random thresholds to valid outcomes', () => {
    expect(pickOutcome(0)).toBe('dot');
    expect(pickOutcome(0.99999)).toBe('noball');
  });

  it('marks wide and noball as illegal deliveries', () => {
    expect(isLegalDelivery('wide')).toBe(false);
    expect(isLegalDelivery('noball')).toBe(false);
    expect(isLegalDelivery('none')).toBe(true);
    expect(isLegalDelivery('bye')).toBe(true);
  });

  it('keeps totalRuns = runsOffBat + extraRuns and sets wicket details', () => {
    for (const random of [0.01, 0.3, 0.55, 0.7, 0.84, 0.92, 0.97, 0.995]) {
      const delivery = generateDelivery('A. Sharma', 'J. Patel', random);
      expect(delivery.totalRuns).toBe(delivery.runsOffBat + delivery.extraRuns);
      if (delivery.wicket) {
        expect(delivery.runsOffBat).toBe(0);
        expect(delivery.wicketType.length).toBeGreaterThan(0);
      }
      if (delivery.extraType === 'wide') {
        expect(delivery.extraRuns).toBe(1);
      }
    }
  });

  it('cycles players through the squad without going out of bounds', () => {
    expect(nextPlayer(SQUADS.batters[0], SQUADS.batters)).toBe(SQUADS.batters[1]);
    expect(nextPlayer(SQUADS.batters[SQUADS.batters.length - 1], SQUADS.batters)).toBe(
      SQUADS.batters[0],
    );
  });
});

describe('Ball simulator', () => {
  function mockDatabase() {
    const balls: Array<Record<string, unknown>> = [];
    const match = {
      ...structuredClone(DEMO_MATCH),
      save: vi.fn().mockImplementation(async () => match),
    };

    vi.spyOn(MatchModel, 'findOne').mockReturnValue({
      exec: async () => match,
    } as never);

    vi.spyOn(BallModel, 'find').mockImplementation(() => ({
      sort: () => ({ lean: async () => balls }),
      exec: async () => balls,
    }) as never);

    vi.spyOn(BallModel, 'findOne').mockImplementation(() => ({
      sort: () => ({
        select: () => ({
          lean: async () => (balls.length ? { seq: balls[balls.length - 1].seq } : null),
        }),
      }),
    }) as never);

    vi.spyOn(BallModel, 'create').mockImplementation(async (doc) => {
      balls.push({ ...doc, _id: `id-${balls.length + 1}` });
      return balls[balls.length - 1] as never;
    });

    return { balls, match };
  }

  it('persists one ball per tick with strictly increasing sequence numbers', async () => {
    const { balls } = mockDatabase();
    const count = 12;
    const results = [];
    for (let index = 0; index < count; index += 1) {
      const ball = await simulateNextBall('demo');
      expect(ball).not.toBeNull();
      results.push(ball!);
    }

    expect(balls).toHaveLength(count);
    expect(balls.map((ball) => ball.seq)).toEqual(Array.from({ length: count }, (_, i) => i + 1));
    expect(results.every((ball) => ball.type === 'ball' && typeof ball.seq === 'number')).toBe(
      true,
    );
  });

  it('keeps scorecard totals consistent with stored deliveries and legal balls only', async () => {
    const { balls } = mockDatabase();
    for (let index = 0; index < 15; index += 1) {
      await simulateNextBall('demo');
    }

    let runs = 0;
    let wickets = 0;
    let legalBalls = 0;
    for (const ball of balls) {
      runs += ball.totalRuns as number;
      wickets += ball.wicket ? 1 : 0;
      if (ball.legalBall) legalBalls += 1;
      expect(ball.scoreAfter).toEqual({
        runs,
        wickets,
        overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
        runRate: legalBalls === 0 ? 0 : Number(((runs / legalBalls) * 6).toFixed(2)),
      });
    }
  });

  it('serializes concurrent calls without sequence collisions', async () => {
    const { balls } = mockDatabase();
    const results = await Promise.all(
      Array.from({ length: 8 }, () => simulateNextBall('demo')),
    );
    expect(results.every((ball) => ball !== null)).toBe(true);
    expect(balls.map((ball) => ball.seq)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('replaces previous simulator interval so duplicate timers never run', () => {
    const clearSpy = vi.spyOn(global, 'clearInterval');
    const first = startSimulatorJob('demo-singleton-test');
    const second = startSimulatorJob('demo-singleton-test');
    expect(second).not.toBe(first);
    expect(clearSpy).toHaveBeenCalledWith(first);
    expect(isSimulatorRunning('demo-singleton-test')).toBe(true);
    stopSimulatorJob(second, 'demo-singleton-test');
    expect(isSimulatorRunning('demo-singleton-test')).toBe(false);
  });

  it('reconciles match state with the persisted balls collection if drifted', async () => {
    const match = {
      ...structuredClone(DEMO_MATCH),
      innings: [{ ...structuredClone(DEMO_MATCH.innings[0]), runs: 0, wickets: 0, legalBalls: 0 }],
      set: function (field: string, value: unknown) {
        (this as Record<string, unknown>)[field] = value;
      },
      save: vi.fn().mockResolvedValue(undefined),
    };
    vi.spyOn(MatchModel, 'findOne').mockReturnValue({ exec: async () => match } as never);
    vi.spyOn(BallModel, 'find').mockReturnValue({
      sort: () => ({
        lean: async () => [
          {
            seq: 1,
            matchId: 'demo',
            innings: 1,
            over: 0,
            ballInOver: 1,
            legalBall: true,
            runsOffBat: 4,
            extraRuns: 0,
            extraType: 'none',
            totalRuns: 4,
            wicket: false,
            wicketType: '',
            batsman: 'R. Kohli',
            bowler: 'M. Starc',
            commentary: 'FOUR',
            scoreAfter: { runs: 4, wickets: 0, overs: '0.1', runRate: 24 },
            timestamp: new Date().toISOString(),
          },
          {
            seq: 2,
            matchId: 'demo',
            innings: 1,
            over: 0,
            ballInOver: 2,
            legalBall: true,
            runsOffBat: 0,
            extraRuns: 0,
            extraType: 'none',
            totalRuns: 0,
            wicket: true,
            wicketType: 'bowled',
            batsman: 'R. Kohli',
            bowler: 'M. Starc',
            commentary: 'OUT',
            scoreAfter: { runs: 4, wickets: 1, overs: '0.2', runRate: 12 },
            timestamp: new Date().toISOString(),
          },
        ],
      }),
    } as never);

    await reconcileMatchState('demo');
    expect(match.innings[0].runs).toBe(4);
    expect(match.innings[0].wickets).toBe(1);
    expect(match.innings[0].legalBalls).toBe(2);
    expect(match.currentBowler).toBe('M. Starc');
    expect(match.save).toHaveBeenCalledTimes(1);
  });
});
