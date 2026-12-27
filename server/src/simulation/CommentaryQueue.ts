import { buildGroundedCommentary, generateAiCommentary } from '../ai/commentaryService';
import { socketRegistry } from '../socket/registry';
import { emitToMatch } from '../socket/socketIo';
import type { BallPayload } from '../types';
import { updateBallCommentary } from './Persistence';

/**
 * Generates grounded commentary synchronously and queues non-blocking
 * Groq enhancement asynchronously. Never delays ball emission.
 */
export function buildInstantCommentary(ball: BallPayload): string {
  return buildGroundedCommentary(ball);
}

export function enqueueCommentaryEnhancement(ball: BallPayload): void {
  const snapshot: BallPayload = { ...ball };
  void generateAiCommentary(snapshot)
    .then(async (commentary) => {
      if (!commentary || commentary === snapshot.commentary) return;
      await updateBallCommentary(snapshot.matchId, snapshot.seq, commentary);
      if (socketRegistry.io) {
        emitToMatch(socketRegistry.io, snapshot.matchId, 'commentary', {
          seq: snapshot.seq,
          matchId: snapshot.matchId,
          commentary,
        });
      }
    })
    .catch((error) => {
      console.error('[ERROR] Async AI commentary failed', error);
    });
}
