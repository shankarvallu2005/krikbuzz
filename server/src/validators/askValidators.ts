import { body } from 'express-validator';

export const askValidation = [body('question').isString().trim().isLength({ min: 1, max: 500 })];
