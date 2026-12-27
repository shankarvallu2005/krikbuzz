import { Router } from 'express';
import { askController } from '../controllers/askController';
import { askValidation } from '../validators/askValidators';
import { handleValidation } from '../validators/handleValidation';

export const askRouter = Router({ mergeParams: true });

askRouter.post('/:id/ask', askValidation, handleValidation, askController);
