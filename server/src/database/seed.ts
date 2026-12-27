import { MatchModel } from '../models/Match';

export const DEMO_MATCH = {
  matchId: 'demo',
  title: 'India vs Australia · T20 Live',
  format: 'T20',
  status: 'live' as const,
  lifecycleState: 'LIVE' as const,
  venue: 'Wankhede Stadium, Mumbai',
  teamA: { name: 'India', shortName: 'IND' },
  teamB: { name: 'Australia', shortName: 'AUS' },
  currentInnings: 1,
  innings: [
    {
      innings: 1,
      battingTeam: 'IND',
      bowlingTeam: 'AUS',
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: 0,
      ballsInCurrentOver: 0,
      isComplete: false,
    },
  ],
  currentBatsman: 'A. Sharma',
  nonStriker: 'R. Kohli',
  currentBowler: 'M. Starc',
  freeHit: false,
  inningsBreakEndsAt: null,
  winner: null,
  result: null,
  playerOfTheMatch: null,
  completedAt: null,
  maxOvers: 20,
};

export const UPCOMING_MATCH = {
  matchId: 'eng-sa-t20',
  title: 'England vs South Africa · T20',
  format: 'T20',
  status: 'upcoming' as const,
  lifecycleState: 'UPCOMING' as const,
  venue: "Lord's Cricket Ground, London",
  teamA: { name: 'England', shortName: 'ENG' },
  teamB: { name: 'South Africa', shortName: 'SA' },
  currentInnings: 1,
  innings: [
    {
      innings: 1,
      battingTeam: 'ENG',
      bowlingTeam: 'SA',
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: 0,
      ballsInCurrentOver: 0,
      isComplete: false,
    },
  ],
  currentBatsman: 'J. Buttler',
  nonStriker: 'P. Salt',
  currentBowler: 'K. Rabada',
  freeHit: false,
  inningsBreakEndsAt: null,
  winner: null,
  result: null,
  playerOfTheMatch: null,
  completedAt: null,
  maxOvers: 20,
};

/** Idempotent seed for the live demo match + one upcoming fixture. */
export async function seedDemoMatch(): Promise<void> {
  await MatchModel.updateOne({ matchId: 'demo' }, { $setOnInsert: DEMO_MATCH }, { upsert: true });
  await MatchModel.updateOne(
    { matchId: UPCOMING_MATCH.matchId },
    { $setOnInsert: UPCOMING_MATCH },
    { upsert: true },
  );
  // Ensure pre-existing demo docs have the new lifecycleState & 20-over cap without wiping scores.
  await MatchModel.updateOne(
    { matchId: 'demo', lifecycleState: { $exists: false } },
    { $set: { lifecycleState: 'LIVE', maxOvers: 20, nonStriker: 'R. Kohli', freeHit: false } },
  );
}
