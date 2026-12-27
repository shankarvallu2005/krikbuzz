import type { NextFunction, Request, Response } from 'express';
import { getChatHistory, postChatMessage } from '../services/chatService';

export async function createChatController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const message = await postChatMessage(
      String(req.params.id),
      req.user,
      req.body.text as string,
    );
    res.status(201).json(message);
  } catch (error) {
    next(error);
  }
}

export async function chatHistoryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const messages = await getChatHistory(String(req.params.id));
    res.json({ messages });
  } catch (error) {
    next(error);
  }
}
