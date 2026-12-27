import { moderateChat } from '../ai/moderationService';
import { MatchModel } from '../models/Match';
import { createChatMessage, getRecentChatMessages, type ChatPayload } from '../repositories/chatRepository';
import { socketRegistry } from '../socket/registry';
import { emitToMatch } from '../socket/socketIo';
import type { AuthUser } from '../types';
import { HttpError } from '../utils/HttpError';

export async function postChatMessage(
  matchId: string,
  user: AuthUser,
  text: string,
): Promise<ChatPayload> {
  const match = await MatchModel.exists({ matchId });
  if (!match) throw new HttpError(404, 'Match not found');

  const moderation = await moderateChat(text);
  if (!moderation.allowed) {
    throw new HttpError(422, moderation.reason ?? 'Message blocked by moderation');
  }

  const message = await createChatMessage({
    matchId,
    userId: user.id,
    userName: user.name,
    text: text.trim(),
  });

  if (socketRegistry.io) emitToMatch(socketRegistry.io, matchId, 'chat', message);
  return message;
}

export async function getChatHistory(matchId: string): Promise<ChatPayload[]> {
  const match = await MatchModel.exists({ matchId });
  if (!match) throw new HttpError(404, 'Match not found');
  return getRecentChatMessages(matchId);
}
