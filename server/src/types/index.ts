export type UserRole = 'fan' | 'admin';

export type MatchLifecycleState =
  | 'UPCOMING'
  | 'LIVE'
  | 'INNINGS_BREAK'
  | 'SECOND_INNINGS'
  | 'FINISHED';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export interface ScoreAfter {
  runs: number;
  wickets: number;
  overs: string;
  runRate: number;
}

/** Exact WebSocket ball frame required by the contract (+ optional freeHit / wagon wheel data). */
export interface BallPayload {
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
