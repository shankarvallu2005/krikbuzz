import type { NextFunction, Request, Response } from 'express';
import { getWinProbability } from '../services/winProbabilityService';

export async function winProbabilityController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await getWinProbability(String(req.params.id));
    res.json(result);
  } catch (error) {
    next(error);
  }
}
