export type UserRole = 'fan' | 'admin';

export type MatchLifecycleState =
  | 'UPCOMING'
  | 'LIVE'
  | 'INNINGS_BREAK'
  | 'SECOND_INNINGS'
  | 'FINISHED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface ScoreAfter {
  runs: number;
  wickets: number;
  overs: string;
  runRate: number;
}

/** Exact ball frame delivered by /ws and /api/matches/:id/balls. */
export interface Ball {
  type: 'ball';
  seq: number;
  matchId: string;
  innings: number;
  over: number;
  ballInOver: number;
  legalBall: boolean;
  runsOffBat: number;
  extraRuns: number;
  extraType: string;
  totalRuns: number;
  wicket: boolean;
  wicketType: string;
  batsman: string;
  bowler: string;
  commentary: string;
  scoreAfter: ScoreAfter;
  timestamp: string;
  freeHit?: boolean;
  wagonAngle?: number;
  wagonDistance?: number;
}

export interface Innings {
  innings: number;
  battingTeam: string;
  bowlingTeam: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: number;
  ballsInCurrentOver: number;
  isComplete: boolean;
}

export interface PlayerOfTheMatch {
  name: string;
  reason: string;
  runs: number;
  wickets: number;
}

export interface Match {
  matchId: string;
  title: string;
  format: string;
  status: string;
  lifecycleState?: MatchLifecycleState;
  venue: string;
  teams: string[];
  shortNames?: string[];
  currentInnings: number;
  innings: Innings[];
  currentBatsman: string;
  nonStriker?: string | null;
  currentBowler: string;
  target: number | null;
  freeHit?: boolean;
  inningsBreakEndsAt?: string | null;
  winner?: string | null;
  result?: string | null;
  playerOfTheMatch?: PlayerOfTheMatch | null;
  completedAt?: string | null;
  loopStartSeq?: number;
  runsLeft?: number | null;
  ballsLeft?: number;
  requiredRunRate?: number | null;
  maxOvers: number;
}

export interface ManhattanPoint {
  innings: number;
  over: number;
  runs: number;
  wickets: number;
}

export interface MatchHistoryResponse {
  match: Match;
  balls: Ball[];
  manhattan: ManhattanPoint[];
  playerOfTheMatch: PlayerOfTheMatch | null;
}

export type RunBucket = '0-5' | '6-10' | '11+';

export interface Prediction {
  id: string;
  matchId: string;
  userId: string;
  innings: number;
  over: number;
  bucket: RunBucket;
  status: 'pending' | 'scored';
}

export interface LeaderboardEntry {
  userId: string;
  username: string;
  score: number;
  predictions: number;
}

export interface ChatMessage {
  id: string;
  matchId: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: string;
}

export interface CommentaryUpdate {
  seq: number;
  matchId: string;
  commentary: string;
}

export type WinProbabilityConfidence = 'Low' | 'Medium' | 'High';
export type IntensityLevel = 'Low' | 'Medium' | 'High' | 'Extreme';
export type PredictionStability = 'Volatile' | 'Shifting' | 'Stable' | 'Locked';

export interface WinProbabilityTeam {
  name: string;
  probability: number;
}

export interface WinProbabilityInputsSnapshot {
  currentInnings: number;
  currentScore: number;
  target: number | null;
  oversCompleted: number;
  ballsRemaining: number;
  wicketsLost: number;
  wicketsRemaining: number;
  currentRunRate: number;
  requiredRunRate: number | null;
  last5OversRunRate: number;
  boundariesInLastOver: number;
  wicketsInLastTwoOvers: number;
}

export interface WinProbability {
  teamA: WinProbabilityTeam;
  teamB: WinProbabilityTeam;
  confidence: WinProbabilityConfidence;
  reason: string;
  seq?: number;
  confidenceScore?: number;
  stability?: PredictionStability;
  stabilityScore?: number;
  momentumScore?: number;
  pressureScore?: number;
  inputs?: WinProbabilityInputsSnapshot;
}

