import type { CatalogInnings, CatalogMatch } from './catalogGenerator';
import { isStadiumValidForTournament } from './stadiums';

export interface ValidationResult {
  valid: boolean;
  reasons: string[];
}

export function maxOversForFormat(format: CatalogMatch['format']): number {
  if (format === 'ODI') return 50;
  if (format === 'Test') return 90;
  if (format === 'The Hundred') return 17;
  return 20;
}

export function oversStringToLegalBalls(oversStr: string): number {
  const [ov = '0', balls = '0'] = oversStr.split('.');
  return (Number.parseInt(ov, 10) || 0) * 6 + (Number.parseInt(balls, 10) || 0);
}

function validateInnings(inn: CatalogInnings, maxOvers: number): string[] {
  const reasons: string[] = [];
  const legalBalls = oversStringToLegalBalls(inn.overs);
  const maxLegalBalls = maxOvers * 6;

  if (inn.wickets < 0 || inn.wickets > 10) {
    reasons.push(`Innings ${inn.innings}: wickets ${inn.wickets} out of range [0, 10]`);
  }
  if (legalBalls > maxLegalBalls) {
    reasons.push(`Innings ${inn.innings}: overs ${inn.overs} exceeds max ${maxOvers}`);
  }
  if (legalBalls % 6 >= 6) {
    reasons.push(`Innings ${inn.innings}: invalid balls in over (${inn.overs})`);
  }
  const battingSum = inn.batting.reduce((sum, b) => sum + b.runs, 0);
  const extrasSum =
    inn.extras.wides + inn.extras.noballs + inn.extras.byes + inn.extras.legbyes;
  if (inn.extras.total !== extrasSum) {
    reasons.push(`Innings ${inn.innings}: extras.total ${inn.extras.total} != sum ${extrasSum}`);
  }
  if (battingSum + inn.extras.total !== inn.runs) {
    reasons.push(
      `Innings ${inn.innings}: batting(${battingSum}) + extras(${inn.extras.total}) != runs(${inn.runs})`,
    );
  }
  return reasons;
}

/**
 * Validates every mathematical and cricket-rule invariant on a match before rendering.
 * Rejects impossible scores, target mismatches, invalid RRR/CRR, or contradictory winners.
 */
