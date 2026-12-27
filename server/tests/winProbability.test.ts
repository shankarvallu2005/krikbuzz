import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { DEMO_MATCH } from '../src/database/seed';
import { BallModel } from '../src/models/Ball';
import { MatchModel } from '../src/models/Match';
import {
  buildFallbackReason,
  buildWinProbabilityInputs,
  calculateWinProbability,
  clearWinProbabilityCache,
  generateWinInsight,
  isGroundedInsight,
  isTeamABatting,
  recalculateWinProbability,
} from '../src/services/winProbabilityService';
import { socketRegistry } from '../src/socket/registry';

const originalGroqKey = env.groqApiKey;

function makeBall(overrides: Partial<{
  seq: number;
  innings: number;
  over: number;
  legalBall: boolean;
  runsOffBat: number;
  totalRuns: number;
  wicket: boolean;
}> = {}) {
  return {
    seq: overrides.seq ?? 1,
    innings: overrides.innings ?? 1,
    over: overrides.over ?? 0,
    legalBall: overrides.legalBall ?? true,
    runsOffBat: overrides.runsOffBat ?? 1,
    totalRuns: overrides.totalRuns ?? overrides.runsOffBat ?? 1,
    wicket: overrides.wicket ?? false,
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
        lean: () => ({ exec: async () => (balls.length ? { seq: (balls[balls.length - 1] as { seq: number }).seq } : null) }),
      }),
    }),
  } as never);
  vi.spyOn(BallModel, 'find').mockReturnValue({
    sort: () => ({ lean: () => ({ exec: async () => balls }) }),
  } as never);
}

afterEach(() => {
  env.groqApiKey = originalGroqKey;
  clearWinProbabilityCache();
  socketRegistry.io = undefined;
  vi.restoreAllMocks();
});

describe('Win Probability Service inputs', () => {
  it('computes all required match-state metrics from current innings balls only', () => {
    const match = {
      ...structuredClone(DEMO_MATCH),
      currentInnings: 2,
      target: 121,
      maxOvers: 10,
      innings: [
        { ...structuredClone(DEMO_MATCH.innings[0]), innings: 1, battingTeam: 'IND', bowlingTeam: 'AUS', isComplete: true },
        { ...structuredClone(DEMO_MATCH.innings[0]), innings: 2, battingTeam: 'AUS', bowlingTeam: 'IND', isComplete: false },
      ],
    };
    const balls = [
      // Innings 1 noise must be ignored.
      makeBall({ seq: 1, innings: 1, runsOffBat: 6, totalRuns: 6, wicket: true }),
      // 13 deliveries in innings 2 (12 legal + 1 wide).
      ...Array.from({ length: 12 }, (_, idx) =>
        makeBall({
          seq: idx + 2,
          innings: 2,
          over: Math.floor(idx / 6),
          runsOffBat: idx === 10 ? 4 : idx === 11 ? 6 : 1,
          wicket: idx === 3 || idx === 9,
        }),
      ),
      makeBall({ seq: 14, innings: 2, over: 2, legalBall: false, runsOffBat: 0, totalRuns: 1 }),
    ];

    const inputs = buildWinProbabilityInputs(match, balls);
    expect(inputs.currentInnings).toBe(2);
    expect(inputs.currentScore).toBe(21); // 10*1 + 4 + 6 + 1 wide
    expect(inputs.target).toBe(121);
    expect(inputs.legalBalls).toBe(12);
    expect(inputs.oversCompleted).toBe(2);
    expect(inputs.ballsRemaining).toBe(48);
    expect(inputs.wicketsLost).toBe(2);
    expect(inputs.wicketsRemaining).toBe(8);
    expect(inputs.currentRunRate).toBe(10.5);
    expect(inputs.requiredRunRate).toBe(12.5); // 100 needed off 48 balls
    expect(inputs.boundariesInLastOver).toBe(2); // 4 and 6 in last 6 legal balls
    expect(inputs.wicketsInLastTwoOvers).toBe(2);
    expect(inputs.last12BallsWickets).toBe(2);
    expect(inputs.last12BallsMomentum).toBe(inputs.last12BallsRuns - inputs.last12BallsWickets * 4);
    expect(isTeamABatting(inputs.battingTeam, match.teamA)).toBe(false);
  });
});

