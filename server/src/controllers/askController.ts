import type { NextFunction, Request, Response } from 'express';
import { answerQuestion } from '../ai/askEngine';

export async function askController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const answer = await answerQuestion(String(req.params.id), req.body.question as string);
    res.json({ answer });
  } catch (error) {
    next(error);
  }
}