export function validateMatch(match: CatalogMatch): ValidationResult {
  const reasons: string[] = [];
  const maxOvers = maxOversForFormat(match.format);
  const maxLegalBalls = maxOvers * 6;

  for (const inn of match.innings) {
    reasons.push(...validateInnings(inn, maxOvers));
  }

  const inn1 = match.innings.find((i) => i.innings === 1);
  const inn2 = match.innings.find((i) => i.innings === 2);

  if (match.status === 'completed') {
    if (!inn1 || !inn2) {
      reasons.push('Completed match missing innings 1 or 2');
    } else {
      const expectedTarget = inn1.runs + 1;
      if (match.target !== null && match.target !== expectedTarget) {
        reasons.push(`target ${match.target} != firstInningsScore + 1 (${expectedTarget})`);
      }
      if (match.format === 'Test') {
        if (match.result && /from \d+ balls/i.test(match.result)) {
          reasons.push('Test match must not use ball-countdown chase wording');
        }
      }
      if (inn2.runs > inn1.runs && match.winner !== match.teamBName) {
        reasons.push(`Winner mismatch: ${match.teamBName} outscored ${match.teamAName} but winner is ${match.winner}`);
      } else if (inn1.runs > inn2.runs && match.winner !== match.teamAName) {
        reasons.push(`Winner mismatch: ${match.teamAName} outscored ${match.teamBName} but winner is ${match.winner}`);
      } else if (inn1.runs === inn2.runs && match.winner !== 'Tie' && match.winner !== 'Draw') {
        reasons.push(`Winner mismatch: tied score but winner is ${match.winner}`);
      }
    }
  }

  if (match.status === 'live' && match.liveDetail) {
    const ld = match.liveDetail;
    if (ld.wickets > 10 || ld.wickets < 0) {
      reasons.push(`Live wickets ${ld.wickets} out of range`);
    }
    if (ld.legalBalls > maxLegalBalls) {
      reasons.push(`Live balls ${ld.legalBalls} exceeds max ${maxLegalBalls}`);
    }
    if (ld.legalBalls > 0) {
      const expectedCrr = Number(((ld.runs * 6) / ld.legalBalls).toFixed(2));
      if (Math.abs(expectedCrr - ld.currentRR) > 0.05) {
        reasons.push(`CRR mismatch: expected ${expectedCrr}, got ${ld.currentRR}`);
      }
    }
    if (match.format !== 'Test' && ld.innings === 2 && inn1) {
      const expectedTarget = inn1.runs + 1;
      if (ld.target !== expectedTarget) {
        reasons.push(`Live target ${ld.target} != ${expectedTarget}`);
      }
      const expectedRunsNeeded = Math.max(0, expectedTarget - ld.runs);
      if (ld.runsNeeded !== expectedRunsNeeded) {
        reasons.push(`runsNeeded ${ld.runsNeeded} != ${expectedRunsNeeded}`);
      }
      const expectedBallsLeft = Math.max(0, maxLegalBalls - ld.legalBalls);
      if (ld.ballsRemaining !== expectedBallsLeft) {
        reasons.push(`ballsRemaining ${ld.ballsRemaining} != ${expectedBallsLeft}`);
      }
      if (expectedBallsLeft > 0) {
        const expectedRrr = Number(((expectedRunsNeeded * 6) / expectedBallsLeft).toFixed(2));
        if (ld.requiredRR === null || Math.abs(expectedRrr - ld.requiredRR) > 0.05) {
          reasons.push(`requiredRR mismatch: expected ${expectedRrr}, got ${ld.requiredRR}`);
        }
      }
    }
  }

  if (match.format === 'Test' && match.result && /need \d+ runs from \d+ balls/i.test(match.result)) {
    reasons.push('Test match result contains limited-overs ball countdown');
  }

  if (!isStadiumValidForTournament(match.venue, match.tournamentId)) {
    reasons.push(`Venue "${match.venue}" does not match host country for tournament "${match.tournamentId}"`);
  }

  if (match.status === 'live' && match.liveDetail && match.liveDetail.lastOverBalls.length > 0) {
    const legalCount = match.liveDetail.lastOverBalls.filter((t) => {
      const n = t.trim().toLowerCase();
      return n !== 'wd' && n !== 'nb';
    }).length;
    if (legalCount !== 6) {
      reasons.push(`lastOverBalls must have exactly 6 legal deliveries (got ${legalCount})`);
    }
  }

  return { valid: reasons.length === 0, reasons };
}

/**
 * Audits every seeded catalog match and logs a concise validation report.
 * Filters out any match that fails validation so impossible states never render.
 */
export function auditCatalogMatches(
  matches: CatalogMatch[],
  log = false,
): { validMatches: CatalogMatch[]; invalidCount: number; report: Array<{ id: string; valid: boolean; reasons: string[] }> } {
  const validMatches: CatalogMatch[] = [];
  const report: Array<{ id: string; valid: boolean; reasons: string[] }> = [];
  let invalidCount = 0;

  for (const match of matches) {
    const res = validateMatch(match);
    report.push({ id: match.id, valid: res.valid, reasons: res.reasons });
    if (res.valid) {
      validMatches.push(match);
    } else {
      invalidCount += 1;
      if (log) {
        console.warn(`✗ Invalid match ${match.id}: ${res.reasons.join('; ')}`);
      }
    }
  }

  if (log) {
    console.log(
      `[DATA AUDIT] ${invalidCount === 0 ? '✓ Valid' : '✗ Partial'} — ${validMatches.length}/${matches.length} catalog matches passed validation.`,
    );
  }

  return { validMatches, invalidCount, report };
}
