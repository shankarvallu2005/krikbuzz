import { afterEach, describe, expect, it, vi } from 'vitest';
import { BallModel } from '../src/models/Ball';
import { MatchModel } from '../src/models/Match';
import { simulateDelivery, shouldEndInnings } from '../src/simulation/InningsEngine';
import {
  DEMO_MATCH_ID,
  DEMO_RESET_MS,
  INNINGS_BREAK_MS,
  simulateNextBall,
  startMatch,
} from '../src/simulation/MatchEngine';
import { computeMatchResult, computePlayerOfTheMatch } from '../src/simulation/ResultEngine';
import { computeRequiredMetrics, reconstructInningsFromBalls } from '../src/simulation/ScoreEngine';
import {
  getActiveSchedulerCount,
  isMatchSchedulerRunning,
  startMatchScheduler,
  stopMatchScheduler,
} from '../src/simulation/Scheduler';
import type { BallPayload } from '../src/types';

function makeBall(overrides: Partial<BallPayload>): BallPayload {
  return {
    type: 'ball',
    seq: 1,
    matchId: 't20-test',
    innings: 1,
    over: 0,
    ballInOver: 1,
    legalBall: true,
    runsOffBat: 0,
    extraRuns: 0,
    extraType: 'none',
    totalRuns: 0,
    wicket: false,
    wicketType: '',
    batsman: 'A. Sharma',
    bowler: 'M. Starc',
    commentary: '',
    scoreAfter: { runs: 0, wickets: 0, overs: '0.1', runRate: 0 },
    timestamp: new Date().toISOString(),
    ...overrides,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  stopMatchScheduler('t20-test');
  stopMatchScheduler('singleton-a');
});

