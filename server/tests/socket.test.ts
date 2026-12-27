import http from 'http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import WebSocket from 'ws';
import { io as ioClient, type Socket } from 'socket.io-client';
import { createApp } from '../src/app';
import { BallModel } from '../src/models/Ball';
import { BallHub } from '../src/socket/hub';
import { socketRegistry } from '../src/socket/registry';
import type { BallPayload } from '../src/types';

function makeBall(seq: number): BallPayload {
  return {
    type: 'ball',
    seq,
    matchId: 'demo',
    innings: 1,
    over: Math.floor((seq - 1) / 6),
    ballInOver: ((seq - 1) % 6) + 1,
    legalBall: true,
    runsOffBat: 1,
    extraRuns: 0,
    extraType: 'none',
    totalRuns: 1,
    wicket: false,
    wicketType: '',
    batsman: 'A. Sharma',
    bowler: 'J. Patel',
    commentary: '',
    scoreAfter: { runs: seq, wickets: 0, overs: `${Math.floor(seq / 6)}.${seq % 6}`, runRate: 6 },
    timestamp: new Date().toISOString(),
  };
}

function waitForMessages(
  socket: WebSocket,
  expectedCount: number,
  timeoutMs = 1000,
): Promise<BallPayload[]> {
  return new Promise((resolve, reject) => {
    const messages: BallPayload[] = [];
    const timer = setTimeout(() => reject(new Error(`Expected ${expectedCount} messages, got ${messages.length}`)), timeoutMs);
    socket.on('message', (raw) => {
      messages.push(JSON.parse(raw.toString()) as BallPayload);
      if (messages.length === expectedCount) {
        clearTimeout(timer);
        resolve(messages);
      }
    });
  });
}

function waitForSocketMessages(
  socket: Socket,
  expectedCount: number,
  timeoutMs = 1000,
): Promise<BallPayload[]> {
  return new Promise((resolve, reject) => {
    const messages: BallPayload[] = [];
    const timer = setTimeout(() => reject(new Error(`Expected ${expectedCount} events, got ${messages.length}`)), timeoutMs);
    socket.on('ball', (ball: BallPayload) => {
      messages.push(ball);
      if (messages.length === expectedCount) {
        clearTimeout(timer);
        resolve(messages);
      }
    });
  });
}

describe('BallHub realtime replay and broadcast', () => {
  let server: http.Server;
  let hub: BallHub;
  let port: number;
  const storedBalls: BallPayload[] = [];

  beforeEach(async () => {
    storedBalls.length = 0;
    for (let seq = 1; seq <= 5; seq += 1) storedBalls.push(makeBall(seq));

    vi.spyOn(BallModel, 'find').mockImplementation((query?: { seq?: { $gt?: number } }) => ({
      sort: () => ({
        lean: async () =>
          storedBalls.filter((ball) => ball.seq > (query?.seq?.$gt ?? 0)),
      }),
    }) as never);

    server = http.createServer(createApp());
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    port = (server.address() as { port: number }).port;
    hub = new BallHub(server);
    socketRegistry.hub = hub;
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    socketRegistry.hub = undefined;
    hub.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('replays missed balls in order over /ws then broadcasts live deliveries', async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?matchId=demo&since=0`);
    const received = waitForMessages(ws, 6);

    await new Promise<void>((resolve) => ws.on('open', resolve));
    await new Promise((resolve) => setTimeout(resolve, 30));
    const liveBall = makeBall(6);
    hub.broadcastBall(liveBall);

    const balls = await received;
    expect(balls.map((ball) => ball.seq)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(balls.every((ball) => ball.type === 'ball')).toBe(true);
    ws.close();
  });

  it('replays only balls after the reconnecting client last seq', async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?matchId=demo&since=3`);
    const received = waitForMessages(ws, 3);

    await new Promise<void>((resolve) => ws.on('open', resolve));
    await new Promise((resolve) => setTimeout(resolve, 30));
    hub.broadcastBall(makeBall(6));

    const balls = await received;
    expect(balls.map((ball) => ball.seq)).toEqual([4, 5, 6]);
    ws.close();
  });

  it('replays and broadcasts over Socket.IO including reconnect sync', async () => {
    const socket = ioClient(`http://127.0.0.1:${port}`, {
      query: { matchId: 'demo', since: '4' },
      transports: ['websocket'],
      reconnection: false,
    });
    const initial = waitForSocketMessages(socket, 2);
    await new Promise<void>((resolve) => socket.on('connect', resolve));
    await new Promise((resolve) => setTimeout(resolve, 30));
    hub.broadcastBall(makeBall(6));

    expect((await initial).map((ball) => ball.seq)).toEqual([5, 6]);

    storedBalls.push(makeBall(6));
    const synced = waitForSocketMessages(socket, 1);
    socket.emit('sync', { matchId: 'demo', since: 5 });
    expect((await synced).map((ball) => ball.seq)).toEqual([6]);
    socket.close();
  });

  it('replays missed balls from since=250 without duplicates while buffering live deliveries', async () => {
    storedBalls.length = 0;
    for (let seq = 248; seq <= 253; seq += 1) storedBalls.push(makeBall(seq));

    let resolveReplay!: (rows: BallPayload[]) => void;
    vi.spyOn(BallModel, 'find').mockImplementation((query?: { seq?: { $gt?: number } }) => ({
      sort: () => ({
        lean: () =>
          new Promise<BallPayload[]>((resolve) => {
            resolveReplay = () =>
              resolve(storedBalls.filter((ball) => ball.seq > (query?.seq?.$gt ?? 0)));
          }),
      }),
    }) as never);

    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?matchId=demo&since=250`);
    const received = waitForMessages(ws, 5, 2000);
    await new Promise<void>((resolve) => ws.on('open', resolve));
    await new Promise((resolve) => setTimeout(resolve, 25));

    // Live balls arrive during replay (253 overlaps replay, 254 and 255 are brand new)
    hub.broadcastBall(makeBall(253));
    hub.broadcastBall(makeBall(254));
    hub.broadcastBall(makeBall(255));

    // Finish replay query — hub must emit 251, 252, 253, 254, 255 in exact order with no duplicates
    resolveReplay([]);
    const frames = await received;
    expect(frames.map((ball) => ball.seq)).toEqual([251, 252, 253, 254, 255]);
    expect(new Set(frames.map((ball) => ball.seq)).size).toBe(5);
    ws.close();
  });
});
