import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../utils/HttpError';

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  if (error instanceof Error && error.name === 'MongoServerError') {
    const mongoError = error as { code?: number; keyPattern?: Record<string, unknown> };
    if (mongoError.code === 11000) {
      const message = mongoError.keyPattern?.email
        ? 'Email already registered'
        : 'Duplicate resource conflict';
      res.status(409).json({ error: message });
      return;
    }
  }
  console.error('[ERROR] Unhandled error', error);
  res.status(500).json({ error: 'Internal server error' });
}
