import type { RunBucket } from '../types';

export const DEMO_MATCH_ID = 'demo';
export const BUCKETS: RunBucket[] = ['0-5', '6-10', '11+'];
export const CHAT_LIMIT = 5;
export const CHAT_WINDOW_SECONDS = 10;
export const WS_RECONNECT_BASE_MS = 500;
export const WS_RECONNECT_MAX_MS = 5000;
export const TOKEN_STORAGE_KEY = 'krikbuzz.token';
export const USER_STORAGE_KEY = 'krikbuzz.user';
export const LAST_SEQ_STORAGE_KEY = 'krikbuzz.lastSeq';

export const QUICK_QUESTIONS = [
  'What is the current score?',
  'Who is the top scorer?',
  'What is the run rate?',
  'How many extras?',
  'How many fours and sixes?',
];

export const FALLBACK_MATCH = {
  matchId: DEMO_MATCH_ID,
  title: 'India vs Australia · Live Demo',
  format: 'T20',
  status: 'live',
  venue: 'Wankhede Stadium, Mumbai',
  teams: ['India', 'Australia'],
  currentInnings: 1,
  innings: [
    {
      innings: 1,
      battingTeam: 'India',
      bowlingTeam: 'Australia',
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: 0,
      ballsInCurrentOver: 0,
      isComplete: false,
    },
  ],
  currentBatsman: 'A. Sharma',
  currentBowler: 'J. Patel',
  target: null,
  maxOvers: 20,
} as const;