describe('Win Probability calculation', () => {
  it('always produces Team A and Team B probabilities totaling exactly 100%', () => {
    const match = structuredClone(DEMO_MATCH);
    const scenarios = [
      { runs: 0, wickets: 0, legalBalls: 0, target: null, innings: 1 },
      { runs: 54, wickets: 1, legalBalls: 24, target: null, innings: 1 },
      { runs: 22, wickets: 5, legalBalls: 30, target: null, innings: 1 },
      { runs: 80, wickets: 2, legalBalls: 42, target: 110, innings: 2 },
      { runs: 40, wickets: 7, legalBalls: 48, target: 120, innings: 2 },
      { runs: 110, wickets: 3, legalBalls: 50, target: 110, innings: 2 },
      { runs: 95, wickets: 10, legalBalls: 48, target: 110, innings: 2 },
    ];

    for (const s of scenarios) {
      const m = {
        ...structuredClone(match),
        currentInnings: s.innings,
        target: s.target ?? undefined,
      };
      const balls = Array.from({ length: s.legalBalls }, (_, idx) =>
        makeBall({
          seq: idx + 1,
          innings: s.innings,
          over: Math.floor(idx / 6),
          runsOffBat: idx === 0 ? s.runs : 0,
          totalRuns: idx === 0 ? s.runs : 0,
          wicket: idx < s.wickets,
        }),
      );
      const inputs = buildWinProbabilityInputs(m, balls);
      const result = calculateWinProbability(inputs, 'India', 'Australia', true);
      expect(result.teamA.probability + result.teamB.probability).toBe(100);
      expect(result.teamA.probability).toBeGreaterThanOrEqual(0);
      expect(result.teamA.probability).toBeLessThanOrEqual(100);
      expect(['Low', 'Medium', 'High']).toContain(result.confidence);
    }
  });

  it('favours the chasing team when target is easy and wickets remain, and handles decided games', () => {
    const chasingEasy = buildWinProbabilityInputs(
      { ...structuredClone(DEMO_MATCH), currentInnings: 2, target: 100, maxOvers: 10 },
      Array.from({ length: 30 }, (_, idx) =>
        makeBall({ seq: idx + 1, innings: 2, over: Math.floor(idx / 6), runsOffBat: 2 }),
      ),
    );
    const easyResult = calculateWinProbability(chasingEasy, 'India', 'Australia', true);
    expect(easyResult.teamA.probability).toBeGreaterThan(70);
    expect(easyResult.confidence).toBe('High');

    const chased = buildWinProbabilityInputs(
      { ...structuredClone(DEMO_MATCH), currentInnings: 2, target: 50, maxOvers: 10 },
      Array.from({ length: 10 }, (_, idx) =>
        makeBall({ seq: idx + 1, innings: 2, over: Math.floor(idx / 6), runsOffBat: 6 }),
      ),
    );
    const chasedResult = calculateWinProbability(chased, 'India', 'Australia', true);
    expect(chasedResult.teamA.probability).toBe(100);
    expect(chasedResult.teamB.probability).toBe(0);

    const allOut = buildWinProbabilityInputs(
      { ...structuredClone(DEMO_MATCH), currentInnings: 2, target: 120, maxOvers: 10 },
      Array.from({ length: 10 }, (_, idx) =>
        makeBall({ seq: idx + 1, innings: 2, over: Math.floor(idx / 6), runsOffBat: 1, wicket: true }),
      ),
    );
    const allOutResult = calculateWinProbability(allOut, 'India', 'Australia', true);
    expect(allOutResult.teamA.probability).toBe(0);
    expect(allOutResult.teamB.probability).toBe(100);
  });

  it('starts evenly poised at 50/50 with Low confidence before the first ball', () => {
    const inputs = buildWinProbabilityInputs(structuredClone(DEMO_MATCH), []);
    const result = calculateWinProbability(inputs, 'India', 'Australia', true);
    expect(result).toEqual({
      teamA: { name: 'India', probability: 50 },
      teamB: { name: 'Australia', probability: 50 },
      confidence: 'Low',
    });
  });
});

