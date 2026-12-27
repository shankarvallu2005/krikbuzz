import type { NextFunction, Request, Response } from 'express';
import { getLeaderboardData, submitPrediction, type PredictionInput } from '../services/predictionService';

export async function createPredictionController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const prediction = await submitPrediction(
      String(req.params.id),
      req.user,
      req.body as PredictionInput,
    );
    res.status(201).json(prediction);
  } catch (error) {
    next(error);
  }
}

export async function leaderboardController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const leaderboard = await getLeaderboardData(String(req.params.id));
    res.json({ leaderboard });
  } catch (error) {
    next(error);
  }
}
