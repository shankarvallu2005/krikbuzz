import { Router } from 'express';
import { loginController, signupController } from '../controllers/authController';
import { authRateLimit } from '../middleware/rateLimit';
import { handleValidation, loginValidation, signupValidation } from '../validators/authValidators';

export const authRouter = Router();

authRouter.post('/signup', authRateLimit, signupValidation, handleValidation, signupController);
authRouter.post('/login', authRateLimit, loginValidation, handleValidation, loginController);
