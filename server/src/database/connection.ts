import dns from 'dns';
import mongoose from 'mongoose';
import { env } from '../config/env';
import { BallModel } from '../models/Ball';
import { ChatMessageModel } from '../models/ChatMessage';
import { MatchModel } from '../models/Match';
import { PredictionModel } from '../models/Prediction';
import { UserModel } from '../models/User';

function ensureSrvDnsServers(): void {
  if (!env.mongoUri.startsWith('mongodb+srv://')) return;
  const servers = dns.getServers();
  const loopbackOnly =
    servers.length === 0 || servers.every((server) => server === '127.0.0.1' || server === '::1');
  if (loopbackOnly) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }
}

export async function connectDatabase(): Promise<void> {
  ensureSrvDnsServers();
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongoUri);
}

/** Creates all declared schema indexes; safe to call on every boot. */
export async function ensureIndexes(): Promise<void> {
  await Promise.all([
    UserModel.syncIndexes(),
    MatchModel.syncIndexes(),
    BallModel.syncIndexes(),
    PredictionModel.syncIndexes(),
    ChatMessageModel.syncIndexes(),
  ]);
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
