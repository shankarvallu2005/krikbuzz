import { simulateNextBall } from './MatchEngine';

export const BALL_INTERVAL_MS = 3000;

const activeTimers = new Map<string, NodeJS.Timeout>();

/**
 * Singleton match scheduler.
 * If a scheduler is already running for matchId, stops the previous interval first
 * so duplicate timers or double-emitted balls are impossible.
 */
export function startMatchScheduler(
  matchId = 'demo',
  intervalMs = BALL_INTERVAL_MS,
): NodeJS.Timeout {
  const existing = activeTimers.get(matchId);
  if (existing) {
    clearInterval(existing);
    activeTimers.delete(matchId);
  }

  const timer = setInterval(() => {
    void simulateNextBall(matchId).catch((error) => {
      console.error('[ERROR] Match scheduler tick failed', error);
    });
  }, intervalMs);

  activeTimers.set(matchId, timer);
  return timer;
}

export function stopMatchScheduler(matchId = 'demo', timer?: NodeJS.Timeout): void {
  const active = activeTimers.get(matchId);
  if (timer) {
    clearInterval(timer);
    if (active === timer) activeTimers.delete(matchId);
    return;
  }
  if (active) {
    clearInterval(active);
    activeTimers.delete(matchId);
  }
}

export function stopSchedulerByTimer(timer: NodeJS.Timeout, matchId?: string): void {
  clearInterval(timer);
  if (matchId) {
    if (activeTimers.get(matchId) === timer) activeTimers.delete(matchId);
    return;
  }
  for (const [id, active] of activeTimers.entries()) {
    if (active === timer) activeTimers.delete(id);
  }
}

export function isMatchSchedulerRunning(matchId = 'demo'): boolean {
  return activeTimers.has(matchId);
}

export function getActiveSchedulerCount(): number {
  return activeTimers.size;
}
