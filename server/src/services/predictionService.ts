import { BallModel } from '../models/Ball';
import { MatchModel } from '../models/Match';
import {
  createPrediction,
  getExistingPrediction,
  getLeaderboard,
  getPendingPredictions,
  savePrediction,
  type LeaderboardEntry,
} from '../repositories/predictionRepository';
import { socketRegistry } from '../socket/registry';
import { emitToMatch } from '../socket/socketIo';
import type { AuthUser } from '../types';
import { HttpError } from '../utils/HttpError';
import { bucketForRuns, isAdjacentBucket, type RunBucket } from '../utils/score';

export interface PredictionInput {
  innings: number;
  over: number;
  bucket: RunBucket;
}

export async function submitPrediction(
  matchId: string,
  user: AuthUser,
  input: PredictionInput,
) {
  const match = await MatchModel.findOne({ matchId }).exec();
  if (!match) throw new HttpError(404, 'Match not found');

  const inningsState = match.innings.find((item) => item.innings === match.currentInnings);
  if (!inningsState) throw new HttpError(400, 'No active innings');
  if (input.innings !== match.currentInnings) {
    throw new HttpError(400, `Predictions are open for innings ${match.currentInnings}`);
  }

  const currentOver = Math.floor(inningsState.legalBalls / 6);
  if (input.over <= currentOver) {
    throw new HttpError(409, 'Prediction locked: the over has already started');
  }
  if (input.over >= match.maxOvers) {
    throw new HttpError(400, `Over must be between ${currentOver + 2} and ${match.maxOvers}`);
  }
  // Ball rows from the CURRENT cycle are the authoritative lock signal even before match state is saved.
  const loopStartSeq = match.loopStartSeq ?? 0;
  const ballFilter =
    loopStartSeq > 0
      ? { matchId, innings: input.innings, over: input.over, seq: { $gt: loopStartSeq } }
      : { matchId, innings: input.innings, over: input.over };
  const startedBalls = await BallModel.exists(ballFilter);
  if (startedBalls) {
    throw new HttpError(409, 'Prediction locked: the over has already started');
  }

  if (await getExistingPrediction(matchId, user.id, input.innings, input.over)) {
    throw new HttpError(409, 'You already predicted this over');
  }

  const prediction = await createPrediction({
    matchId,
    userId: user.id,
    userName: user.name,
    innings: input.innings,
    over: input.over,
    bucket: input.bucket,
  });

  const result = {
    id: String(prediction._id),
    matchId,
    userId: user.id,
    innings: prediction.innings,
    over: prediction.over,
    bucket: prediction.bucket,
    status: prediction.status,
  };
  if (socketRegistry.io) emitToMatch(socketRegistry.io, matchId, 'prediction', result);
  return result;
}

/** Scores all pending predictions for a completed over: 10 exact, 3 adjacent, else 0. */
export async function scorePredictionsForOver(
  matchId: string,
  innings: number,
  over: number,
  loopStartSeq = 0,
): Promise<void> {
  const ballFilter =
    loopStartSeq > 0
      ? { matchId, innings, over, seq: { $gt: loopStartSeq } }
      : { matchId, innings, over };
  const overBalls = await BallModel.find(ballFilter).exec();
  if (overBalls.length === 0) return;

  const actualRuns = overBalls.reduce((sum, ball) => sum + ball.totalRuns, 0);
  const actualBucket = bucketForRuns(actualRuns);
  const pending = await getPendingPredictions(matchId, innings, over);

  for (const prediction of pending) {
    prediction.status = 'scored';
    prediction.actualRuns = actualRuns;
    prediction.points =
      prediction.bucket === actualBucket
        ? 10
        : isAdjacentBucket(prediction.bucket, actualBucket)
          ? 3
          : 0;
    await savePrediction(prediction);
  }

  if (pending.length > 0 && socketRegistry.io) {
    emitToMatch(socketRegistry.io, matchId, 'leaderboard', await getLeaderboard(matchId));
  }
}

export async function getLeaderboardData(matchId: string): Promise<LeaderboardEntry[]> {
  const match = await MatchModel.exists({ matchId });
  if (!match) throw new HttpError(404, 'Match not found');
  return getLeaderboard(matchId);
}
