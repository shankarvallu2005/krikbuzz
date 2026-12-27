import { describe, expect, it } from 'vitest';
import { CATALOG_MATCHES, getRankings } from '../src/data/catalogGenerator';
import { auditCatalogMatches, validateMatch } from '../src/data/matchValidator';
import { PLAYERS } from '../src/data/players';
import { SIMULATED_SEASON_DATE, TOURNAMENTS } from '../src/data/tournaments';

describe('Match validator & simulated season consistency', () => {
  it('validates 100% of seeded catalog matches with zero invalid entries', () => {
    const { invalidCount, validMatches } = auditCatalogMatches(CATALOG_MATCHES, false);
    expect(invalidCount).toBe(0);
    expect(validMatches.length).toBeGreaterThanOrEqual(75);
  });

  it('rejects impossible states (target mismatch, wickets > 10, wrong winner, Test ball countdown)', () => {
    const sample = CATALOG_MATCHES.find((m) => m.status === 'completed')!;
    expect(validateMatch(sample).valid).toBe(true);

    const badTarget = { ...sample, target: (sample.target ?? 0) + 5 };
    expect(validateMatch(badTarget).valid).toBe(false);

    const badWickets = {
      ...sample,
      innings: sample.innings.map((inn, i) => (i === 0 ? { ...inn, wickets: 11 } : inn)),
    };
    expect(validateMatch(badWickets).valid).toBe(false);

    const badWinner = { ...sample, winner: 'Invalid Team' };
    expect(validateMatch(badWinner).valid).toBe(false);

    const badTest = {
      ...sample,
      format: 'Test' as const,
      result: 'India need 30 runs from 15 balls',
    };
    expect(validateMatch(badTest).valid).toBe(false);
  });

  it('keeps simulated season calendar consistent around April 2027', () => {
    const anchor = SIMULATED_SEASON_DATE.getTime();
    for (const match of CATALOG_MATCHES) {
      const ts = new Date(match.date).getTime();
      if (match.status === 'completed') expect(ts).toBeLessThan(anchor);
      if (match.status === 'upcoming') {
        expect(ts).toBeGreaterThan(anchor);
        expect(match.teamAScore).toBe('Scheduled');
        expect(match.statusLine).not.toMatch(/April 2027 schedule/i);
      }
    }
    expect(TOURNAMENTS.some((t) => t.id === 'wtc-2027' && t.status === 'Live')).toBe(true);
    expect(TOURNAMENTS.some((t) => t.id === 'asia-cup' && t.status === 'Upcoming')).toBe(true);
    expect(TOURNAMENTS.some((t) => t.id === 'champions-trophy' && t.status === 'Completed')).toBe(true);
    expect(TOURNAMENTS.some((t) => t.id.includes('ipl'))).toBe(false);
  });

  it('keeps rankings strictly role-accurate and live matches independent', () => {
    const rankings = getRankings().t20i;
    const byId = new Map(PLAYERS.map((p) => [p.id, p]));
    for (const b of rankings.batters) {
      const role = byId.get(b.id)?.role;
      expect(role === 'Batter' || role === 'Wicketkeeper').toBe(true);
    }
    for (const w of rankings.bowlers) {
      expect(byId.get(w.id)?.role).toBe('Bowler');
    }

    const live = CATALOG_MATCHES.filter((m) => m.status === 'live');
    const signatures = new Set(
      live.map((m) => `${m.liveDetail?.runs}-${m.liveDetail?.legalBalls}-${m.liveDetail?.lastOverBalls.join(',')}`),
    );
    expect(signatures.size).toBe(live.length);
  });
});
