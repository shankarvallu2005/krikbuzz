import crypto from 'crypto';
import type { IncomingMessage, Server as HttpServer } from 'http';
import Redis from 'ioredis';
import { WebSocket, WebSocketServer } from 'ws';
import { Server as SocketIOServer } from 'socket.io';
import { env } from '../config/env';
import { getBallsSince } from '../repositories/ballRepository';
import type { BallPayload } from '../types';

const HEARTBEAT_MS = 30_000;
const REDIS_CHANNEL = 'krikbuzz:balls';

interface ClientState {
  matchId: string;
  replaying: boolean;
  syncVersion: number;
  lastSentSeq: number;
  buffered: BallPayload[];
  send: (ball: BallPayload) => void;
  alive: boolean;
  ws?: WebSocket;
}

function parseSeq(value: unknown): number {
  const parsed = Number.parseInt(String(value ?? '0'), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

/**
 * Fan-out hub for the two live transports:
 *  - raw WebSocket at /ws?matchId=<id>&since=<seq> (contract endpoint)
 *  - Socket.IO at /socket.io with connect/reconnect replay via `since` or `sync`
 *
 * Replay is sent in ascending seq order before live balls; deliveries arriving
 * during replay are buffered and flushed without gaps or duplicates.
 */
export interface HubEventRecord {
  event: string;
  matchId: string;
  seq?: number;
  timestamp: string;
}

export interface HubTelemetry {
  connectedClients: number;
  rawWsClients: number;
  socketIoClients: number;
  replayingClients: number;
  redisEnabled: boolean;
  recentEvents: HubEventRecord[];
}

const MAX_RECENT_EVENTS = 30;

export class BallHub {
  private readonly wss = new WebSocketServer({ noServer: true });
  private readonly io: SocketIOServer;
  private readonly clients = new Set<ClientState>();
  private readonly recentEvents: HubEventRecord[] = [];
  private readonly instanceId = crypto.randomUUID();
  private heartbeat?: NodeJS.Timeout;
  private redisPub?: Redis;
  private redisSub?: Redis;
  private redisEnabled = false;

  constructor(server: HttpServer) {
    server.on('upgrade', (request: IncomingMessage, socket, head) => {
      const url = new URL(request.url ?? '', 'http://localhost');
      if (url.pathname !== '/ws') return;
      this.wss.handleUpgrade(request, socket, head, (ws) => {
        this.wss.emit('connection', ws, request);
      });
    });

    this.wss.on('connection', (ws, request) => {
      this.registerRawClient(ws, request);
    });

    this.io = new SocketIOServer(server, {
      path: '/socket.io',
      cors: { origin: env.clientOrigin.split(',').map((origin) => origin.trim()), credentials: true },
    });
    this.io.on('connection', (socket) => this.registerSocketIoClient(socket));

    this.heartbeat = setInterval(() => {
      for (const client of this.clients) {
        if (!client.ws) continue;
        if (!client.alive) {
          client.ws.terminate();
          continue;
        }
        client.alive = false;
        client.ws.ping();
      }
    }, HEARTBEAT_MS);

    if (env.redisUrl) {
      this.initRedis(env.redisUrl);
    }
  }

  private initRedis(url: string): void {
    try {
      const pub = new Redis(url, { lazyConnect: true, maxRetriesPerRequest: 2 });
      const sub = new Redis(url, { lazyConnect: true, maxRetriesPerRequest: 2 });
      pub.on('error', (err) => console.error('[WARN] Redis publisher error', err.message));
      sub.on('error', (err) => console.error('[WARN] Redis subscriber error', err.message));

      sub.on('message', (channel, raw) => {
        if (channel !== REDIS_CHANNEL) return;
        try {
          const parsed = JSON.parse(raw) as { origin?: string; ball?: BallPayload };
          if (!parsed.ball || parsed.origin === this.instanceId) return;
          this.deliverBallLocally(parsed.ball);
        } catch (err) {
          console.error('[WARN] Failed to parse Redis ball message', err);
        }
      });

      this.redisPub = pub;
      this.redisSub = sub;

      void Promise.all([pub.connect(), sub.connect()])
        .then(() => sub.subscribe(REDIS_CHANNEL))
        .then(() => {
          this.redisEnabled = true;
          console.log('[INFO] Redis pub/sub enabled for BallHub fan-out');
        })
        .catch((err) => {
          this.redisEnabled = false;
          console.warn('[WARN] Redis unavailable, falling back to in-memory fan-out:', err.message);
        });
    } catch (err) {
      this.redisEnabled = false;
      console.warn('[WARN] Failed to initialize Redis clients:', err);
    }
  }

  private registerRawClient(ws: WebSocket, request: IncomingMessage): void {
    const url = new URL(request.url ?? '', 'http://localhost');
    const matchId = url.searchParams.get('matchId') ?? 'demo';
    const since = parseSeq(url.searchParams.get('since'));

    const state: ClientState = {
      matchId,
      replaying: true,
      syncVersion: 0,
      lastSentSeq: since,
      buffered: [],
      alive: true,
      ws,
      send: (ball) => {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(ball));
      },
    };
    this.clients.add(state);
    ws.on('pong', () => {
      state.alive = true;
    });
    ws.on('close', () => this.clients.delete(state));
    ws.on('error', () => this.clients.delete(state));

    void this.syncClient(state, matchId, since);
  }

  private registerSocketIoClient(socket: import('socket.io').Socket): void {
    const matchId = String(socket.handshake.query.matchId ?? 'demo');
    const since = parseSeq(socket.handshake.query.since);

    const state: ClientState = {
      matchId,
      replaying: true,
      syncVersion: 0,
      lastSentSeq: since,
      buffered: [],
      alive: true,
      send: (ball) => socket.emit('ball', ball),
    };
    this.clients.add(state);
    void socket.join(`match:${matchId}`);
    socket.on('sync', (payload: { matchId?: string; since?: number } = {}) => {
      const nextMatchId = payload.matchId ?? matchId;
      if (nextMatchId !== state.matchId) {
        void socket.leave(`match:${state.matchId}`);
        void socket.join(`match:${nextMatchId}`);
      }
      void this.syncClient(state, nextMatchId, parseSeq(payload.since));
    });
    socket.on('disconnect', () => this.clients.delete(state));

    void this.syncClient(state, matchId, since);
  }

  private async syncClient(state: ClientState, matchId: string, since: number): Promise<void> {
    const version = (state.syncVersion += 1);
    state.matchId = matchId;
    state.lastSentSeq = since;
    state.buffered = [];
    state.replaying = true;

    try {
      const missed = await getBallsSince(matchId, since);
      if (!this.clients.has(state) || state.syncVersion !== version) return;
      for (const ball of missed) this.deliver(state, ball);
    } catch (error) {
      console.error('[ERROR] Replay failed', error);
    }

    if (!this.clients.has(state) || state.syncVersion !== version) return;
    state.replaying = false;
    const buffered = state.buffered.splice(0).sort((a, b) => a.seq - b.seq);
    for (const ball of buffered) this.deliver(state, ball);
  }

  private deliver(state: ClientState, ball: BallPayload): void {
    if (ball.seq <= state.lastSentSeq) return;
    state.lastSentSeq = ball.seq;
    state.send(ball);
  }

  private deliverBallLocally(ball: BallPayload): void {
    this.recordEvent('ball', ball.matchId, ball.seq);
    for (const state of this.clients) {
      if (state.matchId !== ball.matchId) continue;
      if (state.replaying) {
        state.buffered.push(ball);
        continue;
      }
      this.deliver(state, ball);
    }
  }

  /** Broadcasts one delivery to every connected fan of the match (locally + via Redis if enabled). */
  broadcastBall(ball: BallPayload): void {
    this.deliverBallLocally(ball);
    if (this.redisPub && this.redisEnabled) {
      const envelope = JSON.stringify({ origin: this.instanceId, ball });
      void this.redisPub.publish(REDIS_CHANNEL, envelope).catch((err) => {
        console.warn('[WARN] Redis publish failed', err.message);
      });
    }
  }

  /** Records an event in the bounded telemetry buffer (read-only observability). */
  recordEvent(event: string, matchId: string, seq?: number): void {
    this.recentEvents.push({
      event,
      matchId,
      seq,
      timestamp: new Date().toISOString(),
    });
    if (this.recentEvents.length > MAX_RECENT_EVENTS) {
      this.recentEvents.splice(0, this.recentEvents.length - MAX_RECENT_EVENTS);
    }
  }

  /** Returns live read-only hub telemetry for the developer architecture dashboard. */
  getTelemetry(): HubTelemetry {
    let rawWsClients = 0;
    let socketIoClients = 0;
    let replayingClients = 0;
    for (const client of this.clients) {
      if (client.ws) rawWsClients += 1;
      else socketIoClients += 1;
      if (client.replaying) replayingClients += 1;
    }
    return {
      connectedClients: this.clients.size,
      rawWsClients,
      socketIoClients,
      replayingClients,
      redisEnabled: this.redisEnabled,
      recentEvents: [...this.recentEvents].reverse(),
    };
  }

  get ioServer(): SocketIOServer {
    return this.io;
  }

  close(): void {
    if (this.heartbeat) clearInterval(this.heartbeat);
    if (this.redisSub) {
      this.redisSub.disconnect();
      this.redisSub = undefined;
    }
    if (this.redisPub) {
      this.redisPub.disconnect();
      this.redisPub = undefined;
    }
    this.redisEnabled = false;
    this.clients.clear();
    this.wss.close();
    this.io.close();
  }
}
