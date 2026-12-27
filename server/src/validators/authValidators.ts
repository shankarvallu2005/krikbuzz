import { body } from 'express-validator';
export { handleValidation } from './handleValidation';

export const signupValidation = [
  body('email').isEmail().normalizeEmail(),
  body('password').isString().isLength({ min: 6, max: 128 }),
  body('name').isString().trim().isLength({ min: 2, max: 80 }),
];

export const loginValidation = [
  body('email').isEmail().normalizeEmail(),
  body('password').isString().notEmpty(),
];
