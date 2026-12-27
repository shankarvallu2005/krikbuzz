import type { NextFunction, Request, Response } from 'express';
import {
  getDeveloperArchitectureSnapshot,
  getMatchAnalytics,
  getMatchSummaries,
  getMatchTimeline,
} from '../services/analyticsOrchestrator';

export async function getAnalyticsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const snapshot = await getMatchAnalytics(String(req.params.id));
    res.json(snapshot);
  } catch (error) {
    next(error);
  }
}

export async function getTimelineController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const events = await getMatchTimeline(String(req.params.id));
    res.json({ events });
  } catch (error) {
    next(error);
  }
}

export async function getSummaryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawInnings = req.query.innings;
    const requestedInnings =
      typeof rawInnings === 'string' && Number.isFinite(Number.parseInt(rawInnings, 10))
        ? Number.parseInt(rawInnings, 10)
        : undefined;
    const summaries = await getMatchSummaries(String(req.params.id), requestedInnings);
    res.json({ summaries });
  } catch (error) {
    next(error);
  }
}

export async function getDevArchitectureController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const matchId = typeof req.query.matchId === 'string' && req.query.matchId.trim()
      ? req.query.matchId.trim()
      : 'demo';
    const snapshot = await getDeveloperArchitectureSnapshot(matchId);
    res.json(snapshot);
  } catch (error) {
    next(error);
  }
}
