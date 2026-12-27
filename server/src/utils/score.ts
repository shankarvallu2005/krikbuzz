export type RunBucket = '0-5' | '6-10' | '11+';

export const BUCKETS: RunBucket[] = ['0-5', '6-10', '11+'];

export interface ScoreAfter {
  runs: number;
  wickets: number;
  overs: string;
  runRate: number;
}

/** Computes scorecard values from legal balls only. */
export function scoreAtLegalBalls(runs: number, wickets: number, legalBalls: number): ScoreAfter {
  return {
    runs,
    wickets,
    overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
    runRate: legalBalls === 0 ? 0 : Number(((runs / legalBalls) * 6).toFixed(2)),
  };
}

export function bucketForRuns(runs: number): RunBucket {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

export function isAdjacentBucket(predicted: RunBucket, actual: RunBucket): boolean {
  return Math.abs(BUCKETS.indexOf(predicted) - BUCKETS.indexOf(actual)) === 1;
}
