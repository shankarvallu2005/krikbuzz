import http from 'http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { io as ioClient, type Socket } from 'socket.io-client';
import { checkLocalAbuse, moderateChat } from '../src/ai/moderationService';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { ChatMessageModel } from '../src/models/ChatMessage';
import { MatchModel } from '../src/models/Match';
import { ChatRateLimiter, chatRateLimiter } from '../src/middleware/chatRateLimiter';
import { signToken } from '../src/middleware/auth';
import { postChatMessage } from '../src/services/chatService';
import { BallHub } from '../src/socket/hub';
import { socketRegistry } from '../src/socket/registry';
import type { AuthUser } from '../src/types';

const originalKey = env.groqApiKey;
const user: AuthUser = {
  id: '507f1f77bcf86cd799439011',
  name: 'Match Fan',
  email: 'fan@example.com',
  role: 'fan',
};
const token = signToken(user);

function mockMatch(exists = true) {
  vi.spyOn(MatchModel, 'exists').mockResolvedValue(exists ? { _id: 'match' } : null);
}

function mockGroqVerdict(content: string) {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ choices: [{ message: { content } }] }),
  } as Response);
}

beforeEach(() => {
  chatRateLimiter.reset();
  mockMatch(true);
  vi.spyOn(ChatMessageModel, 'create').mockImplementation(async (data) => ({
    _id: 'msg-1',
    ...data,
    createdAt: new Date(),
  }) as never);
});

afterEach(() => {
  env.groqApiKey = originalKey;
  socketRegistry.io = undefined;
  vi.restoreAllMocks();
});

describe('AI moderation', () => {
  it('blocks profanity, hate speech, threats and harassment locally without an API key', () => {
    env.groqApiKey = '';
    expect(checkLocalAbuse('What a brilliant cover drive!').allowed).toBe(true);
    expect(checkLocalAbuse('INDIA! Six out of the park!').allowed).toBe(true);
    expect(checkLocalAbuse('sh1t what a bowling').allowed).toBe(false);
    expect(checkLocalAbuse('you are an idiot').allowed).toBe(false);
    expect(checkLocalAbuse('go die').allowed).toBe(false);
    expect(checkLocalAbuse('n1gg3r').allowed).toBe(false);
  });

  it('uses Groq to block nuanced abuse and falls back safely when Groq is unavailable', async () => {
    env.groqApiKey = 'test-key';
    mockGroqVerdict('BLOCK');
    await expect(moderateChat('You useless waste of space')).resolves.toMatchObject({
      allowed: false,
    });

    mockGroqVerdict('ALLOW');
    await expect(moderateChat('That bowler is getting hammered!')).resolves.toMatchObject({
      allowed: true,
    });

    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    await expect(moderateChat('Great catch!')).resolves.toMatchObject({ allowed: true });
    await expect(moderateChat('f*** off')).resolves.toMatchObject({ allowed: false });
  });
});

describe('Chat rate limiter', () => {
  it('allows 5 messages in 10 seconds and rejects the 6th until the window slides', () => {
    let clock = 1000;
    const limiter = new ChatRateLimiter(5, 10_000, () => clock);
    for (let index = 0; index < 5; index += 1) {
      expect(limiter.retryAfterMs('demo:fan')).toBe(0);
    }
    expect(limiter.retryAfterMs('demo:fan')).toBeGreaterThan(0);
    expect(limiter.retryAfterMs('demo:other')).toBe(0);

    clock += 10_000;
    expect(limiter.retryAfterMs('demo:fan')).toBe(0);
  });
});

describe('Chat service', () => {
  it('persists clean messages, emits realtime chat, and refuses abuse with 422', async () => {
    env.groqApiKey = '';
    const emit = vi.fn();
    socketRegistry.io = { to: () => ({ emit }) } as never;

    const saved = await postChatMessage('demo', user, '  What a six!  ');
    expect(saved).toMatchObject({ matchId: 'demo', userName: user.name, text: 'What a six!' });
    expect(ChatMessageModel.create).toHaveBeenCalledWith({
      matchId: 'demo',
      userId: user.id,
      userName: user.name,
      text: 'What a six!',
    });
    expect(emit).toHaveBeenCalledWith('chat', expect.objectContaining({ text: 'What a six!' }));

    await expect(postChatMessage('demo', user, 'you are an idiot')).rejects.toMatchObject({
      status: 422,
    });
    mockMatch(false);
    await expect(postChatMessage('unknown', user, 'Hello!')).rejects.toMatchObject({
      status: 404,
    });
  });
});

describe('POST /api/matches/:id/chat contract', () => {
  const app = createApp();

  it('requires authentication and validates text', async () => {
    const unauth = await request(app).post('/api/matches/demo/chat').send({ text: 'Hello' });
    expect(unauth.status).toBe(401);

    const invalid = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ text: '' });
    expect(invalid.status).toBe(400);
  });

  it('returns 422 for abusive messages', async () => {
    env.groqApiKey = '';
    const abuse = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ text: 'you are a moron' });
    expect(abuse.status).toBe(422);
    expect(abuse.body.error).toMatch(/moderation|harassment/i);
  });

  it('enforces 5 messages per 10 seconds per user with 429', async () => {
    env.groqApiKey = '';
    for (let index = 0; index < 5; index += 1) {
      const ok = await request(app)
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${token}`)
        .send({ text: `Go India ${index}!` });
      expect(ok.status).toBe(201);
    }
    const limited = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ text: 'One more' });
    expect(limited.status).toBe(429);
    expect(limited.headers['retry-after']).toBeDefined();
  });

  it('returns recent chat history', async () => {
    vi.spyOn(ChatMessageModel, 'find').mockReturnValue({
      sort: () => ({ limit: () => ({ lean: () => ({ exec: async () => [] }) }) }),
    } as never);
    const history = await request(app).get('/api/matches/demo/chat');
    expect(history.status).toBe(200);
    expect(history.body).toEqual({ messages: [] });
  });
});

describe('Realtime chat delivery', () => {
  let server: http.Server;
  let hub: BallHub;
  let port: number;

  beforeEach(async () => {
    server = http.createServer(createApp());
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    port = (server.address() as { port: number }).port;
    hub = new BallHub(server);
    socketRegistry.io = hub.ioServer;
  });

  afterEach(async () => {
    socketRegistry.io = undefined;
    hub.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('pushes posted messages to connected fans of the same match', async () => {
    const socket: Socket = ioClient(`http://127.0.0.1:${port}`, {
      query: { matchId: 'demo', since: '0' },
      transports: ['websocket'],
      reconnection: false,
    });
    await new Promise<void>((resolve) => socket.on('connect', resolve));

    const received = new Promise<Record<string, unknown>>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('No chat event')), 1000);
      socket.on('chat', (message: Record<string, unknown>) => {
        clearTimeout(timer);
        resolve(message);
      });
    });

    env.groqApiKey = '';
    const response = await request(server)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ text: 'What a catch!' });
    expect(response.status).toBe(201);

    expect(await received).toMatchObject({ text: 'What a catch!', matchId: 'demo' });
    socket.close();
  });
});
