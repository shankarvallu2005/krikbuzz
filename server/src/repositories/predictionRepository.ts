import { PredictionModel, type PredictionDocument } from '../models/Prediction';
import type { RunBucket } from '../utils/score';

export async function createPrediction(data: {
  matchId: string;
  userId: string;
  userName: string;
  innings: number;
  over: number;
  bucket: RunBucket;
}): Promise<PredictionDocument> {
  return PredictionModel.create(data);
}

export async function getExistingPrediction(
  matchId: string,
  userId: string,
  innings: number,
  over: number,
): Promise<PredictionDocument | null> {
  return PredictionModel.findOne({ matchId, userId, innings, over }).exec();
}

export async function getPendingPredictions(
  matchId: string,
  innings: number,
  over: number,
): Promise<PredictionDocument[]> {
  return PredictionModel.find({ matchId, innings, over, status: 'pending' }).exec();
}

export async function savePrediction(prediction: PredictionDocument): Promise<void> {
  await prediction.save();
}

export interface LeaderboardEntry {
  userId: string;
  username: string;
  score: number;
  predictions: number;
}

export async function getLeaderboard(matchId: string): Promise<LeaderboardEntry[]> {
  const rows = await PredictionModel.aggregate<{
    _id: string;
    username: string;
    score: number;
    predictions: number;
  }>([
    { $match: { matchId, status: 'scored' } },
    {
      $group: {
        _id: '$userId',
        username: { $first: '$userName' },
        score: { $sum: '$points' },
        predictions: { $sum: 1 },
      },
    },
    { $sort: { score: -1, username: 1 } },
    { $limit: 100 },
  ]);

  return rows.map((row) => ({
    userId: String(row._id),
    username: row.username,
    score: row.score,
    predictions: row.predictions,
  }));
}