describe('AI Win Predictor explanation grounding', () => {
  it('validates single-sentence, word limit, and strictly grounded numbers', () => {
    const facts = JSON.stringify({ wicketsRemaining: 7, requiredRunRate: 7.2 });
    expect(
      isGroundedInsight(
        'India are favourites with 7.2 required run rate and 7 wickets remaining.',
        facts,
      ),
    ).toBe(true);
    expect(
      isGroundedInsight('India will win because their required run rate is 4.5.', facts),
    ).toBe(false);
    expect(
      isGroundedInsight(Array.from({ length: 35 }, () => 'word').join(' '), facts),
    ).toBe(false);
  });

  it('uses grounded Groq insight when valid and falls back when ungrounded', async () => {
    const inputs = buildWinProbabilityInputs(
      { ...structuredClone(DEMO_MATCH), currentInnings: 2, target: 100, maxOvers: 10 },
      Array.from({ length: 24 }, (_, idx) =>
        makeBall({ seq: idx + 1, innings: 2, over: Math.floor(idx / 6), runsOffBat: 2 }),
      ),
    );
    const calc = calculateWinProbability(inputs, 'India', 'Australia', true);
    const fallback = buildFallbackReason(inputs, calc.teamA, calc.teamB);

    env.groqApiKey = 'test-key';
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: `India lead with ${calc.teamA.probability}% probability and ${inputs.wicketsRemaining} wickets remaining.`,
            },
          },
        ],
      }),
    } as Response);
    expect(await generateWinInsight(inputs, calc.teamA, calc.teamB, calc.confidence)).toBe(
      `India lead with ${calc.teamA.probability}% probability and ${inputs.wicketsRemaining} wickets remaining.`,
    );

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'India have a 99% chance due to 15 sixes.' } }],
      }),
    } as Response);
    expect(await generateWinInsight(inputs, calc.teamA, calc.teamB, calc.confidence)).toBe(fallback);
  });
});

describe('GET /api/matches/:id/win-probability contract', () => {
  const app = createApp();

  it('returns the required win probability JSON shape and emits Socket.IO updates', async () => {
    const balls = [
      makeBall({ seq: 1, runsOffBat: 4 }),
      makeBall({ seq: 2, runsOffBat: 6 }),
      makeBall({ seq: 3, runsOffBat: 1 }),
    ];
    mockMatchAndBalls(structuredClone(DEMO_MATCH), balls);

    const response = await request(app).get('/api/matches/demo/win-probability');
    expect(response.status).toBe(200);
    expect(response.body.teamA.name).toBe('India');
    expect(response.body.teamB.name).toBe('Australia');
    expect(response.body.teamA.probability + response.body.teamB.probability).toBe(100);
    expect(['Low', 'Medium', 'High']).toContain(response.body.confidence);
    expect(typeof response.body.reason).toBe('string');
    expect(response.body.reason.split(/\s+/).length).toBeLessThanOrEqual(30);

    const emit = vi.fn();
    socketRegistry.io = { to: () => ({ emit }) } as never;
    await recalculateWinProbability('demo');
    expect(emit).toHaveBeenCalledWith(
      'winProbability',
      expect.objectContaining({
        teamA: expect.objectContaining({ name: 'India' }),
        teamB: expect.objectContaining({ name: 'Australia' }),
      }),
    );
  });

  it('returns 404 for unknown matches', async () => {
    mockMatchAndBalls(null, []);
    const response = await request(app).get('/api/matches/unknown/win-probability');
    expect(response.status).toBe(404);
  });

  it('keeps early-over 1st-innings probability realistic without wild single-ball swings', () => {
    const match = structuredClone(DEMO_MATCH);
    const dotBall1 = buildWinProbabilityInputs(match, [
      makeBall({ seq: 1, innings: 1, over: 0, runsOffBat: 0, totalRuns: 0 }),
    ]);
    const resDot = calculateWinProbability(dotBall1, 'India', 'Australia', true);
    expect(resDot.teamA.probability).toBeGreaterThanOrEqual(42);
    expect(resDot.teamA.probability).toBeLessThanOrEqual(58);

    const fourBall1 = buildWinProbabilityInputs(match, [
      makeBall({ seq: 1, innings: 1, over: 0, runsOffBat: 4, totalRuns: 4 }),
    ]);
    const resFour = calculateWinProbability(fourBall1, 'India', 'Australia', true);
    expect(resFour.teamA.probability).toBeGreaterThanOrEqual(45);
    expect(resFour.teamA.probability).toBeLessThanOrEqual(62);
    expect(Math.abs(resFour.teamA.probability - resDot.teamA.probability)).toBeLessThanOrEqual(15);
  });
});
