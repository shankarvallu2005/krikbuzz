import { Router } from 'express';
import {
  getAnalyticsController,
  getDevArchitectureController,
  getSummaryController,
  getTimelineController,
} from '../controllers/analyticsController';

export const analyticsRouter = Router({ mergeParams: true });
analyticsRouter.get('/:id/analytics', getAnalyticsController);
analyticsRouter.get('/:id/timeline', getTimelineController);
analyticsRouter.get('/:id/summary', getSummaryController);

export const devRouter = Router();
devRouter.get('/architecture', getDevArchitectureController);
