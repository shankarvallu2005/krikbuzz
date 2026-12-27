import { BallModel, type BallDocument } from '../models/Ball';
import type { BallPayload } from '../types';

export function toBallPayload(ball: BallDocument | Record<string, unknown>): BallPayload {
  const score = ball.scoreAfter as { runs: number; wickets: number; overs: string; runRate: number };
  const timestamp = ball.timestamp as Date | string;
  const payload: BallPayload = {
    type: 'ball',
    seq: ball.seq as number,
    matchId: ball.matchId as string,
    innings: ball.innings as number,
    over: ball.over as number,
    ballInOver: ball.ballInOver as number,
    legalBall: ball.legalBall as boolean,
    runsOffBat: ball.runsOffBat as number,
    extraRuns: ball.extraRuns as number,
    extraType: ball.extraType as string,
    totalRuns: ball.totalRuns as number,
    wicket: ball.wicket as boolean,
    wicketType: ball.wicketType as string,
    batsman: ball.batsman as string,
    bowler: ball.bowler as string,
    commentary: (ball.commentary as string) ?? '',
    scoreAfter: {
      runs: score.runs,
      wickets: score.wickets,
      overs: score.overs,
      runRate: score.runRate,
    },
    timestamp: typeof timestamp === 'string' ? timestamp : timestamp.toISOString(),
  };
  if (typeof ball.freeHit === 'boolean') payload.freeHit = ball.freeHit;
  if (typeof ball.wagonAngle === 'number') payload.wagonAngle = ball.wagonAngle;
  if (typeof ball.wagonDistance === 'number') payload.wagonDistance = ball.wagonDistance;
  return payload;
}

/** All stored deliveries after seq, in ascending sequence order (replay). */
export async function getBallsSince(matchId: string, since: number): Promise<BallPayload[]> {
  const balls = await BallModel.find({ matchId, seq: { $gt: since } }).sort({ seq: 1 }).lean();
  return balls.map((ball) => toBallPayload(ball as unknown as Record<string, unknown>));
}

export async function getNextSequence(matchId: string): Promise<number> {
  const last = await BallModel.findOne({ matchId }).sort({ seq: -1 }).select('seq').lean();
  return (last?.seq ?? 0) + 1;
}
