import { Router } from 'express';
import { winProbabilityController } from '../controllers/winProbabilityController';

export const winProbabilityRouter = Router({ mergeParams: true });

winProbabilityRouter.get('/:id/win-probability', winProbabilityController);
