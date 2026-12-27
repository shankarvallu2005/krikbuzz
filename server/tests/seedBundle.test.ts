import { describe, expect, it } from 'vitest';
import { auditCatalogMatches } from '../src/data/matchValidator';
import { buildSeedBundle } from '../src/scripts/seedData';

describe('International-only seed bundle integrity', () => {
  it('contains only international teams, venues, tournaments, and validated matches', () => {
    const bundle = buildSeedBundle();

    expect(bundle.internationalTeams).toHaveLength(17);
    expect(bundle.franchiseTeams).toHaveLength(0);
    expect(bundle.teams.every((t) => t.isNational)).toBe(true);
    expect(bundle.players.length).toBeGreaterThanOrEqual(200);
    expect(bundle.stadiums.length).toBeGreaterThanOrEqual(20);
    expect(bundle.completedMatches).toHaveLength(100);
    expect(bundle.upcomingMatches).toHaveLength(10);
    expect(bundle.liveMatches).toHaveLength(5);

    const { invalidCount } = auditCatalogMatches(bundle.matches, false);
    expect(invalidCount).toBe(0);

    const requiredTournaments = [
      'wtc-2027',
      'champions-trophy',
      'icc-wc',
      'icc-t20-wc',
      'asia-cup',
      'bilateral-test',
      'bilateral-odi',
      'bilateral-t20i',
      'tri-series',
    ];
    for (const id of requiredTournaments) {
      expect(bundle.tournaments.some((t) => t.id === id)).toBe(true);
    }
    expect(bundle.tournaments.some((t) => t.id.includes('ipl'))).toBe(false);
  });
});
