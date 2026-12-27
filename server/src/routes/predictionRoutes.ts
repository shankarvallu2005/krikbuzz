import { Router } from 'express';
import {
  createPredictionController,
  leaderboardController,
} from '../controllers/predictionController';
import { authenticate } from '../middleware/auth';
import { handleValidation } from '../validators/handleValidation';
import { predictionValidation } from '../validators/predictionValidators';

export const predictionRouter = Router({ mergeParams: true });

predictionRouter.get('/:id/leaderboard', leaderboardController);
predictionRouter.post(
  '/:id/predictions',
  authenticate,
  predictionValidation,
  handleValidation,
  createPredictionController,
);