describe('Cricket Match State Machine', () => {
  it('reconstructs score strictly from stored balls', () => {
    const balls: BallPayload[] = [
      makeBall({ seq: 1, runsOffBat: 4, totalRuns: 4, legalBall: true }),
      makeBall({ seq: 2, extraType: 'wide', extraRuns: 1, totalRuns: 1, legalBall: false }),
      makeBall({ seq: 3, extraType: 'noball', extraRuns: 1, runsOffBat: 1, totalRuns: 2, legalBall: false }),
      makeBall({ seq: 4, runsOffBat: 0, totalRuns: 0, wicket: true, wicketType: 'bowled', batsman: 'A. Sharma' }),
    ];
    const inn = reconstructInningsFromBalls(balls, 1, 20, null);
    expect(inn.runs).toBe(7);
    expect(inn.wickets).toBe(1);
    expect(inn.legalBalls).toBe(2);
    expect(inn.overs).toBe(0);
    expect(inn.ballsInCurrentOver).toBe(2);
    expect(inn.isComplete).toBe(false);
    expect(inn.dismissed.has('A. Sharma')).toBe(true);
  });

  it('ends innings 1 at 20 overs or 10 wickets and innings 2 when target reached', () => {
    expect(shouldEndInnings({ innings: 1, runs: 150, wickets: 5, legalBalls: 119, maxOvers: 20, target: null })).toBe(false);
    expect(shouldEndInnings({ innings: 1, runs: 150, wickets: 5, legalBalls: 120, maxOvers: 20, target: null })).toBe(true);
    expect(shouldEndInnings({ innings: 1, runs: 95, wickets: 10, legalBalls: 80, maxOvers: 20, target: null })).toBe(true);
    expect(shouldEndInnings({ innings: 2, runs: 168, wickets: 4, legalBalls: 100, maxOvers: 20, target: 169 })).toBe(false);
    expect(shouldEndInnings({ innings: 2, runs: 169, wickets: 4, legalBalls: 100, maxOvers: 20, target: 169 })).toBe(true);
  });

  it('only allows run out on a free hit delivery', () => {
    for (let i = 0; i < 40; i += 1) {
      const d = simulateDelivery(
        {
          innings: 1,
          battingTeamShort: 'IND',
          bowlingTeamShort: 'AUS',
          batsman: 'R. Kohli',
          bowler: 'M. Starc',
          runs: 50,
          wickets: 1,
          legalBalls: 30,
          maxOvers: 20,
          target: null,
          freeHit: true,
          recentBalls: [],
        },
        () => (i * 0.025) % 0.999,
      );
      if (d.wicket) {
        expect(d.wicketType).toBe('run out');
      }
    }
  });

  it('computes accurate target chase required metrics', () => {
    const m = computeRequiredMetrics({ target: 169, runs: 120, legalBalls: 90, maxOvers: 20 });
    expect(m.runsLeft).toBe(49);
    expect(m.ballsLeft).toBe(30);
    expect(m.requiredRunRate).toBe(9.8);
  });

  it('computes match winners, margins, and Player of the Match correctly', () => {
    expect(
      computeMatchResult({
        innings1TeamName: 'Australia',
        innings1Runs: 168,
        innings2TeamName: 'India',
        innings2Runs: 170,
        innings2Wickets: 4,
      }),
    ).toMatchObject({ winner: 'India', result: 'India won by 6 wickets', winType: 'wickets' });

    expect(
      computeMatchResult({
        innings1TeamName: 'India',
        innings1Runs: 178,
        innings2TeamName: 'Australia',
        innings2Runs: 165,
        innings2Wickets: 9,
      }),
    ).toMatchObject({ winner: 'India', result: 'India won by 13 runs', winType: 'runs' });

    expect(
      computeMatchResult({
        innings1TeamName: 'India',
        innings1Runs: 150,
        innings2TeamName: 'Australia',
        innings2Runs: 150,
        innings2Wickets: 8,
      }),
    ).toMatchObject({ winner: 'Tie', result: 'Match Tied', winType: 'tie' });

    const potm = computePlayerOfTheMatch([
      makeBall({ seq: 1, batsman: 'R. Kohli', runsOffBat: 60, totalRuns: 60 }),
      makeBall({ seq: 2, bowler: 'J. Bumrah', wicket: true, wicketType: 'bowled' }),
    ]);
    expect(potm?.name).toBe('R. Kohli');
  });

  it('transitions UPCOMING -> LIVE -> INNINGS_BREAK -> SECOND_INNINGS -> FINISHED and freezes score', async () => {
    const balls: Array<Record<string, unknown>> = [];
    const match: Record<string, unknown> = {
      matchId: 't20-test',
      title: 'IND vs AUS',
      format: 'T20',
      status: 'upcoming',
      lifecycleState: 'UPCOMING',
      venue: 'Mumbai',
      teamA: { name: 'India', shortName: 'IND' },
      teamB: { name: 'Australia', shortName: 'AUS' },
      currentInnings: 1,
      innings: [],
      currentBatsman: 'A. Sharma',
      nonStriker: 'R. Kohli',
      currentBowler: 'M. Starc',
      target: undefined,
      freeHit: false,
      inningsBreakEndsAt: null,
      winner: null,
      result: null,
      playerOfTheMatch: null,
      completedAt: null,
      maxOvers: 1, // 6 legal balls for fast lifecycle verification
      save: vi.fn().mockResolvedValue(undefined),
    };

    vi.spyOn(MatchModel, 'findOne').mockReturnValue({ exec: async () => match } as never);
    vi.spyOn(BallModel, 'find').mockImplementation(() => ({
      sort: () => ({ lean: async () => balls }),
      exec: async () => balls,
    }) as never);
    vi.spyOn(BallModel, 'findOne').mockImplementation(() => ({
      sort: () => ({ select: () => ({ lean: async () => (balls.length ? { seq: balls[balls.length - 1].seq } : null) }) }),
    }) as never);
    vi.spyOn(BallModel, 'create').mockImplementation(async (doc) => {
      balls.push({ ...doc });
      return doc as never;
    });

    // UPCOMING generates no balls
    expect(await simulateNextBall('t20-test')).toBeNull();

    // Start transitions to LIVE
    await startMatch('t20-test');
    expect(match.lifecycleState).toBe('LIVE');
    expect(match.status).toBe('live');

    // Play until Innings 1 completes (maxOvers=1 -> 6 legal balls or 10 wickets)
    for (let i = 0; i < 40 && match.lifecycleState === 'LIVE'; i += 1) {
      await simulateNextBall('t20-test');
    }
    expect(match.lifecycleState).toBe('INNINGS_BREAK');
    expect(match.target).toBeGreaterThanOrEqual(1);
    const countAtBreak = balls.length;

    // During break, no balls generated
    expect(await simulateNextBall('t20-test')).toBeNull();
    expect(balls.length).toBe(countAtBreak);

    // Advance past innings break
    match.inningsBreakEndsAt = new Date(Date.now() - INNINGS_BREAK_MS);
    await simulateNextBall('t20-test');
    expect(match.lifecycleState).toBe('SECOND_INNINGS');
    expect(match.currentInnings).toBe(2);

    // Play until match finishes
    for (let i = 0; i < 40 && match.lifecycleState === 'SECOND_INNINGS'; i += 1) {
      await simulateNextBall('t20-test');
    }
    expect(match.lifecycleState).toBe('FINISHED');
    expect(match.status).toBe('completed');
    expect(match.winner).toBeTruthy();
    expect(match.result).toBeTruthy();
    expect(isMatchSchedulerRunning('t20-test')).toBe(false);

    // Once finished, score is frozen — zero further balls
    const finalCount = balls.length;
    expect(await simulateNextBall('t20-test')).toBeNull();
    expect(balls.length).toBe(finalCount);
  });

  it('prevents duplicate schedulers by clearing the previous interval', () => {
    const clearSpy = vi.spyOn(global, 'clearInterval');
    const t1 = startMatchScheduler('singleton-a', 60_000);
    const t2 = startMatchScheduler('singleton-a', 60_000);
    expect(t2).not.toBe(t1);
    expect(clearSpy).toHaveBeenCalledWith(t1);
    expect(getActiveSchedulerCount()).toBeGreaterThanOrEqual(1);
    stopMatchScheduler('singleton-a');
    expect(isMatchSchedulerRunning('singleton-a')).toBe(false);
  });

  it('loops demo match forever with monotonic seq and zero deletions', async () => {
    const balls: Array<Record<string, unknown>> = [];
    const match: Record<string, unknown> = {
      matchId: DEMO_MATCH_ID,
      title: 'IND vs AUS',
      format: 'T20',
      status: 'live',
      lifecycleState: 'LIVE',
      venue: 'Mumbai',
      teamA: { name: 'India', shortName: 'IND' },
      teamB: { name: 'Australia', shortName: 'AUS' },
      currentInnings: 1,
      innings: [
        {
          innings: 1,
          battingTeam: 'IND',
          bowlingTeam: 'AUS',
          runs: 0,
          wickets: 0,
          legalBalls: 0,
          overs: 0,
          ballsInCurrentOver: 0,
          isComplete: false,
        },
      ],
      currentBatsman: 'R. Sharma',
      nonStriker: 'V. Kohli',
      currentBowler: 'M. Starc',
      target: undefined,
      freeHit: false,
      inningsBreakEndsAt: null,
      winner: null,
      result: null,
      playerOfTheMatch: null,
      completedAt: null,
      loopStartSeq: 0,
      maxOvers: 1,
      save: vi.fn().mockResolvedValue(undefined),
      set(field: string, value: unknown) {
        this[field] = value;
      },
    };

    vi.spyOn(MatchModel, 'findOne').mockReturnValue({ exec: async () => match } as never);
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
      balls.push({ ...doc });
      return doc as never;
    });

    startMatchScheduler(DEMO_MATCH_ID, 60_000);
    // Complete innings 1
    for (let i = 0; i < 40 && match.lifecycleState === 'LIVE'; i += 1) {
      await simulateNextBall(DEMO_MATCH_ID);
    }
    expect(match.lifecycleState).toBe('INNINGS_BREAK');
    match.inningsBreakEndsAt = new Date(Date.now() - INNINGS_BREAK_MS);
    await simulateNextBall(DEMO_MATCH_ID);
    expect(match.lifecycleState).toBe('SECOND_INNINGS');

    // Complete innings 2
    for (let i = 0; i < 40 && match.lifecycleState === 'SECOND_INNINGS'; i += 1) {
      await simulateNextBall(DEMO_MATCH_ID);
    }
    expect(match.lifecycleState).toBe('FINISHED');
    expect(match.inningsBreakEndsAt).toBeTruthy();
    // Scheduler must stay alive for demo!
    expect(isMatchSchedulerRunning(DEMO_MATCH_ID)).toBe(true);

    const endCycleSeq = balls.length;
    // Advance past demo reset pause
    match.inningsBreakEndsAt = new Date(Date.now() - DEMO_RESET_MS);
    await simulateNextBall(DEMO_MATCH_ID);
    expect(match.lifecycleState).toBe('LIVE');
    expect(match.status).toBe('live');
    expect(match.currentInnings).toBe(1);
    expect(match.loopStartSeq).toBe(endCycleSeq);

    // Next ball continues with strictly increasing seq — no deletions!
    const nextBall = await simulateNextBall(DEMO_MATCH_ID);
    expect(nextBall).not.toBeNull();
    expect(nextBall!.seq).toBe(endCycleSeq + 1);
    expect(balls.length).toBe(endCycleSeq + 1);
    stopMatchScheduler(DEMO_MATCH_ID);
  });
});
