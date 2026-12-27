import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { signToken } from '../src/middleware/auth';
import { DEMO_MATCH } from '../src/database/seed';
import { BallModel } from '../src/models/Ball';
import { MatchModel } from '../src/models/Match';
import { PredictionModel } from '../src/models/Prediction';
import { getPendingPredictions, type LeaderboardEntry } from '../src/repositories/predictionRepository';
import { scorePredictionsForOver, submitPrediction } from '../src/services/predictionService';
import { socketRegistry } from '../src/socket/registry';
import type { AuthUser } from '../src/types';

const repo = vi.hoisted(() => ({
  createPrediction: vi.fn(),
  getExistingPrediction: vi.fn(),
  getPendingPredictions: vi.fn(),
  savePrediction: vi.fn(),
  getLeaderboard: vi.fn(),
}));

vi.mock('../src/repositories/predictionRepository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/repositories/predictionRepository')>()),
  createPrediction: repo.createPrediction,
  getExistingPrediction: repo.getExistingPrediction,
  getPendingPredictions: repo.getPendingPredictions,
  savePrediction: repo.savePrediction,
  getLeaderboard: repo.getLeaderboard,
}));

const user: AuthUser = {
  id: '507f1f77bcf86cd799439011',
  name: 'Match Fan',
  email: 'fan@example.com',
  role: 'fan',
};

function mockMatch(legalBalls = 3, matchExists = true) {
  const match = {
    ...structuredClone(DEMO_MATCH),
    innings: [{ ...structuredClone(DEMO_MATCH.innings[0]), legalBalls }],
  };
  vi.spyOn(MatchModel, 'findOne').mockReturnValue({ exec: async () => (matchExists ? match : null) } as never);
  vi.spyOn(MatchModel, 'exists').mockResolvedValue(matchExists ? { _id: 'id' } : null);
  return match;
}

beforeEach(() => {
  Object.values(repo).forEach((fn) => fn.mockReset());
  repo.getExistingPrediction.mockResolvedValue(null);
  repo.getPendingPredictions.mockResolvedValue([]);
  repo.getLeaderboard.mockResolvedValue([]);
  vi.spyOn(BallModel, 'exists').mockResolvedValue(null);
});

afterEach(() => {
  vi.restoreAllMocks();
  socketRegistry.io = undefined;
});

