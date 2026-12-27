import type { Ball } from '../types';

export interface BallAnimationDirectives {
  seq: number;
  animateBall: boolean;
  animateScore: boolean;
  animateCommentary: boolean;
  animateWicket: boolean;
}

/**
 * Centralized AnimationManager — single authority that decides which animations
 * may run for an incoming delivery, prevents overlapping animations, and ignores
 * duplicate triggers for the same sequence number.
 */
export class AnimationManager {
  private lastProcessedSeq = -1;
  private lastScoreKey = '';
  private busyUntil = 0;
  private readonly animatedCommentarySeqs = new Set<number>();

  evaluate(ball: Ball, now = Date.now()): BallAnimationDirectives {
    // Ignore duplicate triggers for an already-processed ball
    if (ball.seq <= this.lastProcessedSeq) {
      return {
        seq: ball.seq,
        animateBall: false,
        animateScore: false,
        animateCommentary: false,
        animateWicket: false,
      };
    }

    this.lastProcessedSeq = ball.seq;
    const isBusy = now < this.busyUntil;
    const scoreKey = `${ball.innings}:${ball.scoreAfter.runs}/${ball.scoreAfter.wickets}`;
    const scoreChanged = scoreKey !== this.lastScoreKey;
    this.lastScoreKey = scoreKey;

    const alreadyAnimatedCommentary = this.animatedCommentarySeqs.has(ball.seq);
    if (!alreadyAnimatedCommentary) {
      this.animatedCommentarySeqs.add(ball.seq);
      if (this.animatedCommentarySeqs.size > 300) {
        const oldest = this.animatedCommentarySeqs.values().next().value;
        if (typeof oldest === 'number') this.animatedCommentarySeqs.delete(oldest);
      }
    }

    // Prevent overlapping stage animations by locking a short cooldown window
    const animateBall = !isBusy;
    const animateWicket = !isBusy && ball.wicket;
    if (animateBall) {
      this.busyUntil = now + (ball.wicket ? 1600 : 900);
    }

    return {
      seq: ball.seq,
      animateBall,
      animateScore: scoreChanged,
      animateCommentary: !alreadyAnimatedCommentary,
      animateWicket,
    };
  }

  seed(balls: Ball[]): void {
    if (balls.length === 0) return;
    const last = balls[balls.length - 1];
    this.lastProcessedSeq = last.seq;
    this.lastScoreKey = `${last.innings}:${last.scoreAfter.runs}/${last.scoreAfter.wickets}`;
    for (const ball of balls) {
      this.animatedCommentarySeqs.add(ball.seq);
    }
  }

  reset(): void {
    this.lastProcessedSeq = -1;
    this.lastScoreKey = '';
    this.busyUntil = 0;
    this.animatedCommentarySeqs.clear();
  }
}
