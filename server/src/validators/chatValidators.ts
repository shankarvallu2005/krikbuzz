import { body } from 'express-validator';

export const chatValidation = [
  body('text').isString().trim().isLength({ min: 1, max: 500 }),
];
