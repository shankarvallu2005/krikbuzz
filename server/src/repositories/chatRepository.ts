import { ChatMessageModel, type ChatMessageDocument } from '../models/ChatMessage';

export interface ChatPayload {
  id: string;
  matchId: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: string;
}

export function toChatPayload(message: ChatMessageDocument | Record<string, unknown>): ChatPayload {
  const createdAt = message.createdAt as Date | string | undefined;
  return {
    id: String(message._id),
    matchId: message.matchId as string,
    userId: String(message.userId),
    userName: message.userName as string,
    text: message.text as string,
    createdAt:
      createdAt instanceof Date
        ? createdAt.toISOString()
        : typeof createdAt === 'string'
          ? createdAt
          : new Date().toISOString(),
  };
}

export async function createChatMessage(data: {
  matchId: string;
  userId: string;
  userName: string;
  text: string;
}): Promise<ChatPayload> {
  const message = await ChatMessageModel.create(data);
  return toChatPayload(message as unknown as Record<string, unknown>);
}

/** Newest-first capped history for late joiners. */
export async function getRecentChatMessages(matchId: string, limit = 50): Promise<ChatPayload[]> {
  const messages = await ChatMessageModel.find({ matchId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean()
    .exec();
  return messages.map((message) => toChatPayload(message as unknown as Record<string, unknown>));
}
