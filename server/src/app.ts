import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import { sanitizeRequest } from './middleware/sanitize';
import { analyticsRouter, devRouter } from './routes/analyticsRoutes';
import { askRouter } from './routes/askRoutes';
import { authRouter } from './routes/authRoutes';
import { catalogRouter } from './routes/catalogRoutes';
import { chatRouter } from './routes/chatRoutes';
import { matchRouter } from './routes/matchRoutes';
import { predictionRouter } from './routes/predictionRoutes';
import { winProbabilityRouter } from './routes/winProbabilityRoutes';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.clientOrigin.split(',').map((origin) => origin.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '32kb' }));
  app.use(sanitizeRequest);
  if (env.nodeEnv !== 'test') app.use(morgan('short'));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api', catalogRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/matches', matchRouter);
  app.use('/api/matches', askRouter);
  app.use('/api/matches', predictionRouter);
  app.use('/api/matches', chatRouter);
  app.use('/api/matches', winProbabilityRouter);
  app.use('/api/matches', analyticsRouter);
  app.use('/api/dev', devRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Route not found' });
  });
  app.use(errorHandler);

  return app;
}
