import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildGroundedCommentary, generateAiCommentary } from '../src/ai/commentaryService';
import { env } from '../src/config/env';
import { DEMO_MATCH } from '../src/database/seed';
import { BallModel } from '../src/models/Ball';
import { MatchModel } from '../src/models/Match';
import { simulateNextBall } from '../src/simulator/simulator';
import { socketRegistry } from '../src/socket/registry';
import type { BallPayload } from '../src/types';

const originalKey = env.groqApiKey;

function makeBall(overrides: Partial<BallPayload> = {}): BallPayload {
  return {
    type: 'ball',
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
    batsman: 'A. Sharma',
    bowler: 'J. Patel',
    commentary: '',
    scoreAfter: { runs: 4, wickets: 0, overs: '0.1', runRate: 24 },
    timestamp: new Date().toISOString(),
    ...overrides,
  };
}

function mockGroqResponse(content: string): void {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ choices: [{ message: { content } }] }),
  } as Response);
}

afterEach(() => {
  env.groqApiKey = originalKey;
  vi.restoreAllMocks();
  socketRegistry.hub = undefined;
  socketRegistry.io = undefined;
});

describe('Grounded commentary', () => {
  it('builds a one-line commentary strictly from ball fields', () => {
    expect(buildGroundedCommentary(makeBall())).toContain('FOUR!');
    expect(
      buildGroundedCommentary(makeBall({ wicket: true, wicketType: 'bowled', totalRuns: 0 })),
    ).toContain('WICKET! A. Sharma is out (bowled)');
    expect(
      buildGroundedCommentary(makeBall({ extraType: 'wide', extraRuns: 1, totalRuns: 1 })),
    ).toContain('wide (+1)');
  });

  it('uses Groq when configured and keeps grounded numbers', async () => {
    env.groqApiKey = 'test-key';
    mockGroqResponse('FOUR! A. Sharma punctures the gap off J. Patel.');

    const commentary = await generateAiCommentary(makeBall());
    expect(commentary).toBe('FOUR! A. Sharma punctures the gap off J. Patel.');
    const body = JSON.parse((globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body);
    expect(body.messages[1].content).not.toContain('top scorer');
    expect(body.messages[1].content).toContain('"runsOffBat":4');
  });

  it('falls back when Groq invents a statistic', async () => {
    env.groqApiKey = 'test-key';
    mockGroqResponse('A brilliant 97 from A. Sharma takes India to 210/3.');

    expect(await generateAiCommentary(makeBall())).toBe(buildGroundedCommentary(makeBall()));
  });

  it('falls back without throwing when Groq is unavailable', async () => {
    env.groqApiKey = '';
    expect(await generateAiCommentary(makeBall())).toBe(buildGroundedCommentary(makeBall()));

    env.groqApiKey = 'test-key';
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('network down'));
    expect(await generateAiCommentary(makeBall())).toBe(buildGroundedCommentary(makeBall()));
  });
});

describe('Non-blocking AI commentary in simulator', () => {
  it('broadcasts the ball before Groq resolves and updates commentary asynchronously', async () => {
    const balls: Array<Record<string, unknown>> = [];
    const match = { ...structuredClone(DEMO_MATCH), save: vi.fn().mockResolvedValue(undefined) };
    vi.spyOn(MatchModel, 'findOne').mockReturnValue({ exec: async () => match } as never);
    vi.spyOn(BallModel, 'find').mockImplementation(() => ({
      sort: () => ({
        lean: () => {
          const promise = Promise.resolve(balls);
          return Object.assign(promise, { exec: async () => balls });
        },
      }),
      exec: async () => balls,
    }) as never);
    vi.spyOn(BallModel, 'findOne').mockReturnValue({
      sort: () => ({ select: () => ({ lean: async () => (balls.length ? { seq: balls.length } : null) }) }),
    } as never);
    vi.spyOn(BallModel, 'create').mockImplementation(async (doc) => {
      balls.push({ ...doc });
      return balls[balls.length - 1] as never;
    });
    const updateOne = vi.spyOn(BallModel, 'updateOne').mockResolvedValue({} as never);

    env.groqApiKey = 'test-key';
    const emit = vi.fn();
    const broadcastBall = vi.fn();
    socketRegistry.hub = { broadcastBall, recordEvent: vi.fn() } as never;
    socketRegistry.io = { to: () => ({ emit }) } as never;

    const resolvers: Array<(value: Response) => void> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolvers.push(resolve);
        }),
    );

    const started = Date.now();
    const ball = await simulateNextBall('demo');
    expect(Date.now() - started).toBeLessThan(100);
    expect(broadcastBall).toHaveBeenCalledTimes(1);
    expect(ball?.commentary.length).toBeGreaterThan(0);
    expect(updateOne).not.toHaveBeenCalled();

    for (const resolve of resolvers) {
      resolve({
        ok: true,
        json: async () => ({ choices: [{ message: { content: 'A crisp boundary!' } }] }),
      } as Response);
    }
    await new Promise((resolve) => setTimeout(resolve, 30));

    expect(updateOne).toHaveBeenCalledWith(
      { matchId: 'demo', seq: 1 },
      { $set: { commentary: 'A crisp boundary!' } },
    );
    expect(emit).toHaveBeenCalledWith(
      'commentary',
      expect.objectContaining({ seq: 1, commentary: 'A crisp boundary!' }),
    );
  });
});
