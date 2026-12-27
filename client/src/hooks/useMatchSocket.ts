import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { getBallsSince } from '../services/api';
import { DEMO_MATCH_ID, LAST_SEQ_STORAGE_KEY } from '../constants';
import type {
  Ball,
  ChatMessage,
  CommentaryUpdate,
  ConnectionStatus,
  InningsSummary,
  LeaderboardEntry,
  Match,
  MatchAnalyticsSnapshot,
  Prediction,
  TimelineEvent,
  WinProbability,
} from '../types';

interface UseMatchSocketOptions {
  onChat?: (message: ChatMessage) => void;
  onLeaderboard?: (leaderboard: LeaderboardEntry[]) => void;
  onPrediction?: (prediction: Prediction) => void;
  onCommentary?: (update: CommentaryUpdate) => void;
  onWinProbability?: (winProbability: WinProbability) => void;
  onAnalytics?: (analytics: MatchAnalyticsSnapshot) => void;
  onTimeline?: (event: TimelineEvent) => void;
  onSummary?: (summary: InningsSummary) => void;
  onMatchState?: (matchState: Partial<Match> & { matchId: string }) => void;
}

interface UseMatchSocketResult {
  balls: Ball[];
  status: ConnectionStatus;
  lastSeq: number;
  hydrated: boolean;
  socket: Socket | null;
}

function writeLastSeq(matchId: string, seq: number): void {
  try {
    localStorage.setItem(`${LAST_SEQ_STORAGE_KEY}:${matchId}`, String(seq));
  } catch {
    // ignore storage failures
  }
}

export function useMatchSocket(
  matchId: string = DEMO_MATCH_ID,
  handlers: UseMatchSocketOptions = {},
): UseMatchSocketResult {
  // Batch balls + lastSeq + hydrated in one state object so updates never tear or cause extra renders.
  const [feed, setFeed] = useState<{ balls: Ball[]; lastSeq: number; hydrated: boolean }>({
    balls: [],
    lastSeq: 0,
    hydrated: false,
  });
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [socket, setSocket] = useState<Socket | null>(null);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    let cancelled = false;
    let activeSocket: Socket | null = null;
    let seq = 0;
    const seen = new Set<number>();

    const upsertBatch = (incoming: Ball[], markHydrated = false) => {
      const fresh: Ball[] = [];
      for (const ball of incoming) {
        if (!ball || typeof ball.seq !== 'number') continue;
        if (seen.has(ball.seq)) continue;
        seen.add(ball.seq);
        if (ball.seq > seq) seq = ball.seq;
        fresh.push(ball);
      }
      if (fresh.length === 0 && !markHydrated) return;
      if (seq > 0) writeLastSeq(matchId, seq);
      setFeed((prev) => {
        const merged = fresh.length > 0 ? [...prev.balls] : prev.balls;
        if (fresh.length > 0) {
          for (const ball of fresh) {
            if (!merged.some((b) => b.seq === ball.seq)) merged.push(ball);
          }
          merged.sort((a, b) => a.seq - b.seq);
        }
        const nextBalls = merged;
        const nextSeq = Math.max(prev.lastSeq, seq);
        const nextHydrated = prev.hydrated || markHydrated;
        if (
          fresh.length === 0 &&
          nextSeq === prev.lastSeq &&
          nextHydrated === prev.hydrated
        ) {
          return prev;
        }
        return { balls: nextBalls, lastSeq: nextSeq, hydrated: nextHydrated };
      });
    };

    const replay = async (since: number) => {
      try {
        const missed = await getBallsSince(matchId, since);
        if (cancelled) return;
        upsertBatch(missed, true);
      } catch {
        if (!cancelled) upsertBatch([], true);
      }
    };

    const openSocket = (initialSince: number) => {
      if (cancelled) return;
      const configuredUrl = import.meta.env.VITE_SOCKET_URL ?? import.meta.env.VITE_API_URL ?? '';
      const socketUrl = /^https?:\/\//.test(configuredUrl) ? new URL(configuredUrl).origin : '/';

      const client = io(socketUrl, {
        path: '/socket.io',
        transports: ['websocket', 'polling'],
        query: { matchId, since: String(initialSince) },
        reconnection: true,
        reconnectionDelay: 500,
        reconnectionDelayMax: 5000,
      });
      activeSocket = client;
      setSocket(client);

      client.on('connect', () => {
        if (cancelled) return;
        setStatus((prev) => (prev === 'live' ? prev : 'live'));
        client.emit('sync', { matchId, since: seq });
        void replay(seq);
      });
      client.on('disconnect', () => {
        if (!cancelled) setStatus((prev) => (prev === 'reconnecting' ? prev : 'reconnecting'));
      });
      client.io.on('reconnect_attempt', () => {
        if (!cancelled) setStatus((prev) => (prev === 'reconnecting' ? prev : 'reconnecting'));
      });
      client.on('connect_error', () => {
        if (!cancelled) setStatus((prev) => (prev === 'reconnecting' ? prev : 'reconnecting'));
      });
      client.on('ball', (ball: Ball) => {
        if (!cancelled) upsertBatch([ball]);
      });
      client.on('chat', (message) => handlersRef.current.onChat?.(message));
      client.on('leaderboard', (leaderboard) => handlersRef.current.onLeaderboard?.(leaderboard));
      client.on('prediction', (prediction) => handlersRef.current.onPrediction?.(prediction));
      client.on('winProbability', (winProbability: WinProbability) => {
        if (!cancelled) handlersRef.current.onWinProbability?.(winProbability);
      });
      client.on('analytics', (analytics: MatchAnalyticsSnapshot) => {
        if (!cancelled) handlersRef.current.onAnalytics?.(analytics);
      });
      client.on('timeline', (event: TimelineEvent) => {
        if (!cancelled) handlersRef.current.onTimeline?.(event);
      });
      client.on('summary', (summary: InningsSummary) => {
        if (!cancelled) handlersRef.current.onSummary?.(summary);
      });
      client.on('matchState', (matchState: Partial<Match> & { matchId: string }) => {
        if (!cancelled) handlersRef.current.onMatchState?.(matchState);
      });
      client.on('commentary', (update: CommentaryUpdate) => {
        if (!cancelled && update && typeof update.seq === 'number') {
          setFeed((prev) => {
            const targetIdx = prev.balls.findIndex((b) => b.seq === update.seq);
            if (targetIdx === -1 || prev.balls[targetIdx].commentary === update.commentary) {
              return prev;
            }
            const nextBalls = [...prev.balls];
            nextBalls[targetIdx] = { ...nextBalls[targetIdx], commentary: update.commentary };
            return { ...prev, balls: nextBalls };
          });
        }
        handlersRef.current.onCommentary?.(update);
      });
    };

    // Authoritative load order:
    // 1. Fetch persisted ball history from server FIRST
    // 2. Render exact authoritative state
    // 3. THEN connect Socket.IO with since=<latestSeq> to receive only future balls
    setStatus('connecting');
    setFeed({ balls: [], lastSeq: 0, hydrated: false });
    void replay(0).finally(() => {
      if (!cancelled) openSocket(seq);
    });

    return () => {
      cancelled = true;
      activeSocket?.disconnect();
      setSocket(null);
    };
  }, [matchId]);

  return { balls: feed.balls, status, lastSeq: feed.lastSeq, hydrated: feed.hydrated, socket };
}
