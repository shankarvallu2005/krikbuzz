import type { BallPayload } from '../types';

export interface MatchResultSummary {
  winner: string;
  result: string;
  margin: string;
  winType: 'wickets' | 'runs' | 'tie';
}

export interface PlayerOfTheMatch {
  name: string;
  reason: string;
  runs: number;
  wickets: number;
}

/**
 * Computes the official match winner and margin strictly from final innings totals.
 */
export function computeMatchResult(params: {
  innings1TeamName: string;
  innings1Runs: number;
  innings2TeamName: string;
  innings2Runs: number;
  innings2Wickets: number;
}): MatchResultSummary {
  const { innings1TeamName, innings1Runs, innings2TeamName, innings2Runs, innings2Wickets } =
    params;

  if (innings2Runs > innings1Runs) {
    const wicketsLeft = Math.max(0, 10 - innings2Wickets);
    const margin = `${wicketsLeft} wicket${wicketsLeft === 1 ? '' : 's'}`;
    return {
      winner: innings2TeamName,
      result: `${innings2TeamName} won by ${margin}`,
      margin,
      winType: 'wickets',
    };
  }

  if (innings1Runs > innings2Runs) {
    const runDiff = innings1Runs - innings2Runs;
    const margin = `${runDiff} run${runDiff === 1 ? '' : 's'}`;
    return {
      winner: innings1TeamName,
      result: `${innings1TeamName} won by ${margin}`,
      margin,
      winType: 'runs',
    };
  }

  return {
    winner: 'Tie',
    result: 'Match Tied',
    margin: 'Tie',
    winType: 'tie',
  };
}

/**
 * Selects Player of the Match purely from persisted ball-by-ball statistics.
 */
export function computePlayerOfTheMatch(balls: BallPayload[]): PlayerOfTheMatch | null {
  if (balls.length === 0) return null;

  const stats = new Map<
    string,
    { runs: number; ballsFaced: number; wickets: number; runsConceded: number; legalBowled: number }
  >();

  for (const ball of balls) {
    const bat = stats.get(ball.batsman) ?? {
      runs: 0,
      ballsFaced: 0,
      wickets: 0,
      runsConceded: 0,
      legalBowled: 0,
    };
    bat.runs += ball.runsOffBat;
    if (ball.extraType !== 'wide') bat.ballsFaced += 1;
    stats.set(ball.batsman, bat);

    const bowl = stats.get(ball.bowler) ?? {
      runs: 0,
      ballsFaced: 0,
      wickets: 0,
      runsConceded: 0,
      legalBowled: 0,
    };
    bowl.runsConceded += ball.totalRuns;
    if (ball.wicket) bowl.wickets += 1;
    if (ball.legalBall) bowl.legalBowled += 1;
    stats.set(ball.bowler, bowl);
  }

  let bestName = '';
  let bestScore = -1;
  let bestStats = { runs: 0, ballsFaced: 0, wickets: 0, runsConceded: 0, legalBowled: 0 };

  for (const [name, s] of stats.entries()) {
    const srBonus = s.ballsFaced >= 10 && (s.runs / s.ballsFaced) * 100 >= 140 ? 15 : 0;
    const econBonus =
      s.legalBowled >= 12 && (s.runsConceded / s.legalBowled) * 6 <= 7.5 ? 12 : 0;
    const points = s.runs + s.wickets * 24 + srBonus + econBonus;
    if (points > bestScore) {
      bestScore = points;
      bestName = name;
      bestStats = s;
    }
  }

  if (!bestName) return null;

  const parts: string[] = [];
  if (bestStats.runs > 0) parts.push(`${bestStats.runs} (${bestStats.ballsFaced})`);
  if (bestStats.wickets > 0) parts.push(`${bestStats.wickets}/${bestStats.runsConceded}`);

  return {
    name: bestName,
    reason: parts.join(' & ') || 'Match impact',
    runs: bestStats.runs,
    wickets: bestStats.wickets,
  };
}
