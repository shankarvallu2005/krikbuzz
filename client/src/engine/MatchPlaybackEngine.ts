import type { Ball, WinProbability } from '../types';
import { AnimationManager } from './AnimationManager';
import {
  BASE_PLAYBACK_TIMELINE_MS,
  computeBallTimingPlan,
  type OverMood,
} from './MatchPacingEngine';

export type PlaybackPhase =
  | 'idle'
  | 'prepare'
  | 'travel'
  | 'impact'
  | 'result'
  | 'replay'
  | 'scoreboard'
  | 'over'
  | 'playerStats'
  | 'winProbability'
  | 'commentary'
  | 'pause'
  | 'overBreak';

export type SpecialEvent =
  | 'four'
  | 'six'
  | 'wicket'
  | 'wide'
  | 'noball'
  | 'fifty'
  | 'hundred'
  | 'team200'
  | null;

export type WicketSequenceStep =
  | 'alert'
  | 'replay'
  | 'dismissed'
  | 'celebration'
  | 'walking_in'
  | null;

export interface OverBreakSummary {
  overNumber: number;
  score: string;
  runsInOver: number;
  runRate: number;
  partnershipRuns: number;
  partnershipBalls: number;
  durationMs: number;
  endsAt: number;
  winProbability: WinProbability | null;
}

export interface PlaybackSnapshot {
  phase: PlaybackPhase;
  statusText: string;
  activeBall: Ball | null;
  resultLabel: string;
  specialEvent: SpecialEvent;
  milestoneBanner: string | null;
  overMood: OverMood;
  wicketStep: WicketSequenceStep;
  replayActive: boolean;
  pauseDurationMs: number;
  overBreak: OverBreakSummary | null;
  /** Committed in exact sequence: Score → Over → Player Stats → Win Prob → Commentary */
  scoreboardBalls: Ball[];
  overBalls: Ball[];
  playerStatsBalls: Ball[];
  winProbCommitVersion: number;
  commentaryBalls: Ball[];
  newestOverSeq: number | null;
  highlightedCommentarySeq: number | null;
  dismissedBatter: string | null;
  incomingBatter: string | null;
  queueLength: number;
  /** Next queued delivery labels (e.g. ["18.2", "18.3", "18.4"]) for broadcast visibility. */
  queuedLabels: string[];
  scoreCommitVersion: number;
}

type Listener = (snapshot: PlaybackSnapshot) => void;

export const PHASE_TIMINGS_MS = {
  travel: BASE_PLAYBACK_TIMELINE_MS.travel,
} as const;

export function getResultLabel(ball: Ball): string {
  if (ball.wicket) return 'OUT';
  if (ball.extraType === 'wide') return 'WIDE';
  if (ball.extraType === 'noball') return 'NO BALL';
  if (ball.runsOffBat === 6) return 'SIX';
  if (ball.runsOffBat === 4) return 'FOUR';
  if (ball.totalRuns === 0) return 'DOT';
  return String(ball.totalRuns);
}

export function detectPrimarySpecial(ball: Ball): SpecialEvent {
  if (ball.wicket) return 'wicket';
  if (ball.runsOffBat === 6) return 'six';
  if (ball.runsOffBat === 4) return 'four';
  if (ball.extraType === 'wide') return 'wide';
  if (ball.extraType === 'noball') return 'noball';
  return null;
}

function detectMilestones(
  historyBefore: Ball[],
  ball: Ball,
): { event: SpecialEvent; banner: string | null } {
  const inningsHistory = historyBefore.filter((b) => b.innings === ball.innings);
  const prevTeamRuns =
    inningsHistory.length > 0 ? inningsHistory[inningsHistory.length - 1].scoreAfter.runs : 0;

  if (prevTeamRuns < 200 && ball.scoreAfter.runs >= 200) {
    return { event: 'team200', banner: 'TEAM 200!' };
  }

  if (ball.runsOffBat > 0) {
    const prevBatterRuns = inningsHistory
      .filter((b) => b.batsman === ball.batsman)
      .reduce((sum, b) => sum + b.runsOffBat, 0);
    const nextBatterRuns = prevBatterRuns + ball.runsOffBat;
    if (prevBatterRuns < 100 && nextBatterRuns >= 100) {
      return { event: 'hundred', banner: `${ball.batsman} · HUNDRED!` };
    }
    if (prevBatterRuns < 50 && nextBatterRuns >= 50) {
      return { event: 'fifty', banner: `${ball.batsman} · FIFTY!` };
    }
  }

  return { event: null, banner: null };
}

