import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { DEMO_MATCH } from '../src/database/seed';
import { signToken } from '../src/middleware/auth';
import { BallModel } from '../src/models/Ball';
import { MatchModel } from '../src/models/Match';
import type { AuthUser } from '../src/types';

const app = createApp();
const admin: AuthUser = {
  id: '507f1f77bcf86cd799439011',
  name: 'Admin',
  email: 'admin@krikbuzz.test',
  role: 'admin',
};
const fan: AuthUser = { ...admin, role: 'fan' };

beforeEach(() => {
  vi.spyOn(MatchModel, 'find').mockReturnValue({
    sort: () => ({ lean: () => ({ exec: async () => [DEMO_MATCH] }) }),
  } as never);
  vi.spyOn(MatchModel, 'findOne').mockReturnValue({
    lean: () => ({ exec: async () => DEMO_MATCH }),
    exec: async () => DEMO_MATCH,
  } as never);
  vi.spyOn(BallModel, 'find').mockReturnValue({
    sort: () => ({ lean: () => [] }),
  } as never);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Match REST contract', () => {
  it('exposes health and match list/detail in client shape', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body).toEqual({ status: 'ok' });

    const list = await request(app).get('/api/matches');
    expect(list.status).toBe(200);
    expect(list.body.matches[0]).toMatchObject({
      matchId: 'demo',
      teams: ['India', 'Australia'],
      currentBatsman: 'A. Sharma',
    });

    const detail = await request(app).get('/api/matches/demo');
    expect(detail.status).toBe(200);
    expect(detail.body.matchId).toBe('demo');
  });

  it('returns ball replay since a sequence number and clamps negative since to 0', async () => {
    const response = await request(app).get('/api/matches/demo/balls?since=5');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ balls: [] });

    const negative = await request(app).get('/api/matches/demo/balls?since=-10');
    expect(negative.status).toBe(200);
    expect(BallModel.find).toHaveBeenLastCalledWith({ matchId: 'demo', seq: { $gt: 0 } });
  });

  it('restricts manual simulation to admins', async () => {
    const noAuth = await request(app).post('/api/matches/demo/simulate');
    expect(noAuth.status).toBe(401);

    const fanAttempt = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${signToken(fan)}`);
    expect(fanAttempt.status).toBe(403);
  });
});
