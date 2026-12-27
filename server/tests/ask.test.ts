import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { answerQuestion, INSUFFICIENT_DATA } from '../src/ai/askEngine';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { DEMO_MATCH } from '../src/database/seed';
import { BallModel } from '../src/models/Ball';
import { MatchModel } from '../src/models/Match';

const originalKey = env.groqApiKey;

function sampleBalls() {
  return [
    { seq: 1, over: 0, ballInOver: 1, legalBall: true, runsOffBat: 6, extraRuns: 0, extraType: 'none', totalRuns: 6, wicket: false, batsman: 'A. Sharma', bowler: 'J. Patel', commentary: '' },
    { seq: 2, over: 0, ballInOver: 2, legalBall: true, runsOffBat: 4, extraRuns: 0, extraType: 'none', totalRuns: 4, wicket: false, batsman: 'R. Kohli', bowler: 'J. Patel', commentary: '' },
    { seq: 3, over: 0, ballInOver: 2, legalBall: false, runsOffBat: 0, extraRuns: 1, extraType: 'wide', totalRuns: 1, wicket: false, batsman: 'R. Kohli', bowler: 'M. Starc', commentary: '' },
    { seq: 4, over: 0, ballInOver: 3, legalBall: true, runsOffBat: 0, extraRuns: 0, extraType: 'none', totalRuns: 0, wicket: true, wicketType: 'bowled', batsman: 'R. Kohli', bowler: 'M. Starc', commentary: '' },
    { seq: 5, over: 0, ballInOver: 4, legalBall: true, runsOffBat: 2, extraRuns: 0, extraType: 'none', totalRuns: 2, wicket: false, batsman: 'S. Yadav', bowler: 'M. Starc', commentary: '' },
  ];
}

function mockDatabase(balls: unknown[] | null, match: unknown = DEMO_MATCH) {
  vi.spyOn(MatchModel, 'findOne').mockReturnValue({ exec: async () => match } as never);
  vi.spyOn(BallModel, 'find').mockReturnValue({
    sort: () => ({ lean: () => ({ exec: async () => balls ?? [] }) }),
  } as never);
}

afterEach(() => {
  env.groqApiKey = originalKey;
  vi.restoreAllMocks();
});

describe('Ask the Match (grounded answers)', () => {
  it('answers statistics strictly from stored balls', async () => {
    mockDatabase(sampleBalls());

    expect(await answerQuestion('demo', 'Who is the top scorer?')).toBe(
      'A. Sharma is the top scorer with 6 runs off 1 balls.',
    );
    expect(await answerQuestion('demo', 'Who took the most wickets?')).toBe(
      'M. Starc has taken 1 wicket(s) for 3 runs.',
    );
    expect(await answerQuestion('demo', 'What is the current score?')).toContain('13/1 after 0.4 overs');
    expect(await answerQuestion('demo', 'What is the run rate?')).toContain('19.5');
    expect(await answerQuestion('demo', 'How many extras?')).toContain('Total extras: 1 (1 wide)');
    expect(await answerQuestion('demo', 'How many fours and sixes?')).toContain('1 fours and 1 sixes');
    expect(await answerQuestion('demo', 'How many wickets have fallen?')).toBe('1 wicket(s) have fallen.');
  });

  it('refuses with the exact string when no data exists', async () => {
    mockDatabase([]);
    expect(await answerQuestion('demo', 'Who is the top scorer?')).toBe(INSUFFICIENT_DATA);
    mockDatabase(sampleBalls(), null);
    expect(await answerQuestion('missing', 'What is the score?')).toBe(INSUFFICIENT_DATA);
  });

  it('refuses questions that stored ball data cannot answer', async () => {
    mockDatabase(sampleBalls());
    expect(await answerQuestion('demo', 'Who won the toss?')).toBe(INSUFFICIENT_DATA);
    expect(await answerQuestion('demo', 'What will the final score be?')).toBe(INSUFFICIENT_DATA);
    expect(await answerQuestion('demo', 'What is the weather like?')).toBe(INSUFFICIENT_DATA);
  });

  it('uses Groq only when every number in its answer exists in stored facts', async () => {
    mockDatabase(sampleBalls());
    env.groqApiKey = 'test-key';

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({ choices: [{ message: { content: 'A. Sharma smashed 6 runs.' } }] }),
    } as Response);
    expect(await answerQuestion('demo', 'Describe the opening over.')).toBe(
      'A. Sharma smashed 6 runs.',
    );

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({ choices: [{ message: { content: 'A. Sharma scored 88 runs.' } }] }),
    } as Response);
    expect(await answerQuestion('demo', 'Describe the opening over.')).toBe(INSUFFICIENT_DATA);
  });
});

describe('POST /api/matches/:id/ask', () => {
  it('returns { answer } for a grounded question and 400 for invalid input', async () => {
    mockDatabase(sampleBalls());
    const app = createApp();

    const ok = await request(app)
      .post('/api/matches/demo/ask')
      .send({ question: 'What is the run rate?' });
    expect(ok.status).toBe(200);
    expect(ok.body.answer).toContain('19.5');

    const bad = await request(app).post('/api/matches/demo/ask').send({ question: '' });
    expect(bad.status).toBe(400);
  });
});
