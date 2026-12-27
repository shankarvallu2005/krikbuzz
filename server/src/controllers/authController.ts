import type { NextFunction, Request, Response } from 'express';
import { login, signup } from '../services/authService';

export async function signupController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await signup(req.body as { email: string; password: string; name: string });
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function loginController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await login(req.body as { email: string; password: string });
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
