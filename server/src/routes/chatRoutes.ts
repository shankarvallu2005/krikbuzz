import { Router } from 'express';
import { chatHistoryController, createChatController } from '../controllers/chatController';
import { authenticate } from '../middleware/auth';
import { enforceChatRateLimit } from '../middleware/chatRateLimiter';
import { chatValidation } from '../validators/chatValidators';
import { handleValidation } from '../validators/handleValidation';

export const chatRouter = Router({ mergeParams: true });

chatRouter.get('/:id/chat', chatHistoryController);
chatRouter.post(
  '/:id/chat',
  authenticate,
  chatValidation,
  handleValidation,
  enforceChatRateLimit,
  createChatController,
);