describe('Prediction locking', () => {
  it('accepts a prediction for a future over and emits the event', async () => {
    mockMatch(3);
    const emit = vi.fn();
    socketRegistry.io = { to: () => ({ emit }) } as never;
    repo.createPrediction.mockImplementation(async (data) => ({ _id: 'pred-1', ...data, status: 'pending' }));

    const result = await submitPrediction('demo', user, { innings: 1, over: 2, bucket: '6-10' });
    expect(result).toMatchObject({ innings: 1, over: 2, bucket: '6-10', status: 'pending' });
    expect(emit).toHaveBeenCalledWith('prediction', expect.objectContaining({ bucket: '6-10' }));
  });

  it('locks the current over and any over with a stored delivery', async () => {
    mockMatch(3); // current over is 0
    await expect(
      submitPrediction('demo', user, { innings: 1, over: 0, bucket: '0-5' }),
    ).rejects.toMatchObject({ status: 409 });

    vi.spyOn(BallModel, 'exists').mockResolvedValue({ _id: 'ball' });
    await expect(
      submitPrediction('demo', user, { innings: 1, over: 4, bucket: '0-5' }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('rejects duplicate predictions and wrong innings', async () => {
    mockMatch(3);
    repo.getExistingPrediction.mockResolvedValue({ _id: 'existing' });
    await expect(
      submitPrediction('demo', user, { innings: 1, over: 2, bucket: '0-5' }),
    ).rejects.toMatchObject({ status: 409 });

    repo.getExistingPrediction.mockResolvedValue(null);
    await expect(
      submitPrediction('demo', user, { innings: 2, over: 2, bucket: '0-5' }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('scopes BallModel.exists lock check to current demo loop (seq > loopStartSeq)', async () => {
    const match = {
      ...structuredClone(DEMO_MATCH),
      loopStartSeq: 240,
      innings: [{ ...structuredClone(DEMO_MATCH.innings[0]), legalBalls: 3 }],
    };
    vi.spyOn(MatchModel, 'findOne').mockReturnValue({ exec: async () => match } as never);
    const existsSpy = vi.spyOn(BallModel, 'exists').mockResolvedValue(null);
    repo.createPrediction.mockImplementation(async (data) => ({ _id: 'pred-loop', ...data, status: 'pending' }));

    await submitPrediction('demo', user, { innings: 1, over: 5, bucket: '6-10' });
    expect(existsSpy).toHaveBeenCalledWith({
      matchId: 'demo',
      innings: 1,
      over: 5,
      seq: { $gt: 240 },
    });
  });
});

describe('Prediction scoring', () => {
  it('awards 10 for exact bucket, 3 for adjacent, 0 otherwise, and publishes leaderboard', async () => {
    const exact = { bucket: '11+', status: 'pending', save: vi.fn() };
    const adjacent = { bucket: '6-10', status: 'pending', save: vi.fn() };
    const far = { bucket: '0-5', status: 'pending', save: vi.fn() };
    repo.getPendingPredictions.mockResolvedValue([exact, adjacent, far]);
    vi.spyOn(BallModel, 'find').mockReturnValue({ exec: async () => [{ totalRuns: 13 }, { totalRuns: 0 }] } as never);
    const emit = vi.fn();
    socketRegistry.io = { to: () => ({ emit }) } as never;
    const leaderboard: LeaderboardEntry[] = [{ userId: user.id, username: user.name, score: 13, predictions: 1 }];
    repo.getLeaderboard.mockResolvedValue(leaderboard);

    await scorePredictionsForOver('demo', 1, 1);

    expect(exact).toMatchObject({ status: 'scored', points: 10, actualRuns: 13 });
    expect(adjacent).toMatchObject({ status: 'scored', points: 3, actualRuns: 13 });
    expect(far).toMatchObject({ status: 'scored', points: 0, actualRuns: 13 });
    expect(repo.savePrediction).toHaveBeenCalledTimes(3);
    expect(emit).toHaveBeenCalledWith('leaderboard', leaderboard);
  });
});

describe('Prediction API contract', () => {
  const app = createApp();

  it('requires authentication and validates bucket values', async () => {
    const noAuth = await request(app)
      .post('/api/matches/demo/predictions')
      .send({ innings: 1, over: 2, bucket: '6-10' });
    expect(noAuth.status).toBe(401);

    const badBucket = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${signToken(user)}`)
      .send({ innings: 1, over: 2, bucket: '15+' });
    expect(badBucket.status).toBe(400);
  });

  it('returns { leaderboard } or 404 for unknown matches', async () => {
    mockMatch(3, true);
    repo.getLeaderboard.mockResolvedValue([{ userId: user.id, username: user.name, score: 10, predictions: 1 }]);
    const ok = await request(app).get('/api/matches/demo/leaderboard');
    expect(ok.status).toBe(200);
    expect(ok.body.leaderboard[0]).toMatchObject({ username: user.name, score: 10 });

    mockMatch(3, false);
    const missing = await request(app).get('/api/matches/unknown/leaderboard');
    expect(missing.status).toBe(404);
  });
});

describe('Leaderboard repository aggregation', () => {
  it('filters scored predictions and sorts by points descending', async () => {
    const { getLeaderboard: realGetLeaderboard } =
      await vi.importActual<typeof import('../src/repositories/predictionRepository')>(
        '../src/repositories/predictionRepository',
      );
    const aggregate = vi
      .spyOn(PredictionModel, 'aggregate')
      .mockResolvedValue([{ _id: user.id, username: user.name, score: 20, predictions: 2 }]);
    const rows = await realGetLeaderboard('demo');
    expect(rows).toEqual([{ userId: user.id, username: user.name, score: 20, predictions: 2 }]);
    expect(aggregate.mock.calls[0][0]).toEqual(
      expect.arrayContaining([{ $match: { matchId: 'demo', status: 'scored' } }]),
    );
    expect(getPendingPredictions).not.toHaveBeenCalled();
  });
});
