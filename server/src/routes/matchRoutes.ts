import { Router } from 'express';
import {
  getBallsController,
  getMatchController,
  getMatchHistoryController,
  listMatchesController,
  simulateBallController,
  startMatchController,
} from '../controllers/matchController';
import { authenticate, requireRole } from '../middleware/auth';

export const matchRouter = Router();

matchRouter.get('/', listMatchesController);
matchRouter.get('/:id', getMatchController);
matchRouter.get('/:id/balls', getBallsController);
matchRouter.get('/:id/history', getMatchHistoryController);
matchRouter.post('/:id/start', authenticate, requireRole('admin'), startMatchController);
matchRouter.post('/:id/simulate', authenticate, requireRole('admin'), simulateBallController);