export interface MomentumOutput {
  score: number;
  level: IntensityLevel;
  reason: string;
  factors: {
    runsLast3Overs: number;
    runsLastOver: number;
    dotBallPct: number;
    boundaryPct: number;
    wicketsLast3Overs: number;
    crrTrend: number;
    rrrTrend: number | null;
    pressureSituations: boolean;
  };
}

export interface PressureOutput {
  score: number;
  level: IntensityLevel;
  reason: string;
  factors: {
    requiredRunRate: number | null;
    currentRunRate: number;
    wicketsRemaining: number;
    ballsRemaining: number;
    dotBallPct: number;
    recentWickets: number;
  };
}

export interface LiveMatchMetrics {
  expectedScore: number;
  boundaryPct: number;
  dotBallPct: number;
  singlesPct: number;
  strikeRotationPct: number;
  averageOver: number;
  powerplayRR: number;
  deathOversRR: number;
  currentRR: number;
  requiredRR: number | null;
}

export interface PartnershipStats {
  runs: number;
  balls: number;
  boundaries: number;
  runRate: number;
  impactScore: number;
  batters: string[];
}

export interface WormPoint {
  seq: number;
  innings: number;
  overLabel: string;
  legalBalls: number;
  runs: number;
  wickets: number;
  runRate: number;
  isWicket: boolean;
}

export interface BatterAnalytics {
  name: string;
  runs: number;
  balls: number;
  strikeRate: number;
  boundaryPct: number;
  dotPct: number;
  fours: number;
  sixes: number;
  contribution: number;
  liveRating: number;
}

export interface BowlerAnalytics {
  name: string;
  overs: string;
  runsConceded: number;
  wickets: number;
  economy: number;
  dotPct: number;
  liveRating: number;
}

export interface MatchAnalyticsSnapshot {
  matchId: string;
  seq: number;
  innings: number;
  metrics: LiveMatchMetrics;
  partnership: PartnershipStats;
  momentum: MomentumOutput;
  pressure: PressureOutput;
  worm: WormPoint[];
  players: {
    batters: BatterAnalytics[];
    bowlers: BowlerAnalytics[];
  };
  updatedAt: string;
}

export type TimelineTriggerType =
  | 'wicket'
  | 'six'
  | 'fifty'
  | 'hundred'
  | 'end_of_over'
  | 'innings_end';

export interface TimelineEvent {
  id: string;
  seq: number;
  innings: number;
  overLabel: string;
  type: TimelineTriggerType;
  headline: string;
  insight: {
    turningPoint: string;
    momentumShift: string;
    keyPerformer: string;
    shortInsight: string;
  };
  momentumScore: number;
  timestamp: string;
}

export interface InningsSummary {
  innings: number;
  battingTeam: string;
  bowlingTeam: string;
  finalScore: string;
  overs: string;
  topBatter: { name: string; runs: number; balls: number; strikeRate: number } | null;
  topBowler: { name: string; wickets: number; runsConceded: number; economy: number } | null;
  turningPoint: string;
  momentumGraphSummary: string;
  highlights: [string, string, string];
}

export interface DevArchitectureSnapshot {
  matchId: string;
  apiHealth: string;
  timestamp: string;
  currentSeq: number;
  replayStatus: string;
  sockets: {
    total: number;
    rawWs: number;
    socketIo: number;
    replaying: number;
    connectedUsers: number;
  };
  simulator: {
    running: boolean;
    lastTickAt: string | null;
  };
  momentum: MomentumOutput | null;
  pressure: PressureOutput | null;
  winPredictorInputs: WinProbabilityInputsSnapshot | null;
  winProbability: {
    teamA: WinProbabilityTeam;
    teamB: WinProbabilityTeam;
    confidence: WinProbabilityConfidence;
    confidenceScore?: number;
    stability?: PredictionStability;
    stabilityScore?: number;
  } | null;
  recentSocketEvents: Array<{
    event: string;
    matchId: string;
    seq?: number;
    timestamp: string;
  }>;
}

export type ConnectionStatus = 'connecting' | 'live' | 'reconnecting' | 'offline';