function buildOverBreakSummary(
  committedBalls: Ball[],
  finalBall: Ball,
  durationMs: number,
  winProbability: WinProbability | null,
): OverBreakSummary {
  const inningsBalls = committedBalls.filter((b) => b.innings === finalBall.innings);
  const thisOverBalls = inningsBalls.filter((b) => b.over === finalBall.over);
  const runsInOver = thisOverBalls.reduce((sum, b) => sum + b.totalRuns, 0);

  let lastWicketIdx = -1;
  for (let i = inningsBalls.length - 1; i >= 0; i -= 1) {
    if (inningsBalls[i].wicket) {
      lastWicketIdx = i;
      break;
    }
  }
  const stand = inningsBalls.slice(lastWicketIdx + 1);
  const partnershipRuns = stand.reduce((sum, b) => sum + b.totalRuns, 0);
  const partnershipBalls = stand.filter((b) => b.legalBall).length;

  return {
    overNumber: finalBall.over + 1,
    score: `${finalBall.scoreAfter.runs}/${finalBall.scoreAfter.wickets}`,
    runsInOver,
    runRate: finalBall.scoreAfter.runRate,
    partnershipRuns,
    partnershipBalls,
    durationMs,
    endsAt: Date.now() + durationMs,
    winProbability,
  };
}

function appendUnique(list: Ball[], ball: Ball): Ball[] {
  if (list.some((b) => b.seq === ball.seq)) return list;
  return [...list, ball].sort((a, b) => a.seq - b.seq).slice(-200);
}

function formatQueueLabels(queue: Ball[]): string[] {
  return queue.slice(0, 4).map((b) => `${b.over + 1}.${b.ballInOver}`);
}

/**
 * MatchPlaybackEngine — frontend-only FIFO Match Playback Queue.
 * Decouples the high-speed Socket.IO / simulator stream from the viewer's
 * television-broadcast pace:
 * - Never skips deliveries
 * - Never overlaps animations
 * - Never reorders sequence numbers
 * - Plays strictly one delivery at a time
 */
export class MatchPlaybackEngine {
  private readonly listeners = new Set<Listener>();
  private readonly queue: Ball[] = [];
  private readonly animationManager = new AnimationManager();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private initialized = false;
  private lastEnqueuedSeq = 0;
  private playing = false;
  private activeIsProtected = false;
  private disposed = false;
  private latestWinProb: WinProbability | null = null;

