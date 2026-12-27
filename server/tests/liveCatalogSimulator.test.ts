import { describe, expect, it } from 'vitest';
import { CATALOG_MATCHES } from '../src/data/catalogGenerator';
import {
  countLegalBallTokens,
  generateCompletedOverBalls,
  getFormatSquad,
  tickLiveCatalogMatch,
} from '../src/data/liveCatalogSimulator';

describe('Real-time Live Catalog Simulator', () => {
  it('assigns distinct series names to live matches and excludes Test specialists from T20I', () => {
    const live = CATALOG_MATCHES.filter((m) => m.status === 'live');
    const uniqueSeries = new Set(live.map((m) => m.tournamentName));
    expect(uniqueSeries.size).toBe(live.length);

    const ausT20 = getFormatSquad('AUS', 'T20');
    expect(ausT20.some((p) => p.name === 'Marnus Labuschagne')).toBe(false);
    expect(ausT20.some((p) => p.name === 'Travis Head')).toBe(true);
    expect(ausT20.some((p) => p.name === 'Mitchell Marsh')).toBe(true);
    expect(ausT20.some((p) => p.name === 'Glenn Maxwell')).toBe(true);
  });

  it('always generates completed overs with exactly 6 legal deliveries', () => {
    let seed = 12345;
    const rng = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 30; i += 1) {
      const over = generateCompletedOverBalls(rng, false);
      expect(countLegalBallTokens(over)).toBe(6);
    }
    for (const m of CATALOG_MATCHES.filter((x) => x.status === 'live')) {
      expect(countLegalBallTokens(m.liveDetail?.lastOverBalls ?? [])).toBe(6);
    }
  });

  it('handles wd/nb without incrementing legalBalls and updates CRR/RRR accurately', () => {
    const sample = structuredClone(
      CATALOG_MATCHES.find((m) => m.status === 'live' && m.liveDetail?.innings === 2 && m.format === 'T20')!,
    );
    const startRuns = sample.liveDetail!.runs;
    const startLegal = sample.liveDetail!.legalBalls;

    // Force a wide delivery (r = 0.92 -> wd in T20 weights)
    tickLiveCatalogMatch(sample, () => 0.92);
    expect(sample.liveDetail!.runs).toBe(startRuns + 1);
    expect(sample.liveDetail!.legalBalls).toBe(startLegal);
    expect(sample.liveDetail!.lastBallToken).toBe('wd');

    // Force a single delivery (r = 0.40 -> 1)
    tickLiveCatalogMatch(sample, () => 0.40);
    expect(sample.liveDetail!.runs).toBe(startRuns + 2);
    expect(sample.liveDetail!.legalBalls).toBe(startLegal + 1);
    const expectedCrr = Number(((sample.liveDetail!.runs * 6) / sample.liveDetail!.legalBalls).toFixed(2));
    expect(sample.liveDetail!.currentRR).toBe(expectedCrr);
  });

  it('transitions 1st innings -> Innings Break -> 2nd innings chase -> completed with winning result', () => {
    const sample = structuredClone(
      CATALOG_MATCHES.find((m) => m.status === 'live' && m.liveDetail?.innings === 1 && m.format === 'T20')!,
    );
    sample.liveDetail!.legalBalls = 119; // 19.5 overs
    sample.liveDetail!.currentOverBalls = ['1', '0', '4', '1', '0'];

    // Force legal dot ball -> completes 20.0 overs -> enters INNINGS BREAK
    tickLiveCatalogMatch(sample, () => 0.1);
    expect(sample.status).toBe('live');
    expect(sample.liveDetail!.inningsBreakEndsAt).toBeTruthy();
    expect(sample.statusLine).toMatch(/Innings Break/i);
    expect(sample.target).toBeGreaterThan(0);

    // Advance past innings break -> transitions to 2nd innings chase
    sample.liveDetail!.inningsBreakEndsAt = new Date(Date.now() - 1000).toISOString();
    tickLiveCatalogMatch(sample, () => 0.1);
    expect(sample.liveDetail!.innings).toBe(2);
    expect(sample.liveDetail!.legalBalls).toBe(0);

    // Put chase 1 run from target and hit a 4 -> completes match
    sample.liveDetail!.runs = sample.target! - 1;
    tickLiveCatalogMatch(sample, () => 0.75); // four
    expect(sample.status).toBe('completed');
    expect(sample.winner).toBe(sample.teamBName);
    expect(sample.result).toMatch(/won by \d+ wicket/i);
    expect(sample.commentary[0].text).toMatch(/FOUR!/);
  });

  it('tracks maiden overs and generates exact Wd over labels', () => {
    const sample = structuredClone(
      CATALOG_MATCHES.find((m) => m.status === 'live' && m.liveDetail?.innings === 1 && m.format === 'T20')!,
    );
    sample.liveDetail!.legalBalls = 6; // start of over 2
    sample.liveDetail!.currentOverBalls = [];
    sample.liveDetail!.currentOverRuns = 0;

    // Wide on ball 0 of over 2
    tickLiveCatalogMatch(sample, () => 0.92);
    expect(sample.commentary[0].overLabel).toMatch(/Wd$/);

    // Maiden over test on over 3
    sample.liveDetail!.legalBalls = 17; // 2.5
    sample.liveDetail!.currentOverRuns = 0;
    sample.liveDetail!.currentOverBalls = ['0', '0', '0', '0', '0'];
    const bowlerName = sample.liveDetail!.bowler;
    tickLiveCatalogMatch(sample, () => 0.05); // dot ball completes maiden
    const inn = sample.innings.find((i) => i.innings === 1)!;
    const bowlerRow = inn.bowling.find((w) => w.name === bowlerName)!;
    expect(bowlerRow.maidens).toBeGreaterThanOrEqual(1);
  });
});
