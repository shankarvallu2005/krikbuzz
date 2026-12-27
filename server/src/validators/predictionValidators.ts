import { body } from 'express-validator';

export const predictionValidation = [
  body('innings').isInt({ min: 1 }),
  body('over').isInt({ min: 0 }),
  body('bucket').isIn(['0-5', '6-10', '11+']),
];