  private snapshot: PlaybackSnapshot = {
    phase: 'idle',
    statusText: 'Waiting for next delivery...',
    activeBall: null,
    resultLabel: '',
    specialEvent: null,
    milestoneBanner: null,
    overMood: 'Calm',
    wicketStep: null,
    replayActive: false,
    pauseDurationMs: 0,
    overBreak: null,
    scoreboardBalls: [],
    overBalls: [],
    playerStatsBalls: [],
    winProbCommitVersion: 0,
    commentaryBalls: [],
    newestOverSeq: null,
    highlightedCommentarySeq: null,
    dismissedBatter: null,
    incomingBatter: null,
    queueLength: 0,
    queuedLabels: [],
    scoreCommitVersion: 0,
  };

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): PlaybackSnapshot {
    return this.snapshot;
  }

  setWinProbability(wp: WinProbability | null): void {
    this.latestWinProb = wp;
  }

  /**
   * Pushes newly arrived Socket.IO deliveries into the ordered FIFO queue.
   * Does NOT update the UI immediately — playback drains strictly one by one.
   */
  ingestBalls(balls: Ball[]): void {
    if (this.disposed || balls.length === 0) return;

    // Initial page load hydrates existing history cleanly without replaying the entire match
    if (!this.initialized) {
      this.initialized = true;
      const sorted = [...balls].sort((a, b) => a.seq - b.seq);
      const last = sorted[sorted.length - 1];
      this.lastEnqueuedSeq = last.seq;
      this.animationManager.seed(sorted);
      this.update({
        scoreboardBalls: sorted,
        overBalls: sorted,
        playerStatsBalls: sorted,
        commentaryBalls: sorted,
        queueLength: 0,
        queuedLabels: [],
      });
      return;
    }

    // Apply async AI commentary text updates to already-shown balls without re-animating
    const bySeq = new Map<number, Ball>();
    for (const ball of balls) bySeq.set(ball.seq, ball);
    let updated = false;
    const syncedCommentary = this.snapshot.commentaryBalls.map((existing) => {
      const fresh = bySeq.get(existing.seq);
      if (fresh && fresh.commentary !== existing.commentary) {
        updated = true;
        return fresh;
      }
      return existing;
    });
    if (updated) {
      this.update({ commentaryBalls: syncedCommentary });
    }

    // Strictly enqueue only deliveries with seq > lastEnqueuedSeq, sorted ascending
    const incoming = balls
      .filter((b) => b.seq > this.lastEnqueuedSeq)
      .sort((a, b) => a.seq - b.seq);

    if (incoming.length === 0) return;

    for (const ball of incoming) {
      this.lastEnqueuedSeq = ball.seq;
      this.queue.push(ball);
    }

    // Never interrupt an active wicket or boundary animation.
    // Only trim stale regular deliveries if a large burst builds up while idle/non-protected.
    if (!this.activeIsProtected && this.queue.length > 3) {
      const catchUp = this.queue.splice(0, this.queue.length - 1);
      let nextScoreboard = this.snapshot.scoreboardBalls;
      let nextOver = this.snapshot.overBalls;
      let nextStats = this.snapshot.playerStatsBalls;
      let nextComm = this.snapshot.commentaryBalls;
      for (const ball of catchUp) {
        nextScoreboard = appendUnique(nextScoreboard, ball);
        nextOver = appendUnique(nextOver, ball);
        nextStats = appendUnique(nextStats, ball);
        nextComm = appendUnique(nextComm, ball);
      }
      this.update({
        scoreboardBalls: nextScoreboard,
        overBalls: nextOver,
        playerStatsBalls: nextStats,
        commentaryBalls: nextComm,
        scoreCommitVersion: this.snapshot.scoreCommitVersion + 1,
        winProbCommitVersion: this.snapshot.winProbCommitVersion + 1,
      });
    }

    this.update({
      queueLength: this.queue.length,
      queuedLabels: formatQueueLabels(this.queue),
    });

    if (!this.playing) {
      this.playNext();
    }
  }

  private schedule(ms: number, fn: () => void): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (!this.disposed) fn();
    }, Math.max(80, Math.round(ms)));
  }

  private playNext(): void {
    const next = this.queue.shift();
    if (!next) {
      this.playing = false;
      this.activeIsProtected = false;
      this.update({
        phase: 'idle',
        statusText: 'Waiting for next delivery...',
        activeBall: null,
        resultLabel: '',
        specialEvent: null,
        milestoneBanner: null,
        wicketStep: null,
        replayActive: false,
        overBreak: null,
        pauseDurationMs: 0,
        queueLength: 0,
        queuedLabels: [],
      });
      return;
    }

    this.playing = true;
    const directives = this.animationManager.evaluate(next);
    const historyBefore = this.snapshot.scoreboardBalls;
    const plan = computeBallTimingPlan(historyBefore, next);
    this.activeIsProtected = plan.isWicket || plan.isBoundary;
    const milestone = detectMilestones(historyBefore, next);
    const primarySpecial = detectPrimarySpecial(next);
    const effectiveSpecial: SpecialEvent =
      directives.animateWicket || !next.wicket ? (milestone.event ?? primarySpecial) : null;
    const resultLabel = getResultLabel(next);

    const incomingBatter =
      this.snapshot.dismissedBatter && next.batsman !== this.snapshot.dismissedBatter
        ? next.batsman
        : null;

    // 1. Prepare (300ms)
    this.update({
      phase: 'prepare',
      statusText: 'Bowler running in...',
      activeBall: next,
      resultLabel,
      specialEvent: null,
      milestoneBanner: null,
      overMood: plan.overMood,
      wicketStep: null,
      replayActive: false,
      overBreak: null,
      dismissedBatter: incomingBatter ? this.snapshot.dismissedBatter : null,
      incomingBatter,
      queueLength: this.queue.length,
      queuedLabels: formatQueueLabels(this.queue),
    });

    // 2. Ball travels (700ms)
    this.schedule(plan.prepareMs, () => {
      this.update({
        phase: 'travel',
        statusText:
          next.runsOffBat === 6
            ? 'Ball in the air...'
            : `${next.bowler} to ${next.batsman}`,
      });

      // 3. Impact (700ms)
      this.schedule(plan.travelMs, () => {
        this.update({
          phase: 'impact',
          statusText: next.wicket ? 'WICKET!' : `${next.bowler} to ${next.batsman}`,
        });

        // 4. Result appears (1200ms)
        this.schedule(plan.impactMs, () => {
          this.update({
            phase: 'result',
            statusText:
              milestone.banner ?? (next.wicket ? 'WICKET!' : `${resultLabel}!`),
            specialEvent: effectiveSpecial,
            milestoneBanner: milestone.banner,
            wicketStep: next.wicket ? 'alert' : null,
          });

          const commitPipeline = () => {
            const nextScoreboard = appendUnique(this.snapshot.scoreboardBalls, next);

            // 4. Score updates
            this.update({
              phase: 'scoreboard',
              replayActive: false,
              wicketStep: null,
              statusText: `${next.bowler} to ${next.batsman}`,
              scoreboardBalls: nextScoreboard,
              scoreCommitVersion: this.snapshot.scoreCommitVersion + 1,
              dismissedBatter: next.wicket ? next.batsman : null,
              incomingBatter: next.wicket ? null : this.snapshot.incomingBatter,
            });

            // 5. Player statistics update
            this.schedule(plan.scoreboardMs, () => {
              this.update({
                phase: 'playerStats',
                playerStatsBalls: appendUnique(this.snapshot.playerStatsBalls, next),
                statusText: `Ball ${next.over}.${next.ballInOver}`,
              });

              // 6. Current over updates
              this.schedule(plan.playerStatsMs, () => {
                this.update({
                  phase: 'over',
                  overBalls: appendUnique(this.snapshot.overBalls, next),
                  newestOverSeq: next.seq,
                  statusText: `Ball ${next.over}.${next.ballInOver}`,
                });

                // Update Win Probability before final commentary slide-in
                this.schedule(plan.overMs, () => {
                  this.update({
                    phase: 'winProbability',
                    winProbCommitVersion: this.snapshot.winProbCommitVersion + 1,
                    statusText: `Ball ${next.over}.${next.ballInOver}`,
                  });

                  // 7. Commentary slides in
                  this.schedule(plan.winProbMs, () => {
                    this.update({
                      phase: 'commentary',
                      commentaryBalls: appendUnique(this.snapshot.commentaryBalls, next),
                      highlightedCommentarySeq: next.seq,
                      statusText: `${next.bowler} to ${next.batsman}`,
                    });

                    // 8. Brief pause (protected animation finishes here)
                    this.schedule(plan.commentaryMs, () => {
                      this.activeIsProtected = false;
                      this.update({
                        phase: 'pause',
                        pauseDurationMs: plan.audiencePauseMs,
                        statusText: plan.endsOver ? 'End of Over' : `${next.bowler} to ${next.batsman}`,
                      });

                      // End of Over extended summary break
                      this.schedule(plan.audiencePauseMs, () => {
                        if (plan.endsOver && plan.overBreakMs > 0) {
                          const summary = buildOverBreakSummary(
                            nextScoreboard,
                            next,
                            plan.overBreakMs,
                            this.latestWinProb,
                          );
                          this.update({
                            phase: 'overBreak',
                            overBreak: summary,
                            statusText: 'End of Over',
                          });
                          this.schedule(plan.overBreakMs, () => {
                            this.update({ overBreak: null });
                            this.playNext();
                          });
                        } else {
                          // 11. Next delivery
                          this.playNext();
                        }
                      });
                    });
                  });
                });
              });
            });
          };

          const handleSpecialEvents = () => {
            if (plan.replayMs <= 0) {
              commitPipeline();
              return;
            }
            if (next.wicket) {
              const part = Math.round(plan.replayMs / 4);
              this.update({
                phase: 'replay',
                replayActive: true,
                wicketStep: 'replay',
                statusText: 'WICKET!',
              });
              this.schedule(part, () => {
                this.update({
                  wicketStep: 'dismissed',
                  statusText: `${next.batsman} OUT`,
                });
                this.schedule(part, () => {
                  this.update({
                    wicketStep: 'celebration',
                    statusText: `${next.bowler} strikes!`,
                  });
                  this.schedule(part, () => {
                    this.update({
                      wicketStep: 'walking_in',
                      replayActive: false,
                      statusText: 'New batter walking in...',
                    });
                    this.schedule(plan.replayMs - part * 3, commitPipeline);
                  });
                });
              });
              return;
            }

            // Boundary replay pause
            this.update({
              phase: 'replay',
              replayActive: true,
              statusText: `${resultLabel}!`,
            });
            this.schedule(plan.replayMs, () => {
              this.update({ replayActive: false });
              commitPipeline();
            });
          };

          this.schedule(plan.resultMs, handleSpecialEvents);
        });
      });
    });
  }

  private update(patch: Partial<PlaybackSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) listener(this.snapshot);
  }

  dispose(): void {
    this.disposed = true;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.listeners.clear();
    this.animationManager.reset();
  }
}
