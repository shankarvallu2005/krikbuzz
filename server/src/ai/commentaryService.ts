import type { BallPayload } from '../types';
import { askGroq } from './groqClient';

/** Deterministic one-liner built strictly from the delivery fields. */
export function buildGroundedCommentary(ball: BallPayload): string {
  const lead = ball.wicket
    ? `WICKET! ${ball.batsman} is out (${ball.wicketType || 'dismissed'})`
    : ball.totalRuns >= 6
      ? 'SIX!'
      : ball.totalRuns === 4
        ? 'FOUR!'
        : ball.totalRuns > 0
          ? `${ball.totalRuns} run${ball.totalRuns === 1 ? '' : 's'}`
          : 'Dot ball';

  const extra = ball.extraType !== 'none' ? ` · ${ball.extraType} (+${ball.extraRuns})` : '';
  return `${lead}${extra} · ${ball.bowler} to ${ball.batsman}. ${ball.scoreAfter.runs}/${ball.scoreAfter.wickets} in ${ball.scoreAfter.overs} overs.`;
}

/** Ensures the LLM never introduces a statistic absent from the ball facts. */
function numbersAreGrounded(text: string, facts: string): boolean {
  const answerNumbers = text.match(/\d+(?:\.\d+)?/g) ?? [];
  const factNumbers = new Set(facts.match(/\d+(?:\.\d+)?/g) ?? []);
  return answerNumbers.every((number) => factNumbers.has(number));
}

/** Generates one line of AI commentary from ball data only; falls back safely. */
export async function generateAiCommentary(ball: BallPayload): Promise<string> {
  const fallback = buildGroundedCommentary(ball);
  const facts = JSON.stringify({
    runsOffBat: ball.runsOffBat,
    extraRuns: ball.extraRuns,
    extraType: ball.extraType,
    totalRuns: ball.totalRuns,
    wicket: ball.wicket,
    wicketType: ball.wicketType,
    batsman: ball.batsman,
    bowler: ball.bowler,
    over: ball.over,
    ballInOver: ball.ballInOver,
    score: ball.scoreAfter,
  });

  const response = await askGroq(
    [
      {
        role: 'system',
        content:
          'You are a cricket commentator like Cricbuzz or ESPNcricinfo. Write exactly one vivid short sentence (max 20 words) about the delivery. Use ONLY the provided facts. Do not invent names, numbers or events. No markdown.',
      },
      { role: 'user', content: facts },
    ],
    1500,
  );

  if (!response) return fallback;
  const oneLine = response.split('\n')[0].trim();
  if (!oneLine || !numbersAreGrounded(oneLine, facts)) return fallback;
  return oneLine;
}
