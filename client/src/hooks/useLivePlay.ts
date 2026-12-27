import { useEffect, useRef, useState } from 'react';
import { MatchPlaybackEngine, type PlaybackSnapshot } from '../engine/MatchPlaybackEngine';
import type { Ball, WinProbability } from '../types';

export interface UseLivePlayResult extends PlaybackSnapshot {
  /** Win probability strictly committed at Step 8 (after score, over & player stats). */
  displayedWinProbability: WinProbability | null;
}

function isNewerOrEqualWinProb(
  candidate: WinProbability,
  current: WinProbability | null,
): boolean {
  if (!current) return true;
  if (typeof candidate.seq === 'number' && typeof current.seq === 'number') {
    return candidate.seq >= current.seq;
  }
  return true;
}

export function useLivePlay(
  matchId: string,
  balls: Ball[],
  liveWinProbability: WinProbability | null,
  hydrated = true,
  cycleKey = 0,
): UseLivePlayResult {
  const engineRef = useRef<MatchPlaybackEngine | null>(null);
  const [snapshot, setSnapshot] = useState<PlaybackSnapshot>(() => {
    const engine = new MatchPlaybackEngine();
    engineRef.current = engine;
    return engine.getSnapshot();
  });

  const [displayedWinProbability, setDisplayedWinProbability] =
    useState<WinProbability | null>(liveWinProbability);
  const latestWinProbRef = useRef<WinProbability | null>(liveWinProbability);
  latestWinProbRef.current = liveWinProbability;

  useEffect(() => {
    engineRef.current?.dispose();
    const engine = new MatchPlaybackEngine();
    engineRef.current = engine;
    setDisplayedWinProbability(null);
    const unsubscribe = engine.subscribe((next) => setSnapshot(next));
    return () => {
      unsubscribe();
      engine.dispose();
    };
  }, [matchId, cycleKey]);

  useEffect(() => {
    engineRef.current?.setWinProbability(liveWinProbability);
  }, [liveWinProbability]);

  useEffect(() => {
    if (!hydrated) return;
    engineRef.current?.ingestBalls(balls);
  }, [balls, hydrated]);

  // Initial hydration before first live ball
  useEffect(() => {
    if (!displayedWinProbability && liveWinProbability) {
      setDisplayedWinProbability(liveWinProbability);
    }
  }, [displayedWinProbability, liveWinProbability]);

  // Commit Win Probability strictly at Step 8 (ignoring stale out-of-order seq)
  useEffect(() => {
    const candidate = latestWinProbRef.current;
    if (snapshot.winProbCommitVersion > 0 && candidate) {
      setDisplayedWinProbability((prev) => (isNewerOrEqualWinProb(candidate, prev) ? candidate : prev));
    }
  }, [snapshot.winProbCommitVersion]);

  // Keep synced during idle periods (ignoring stale out-of-order seq)
  useEffect(() => {
    if (snapshot.phase === 'idle' && liveWinProbability) {
      setDisplayedWinProbability((prev) =>
        isNewerOrEqualWinProb(liveWinProbability, prev) ? liveWinProbability : prev,
      );
    }
  }, [snapshot.phase, liveWinProbability]);

  return { ...snapshot, displayedWinProbability };
}
