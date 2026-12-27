import type { ExtraType } from '../models/Ball';

export interface GeneratedDelivery {
  runsOffBat: number;
  extraRuns: number;
  extraType: ExtraType;
  totalRuns: number;
  wicket: boolean;
  wicketType: string;
  batsman: string;
  bowler: string;
}

export type Outcome =
  | 'dot'
  | 'single'
  | 'double'
  | 'triple'
  | 'four'
  | 'six'
  | 'wicket'
  | 'wide'
  | 'noball';

const OUTCOMES: Array<{ type: Outcome; weight: number }> = [
  { type: 'dot', weight: 24 },
  { type: 'single', weight: 25 },
  { type: 'double', weight: 12 },
  { type: 'triple', weight: 4 },
  { type: 'four', weight: 13 },
  { type: 'six', weight: 8 },
  { type: 'wicket', weight: 5 },
  { type: 'wide', weight: 5 },
  { type: 'noball', weight: 4 },
];

const RUNS_BY_OUTCOME: Record<'dot' | 'single' | 'double' | 'triple' | 'four' | 'six', number> = {
  dot: 0,
  single: 1,
  double: 2,
  triple: 3,
  four: 4,
  six: 6,
};

const WICKET_TYPES = ['caught', 'bowled', 'lbw', 'run out', 'stumped'];

export const SQUADS = {
  batters: [
    'A. Sharma',
    'R. Kohli',
    'S. Yadav',
    'H. Pandya',
    'R. Jadeja',
    'K. Rahul',
    'M. Iyer',
    'D. Karthik',
    'A. Patel',
    'M. Siraj',
    'J. Bumrah',
  ],
  bowlers: ['J. Patel', 'M. Starc', 'P. Cummins', 'A. Zampa', 'G. Maxwell', 'N. Lyon'],
};

export function pickOutcome(random = Math.random()): Outcome {
  const totalWeight = OUTCOMES.reduce((sum, item) => sum + item.weight, 0);
  let threshold = random * totalWeight;
  for (const item of OUTCOMES) {
    threshold -= item.weight;
    if (threshold < 0) return item.type;
  }
  return 'dot';
}

export function isLegalDelivery(extraType: ExtraType): boolean {
  return extraType !== 'wide' && extraType !== 'noball';
}

/** Pure delivery generator; random is injectable for deterministic tests. */
export function generateDelivery(
  batsman: string,
  bowler: string,
  random = Math.random(),
): GeneratedDelivery {
  const outcome = pickOutcome(random);
  const base = { batsman, bowler, wicket: false, wicketType: '' };

  if (outcome === 'wide') {
    return { ...base, runsOffBat: 0, extraRuns: 1, extraType: 'wide', totalRuns: 1 };
  }
  if (outcome === 'noball') {
    const runsOffBat = pickOutcome(random) === 'four' ? 4 : 1;
    return {
      ...base,
      runsOffBat,
      extraRuns: 1,
      extraType: 'noball',
      totalRuns: runsOffBat + 1,
    };
  }
  if (outcome === 'wicket') {
    return {
      ...base,
      runsOffBat: 0,
      extraRuns: 0,
      extraType: 'none',
      totalRuns: 0,
      wicket: true,
      wicketType: WICKET_TYPES[Math.floor(random * WICKET_TYPES.length)],
    };
  }

  const runsOffBat = RUNS_BY_OUTCOME[outcome];
  return {
    ...base,
    runsOffBat,
    extraRuns: 0,
    extraType: 'none',
    totalRuns: runsOffBat,
  };
}

/** Cycles through a squad indefinitely, wrapping at the end. */
export function nextPlayer(current: string, squad: string[], offset = 1): string {
  const index = squad.indexOf(current);
  const start = index >= 0 ? index : 0;
  return squad[(start + offset + squad.length * 10) % squad.length];
}
