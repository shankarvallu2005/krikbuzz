import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { CATALOG_MATCHES } from '../src/data/catalogGenerator';
import { PLAYERS } from '../src/data/players';
import { TEAMS } from '../src/data/teams';
import { TOURNAMENTS } from '../src/data/tournaments';

const app = createApp();

describe('Final QA Audit — Integrity & Security', () => {
  it('has zero duplicate teams and zero duplicate player IDs/names per team', () => {
    const teamShorts = TEAMS.map((t) => t.shortName);
    const teamNames = TEAMS.map((t) => t.name.toLowerCase());
    expect(new Set(teamShorts).size).toBe(teamShorts.length);
    expect(new Set(teamNames).size).toBe(teamNames.length);

    const playerIds = PLAYERS.map((p) => p.id);
    expect(new Set(playerIds).size).toBe(playerIds.length);

    const teamPlayerPairs = PLAYERS.map((p) => `${p.teamShort}:${p.name.toLowerCase()}`);
    expect(new Set(teamPlayerPairs).size).toBe(teamPlayerPairs.length);
  });

  it('contains zero IPL or domestic franchise content in catalog data', () => {
    const forbidden = /\b(IPL|BBL|PSL|SA20|ILT20|CPL)\b/i;
    for (const t of TOURNAMENTS) {
      expect(t.name).not.toMatch(forbidden);
      expect(t.id).not.toMatch(/ipl/i);
    }
    for (const m of CATALOG_MATCHES) {
      expect(m.tournamentName).not.toMatch(forbidden);
    }
    for (const team of TEAMS) {
      expect(team.isNational).toBe(true);
    }
  });

  it('sets Helmet security headers and handles unknown routes cleanly with 404', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.headers['x-content-type-options']).toBe('nosniff');

    const missing = await request(app).get('/api/does-not-exist');
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ error: 'Route not found' });
  });

  it('sanitizes MongoDB operator injection keys and script tags without crashing', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: { $ne: '' },
        password: '<script>alert(1)</script>bad',
      });
    expect([400, 401]).toContain(res.status);
  });
});
