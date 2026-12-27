import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';

const app = createApp();

describe('International Cricket Platform Catalog API', () => {
  it('serves overview counts for international-only cricket', async () => {
    const res = await request(app).get('/api/catalog/overview');
    expect(res.status).toBe(200);
    expect(res.body.counts.teams).toBe(17);
    expect(res.body.counts.players).toBeGreaterThanOrEqual(200);
    expect(res.body.counts.stadiums).toBeGreaterThanOrEqual(20);
    expect(res.body.counts.completedMatches).toBeGreaterThanOrEqual(50);
    expect(res.body.counts.liveMatches).toBeGreaterThanOrEqual(5);
    expect(res.body.counts.upcomingMatches).toBeGreaterThanOrEqual(10);
    expect(res.body.counts.tournaments).toBe(9);
  });

  it('serves completed match list and full scorecard detail without colliding with /api/matches/:id', async () => {
    const list = await request(app).get('/api/matches/catalog?status=completed');
    expect(list.status).toBe(200);
    expect(list.body.total).toBeGreaterThanOrEqual(50);

    const firstId = list.body.matches[0].id as string;
    const detail = await request(app).get(`/api/matches/catalog/${firstId}`);
    expect(detail.status).toBe(200);
    expect(detail.body.innings).toHaveLength(2);
    expect(detail.body.innings[0].batting.length).toBeGreaterThan(0);
    expect(detail.body.innings[0].bowling.length).toBeGreaterThan(0);
    expect(detail.body.innings[0].partnerships.length).toBeGreaterThan(0);
    expect(detail.body.innings[0].fallOfWickets.length).toBeGreaterThan(0);
    expect(detail.body.playerOfTheMatch).toBeTruthy();
    expect(detail.body.toss).toBeTruthy();
  });

  it('serves international teams, players, tournaments, rankings, and news with zero IPL', async () => {
    const [teams, players, tournaments, rankings, news] = await Promise.all([
      request(app).get('/api/teams'),
      request(app).get('/api/players'),
      request(app).get('/api/tournaments'),
      request(app).get('/api/rankings'),
      request(app).get('/api/news'),
    ]);
    expect(teams.status).toBe(200);
    expect(teams.body.teams.every((t: { isNational: boolean }) => t.isNational)).toBe(true);
    expect(players.status).toBe(200);
    expect(players.body.total).toBeGreaterThanOrEqual(200);
    expect(tournaments.status).toBe(200);
    expect(tournaments.body.tournaments.length).toBe(9);
    expect(rankings.status).toBe(200);
    expect(rankings.body.t20i.teams.length).toBeGreaterThanOrEqual(10);
    expect(news.status).toBe(200);
    expect(news.body.articles.length).toBeGreaterThan(0);
  });
});
