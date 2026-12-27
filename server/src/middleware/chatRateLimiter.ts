import type { NextFunction, Request, Response } from 'express';

export const CHAT_MAX_MESSAGES = 5;
export const CHAT_WINDOW_MS = 10_000;

/** Sliding-window limiter: at most 5 chat messages per user per match in 10 seconds. */
export class ChatRateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly maxMessages = CHAT_MAX_MESSAGES,
    private readonly windowMs = CHAT_WINDOW_MS,
    private readonly now: () => number = Date.now,
  ) {}

  /** Returns remaining ms before the next message is permitted, or 0 when allowed. */
  retryAfterMs(key: string): number {
    const current = this.now();
    // Opportunistically prune expired keys when map grows large to bound memory usage.
    if (this.hits.size > 1000) {
      for (const [k, times] of this.hits.entries()) {
        if (times.every((t) => current - t >= this.windowMs)) {
          this.hits.delete(k);
        }
      }
    }
    const recent = (this.hits.get(key) ?? []).filter((time) => current - time < this.windowMs);
    if (recent.length >= this.maxMessages) {
      const oldest = recent[0];
      this.hits.set(key, recent);
      return Math.max(1, this.windowMs - (current - oldest));
    }
    recent.push(current);
    this.hits.set(key, recent);
    return 0;
  }

  reset(): void {
    this.hits.clear();
  }
}

export const chatRateLimiter = new ChatRateLimiter();

export function enforceChatRateLimit(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const key = `${String(req.params.id)}:${req.user.id}`;
  const retryMs = chatRateLimiter.retryAfterMs(key);
  if (retryMs > 0) {
    res.set('Retry-After', String(Math.ceil(retryMs / 1000)));
    res.status(429).json({ error: 'Too many chat messages. Slow down.' });
    return;
  }
  next();
}
