import { BallModel, type BallDocument } from '../models/Ball';
import { MatchModel, type MatchDocument } from '../models/Match';
import { scoreAtLegalBalls } from '../utils/score';
import { askGroq } from './groqClient';

export const INSUFFICIENT_DATA = "I don't have enough match data.";

interface BatterStats {
  name: string;
  runs: number;
  ballsFaced: number;
  fours: number;
  sixes: number;
}

interface BowlerStats {
  name: string;
  runsConceded: number;
  wickets: number;
  legalBalls: number;
}

export interface MatchFacts {
  title: string;
  status: string;
  runs: number;
  wickets: number;
  overs: string;
  legalBalls: number;
  runRate: number;
  deliveries: number;
  extras: number;
  extrasByType: Record<string, number>;
  fours: number;
  sixes: number;
  currentBatsman: string;
  currentBowler: string;
  batters: BatterStats[];
  bowlers: BowlerStats[];
  overRuns: Array<{ over: number; runs: number }>;
  recentBalls: Array<{ seq: number; totalRuns: number; wicket: boolean; commentary: string }>;
}

/** Derives every statistic exclusively from persisted deliveries. */
export function buildMatchFacts(balls: BallDocument[], match: MatchDocument): MatchFacts {
  const batters = new Map<string, BatterStats>();
  const bowlers = new Map<string, BowlerStats>();
  const extrasByType: Record<string, number> = {};
  const overRuns = new Map<number, number>();

  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  let extras = 0;
  let fours = 0;
  let sixes = 0;

  for (const ball of balls) {
    runs += ball.totalRuns;
    extras += ball.extraRuns;
    if (ball.extraType !== 'none') {
      extrasByType[ball.extraType] = (extrasByType[ball.extraType] ?? 0) + ball.extraRuns;
    }
    if (ball.legalBall) legalBalls += 1;
    if (ball.wicket) wickets += 1;
    if (ball.runsOffBat === 4) fours += 1;
    if (ball.runsOffBat === 6) sixes += 1;
    overRuns.set(ball.over, (overRuns.get(ball.over) ?? 0) + ball.totalRuns);

    const batter = batters.get(ball.batsman) ?? {
      name: ball.batsman,
      runs: 0,
      ballsFaced: 0,
      fours: 0,
      sixes: 0,
    };
    batter.runs += ball.runsOffBat;
    if (ball.legalBall) batter.ballsFaced += 1;
    if (ball.runsOffBat === 4) batter.fours += 1;
    if (ball.runsOffBat === 6) batter.sixes += 1;
    batters.set(ball.batsman, batter);

    const bowler = bowlers.get(ball.bowler) ?? {
      name: ball.bowler,
      runsConceded: 0,
      wickets: 0,
      legalBalls: 0,
    };
    bowler.runsConceded += ball.totalRuns;
    if (ball.wicket) bowler.wickets += 1;
    if (ball.legalBall) bowler.legalBalls += 1;
    bowlers.set(ball.bowler, bowler);
  }

  const score = scoreAtLegalBalls(runs, wickets, legalBalls);
  const sortedBatters = [...batters.values()].sort(
    (a, b) => b.runs - a.runs || a.name.localeCompare(b.name),
  );
  const sortedBowlers = [...bowlers.values()].sort(
    (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded,
  );

  return {
    title: match.title,
    status: match.status,
    runs: score.runs,
    wickets: score.wickets,
    overs: score.overs,
    legalBalls,
    runRate: score.runRate,
    deliveries: balls.length,
    extras,
    extrasByType,
    fours,
    sixes,
    currentBatsman: match.currentBatsman,
    currentBowler: match.currentBowler,
    batters: sortedBatters,
    bowlers: sortedBowlers,
    overRuns: [...overRuns.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([over, overTotal]) => ({ over, runs: overTotal })),
    recentBalls: balls.slice(-6).map((ball) => ({
      seq: ball.seq,
      totalRuns: ball.totalRuns,
      wicket: ball.wicket,
      commentary: ball.commentary,
    })),
  };
}

function groundedAnswer(facts: MatchFacts, question: string): string | null {
  const q = question.toLowerCase();
  const last = facts.recentBalls[facts.recentBalls.length - 1];
  const lastOver = facts.overRuns[facts.overRuns.length - 1];
  const topScorer = facts.batters[0];
  const topBowler = facts.bowlers[0];

  if (
    /\b(toss|weather|pitch report|injury|injured|will|would|final score|at the end|who won|winner|predict|forecast|next over)\b/.test(
      q,
    )
  ) {
    return null;
  }
  if (/\b(top scorer|highest scorer|most runs|best batter|top bat)\b/.test(q)) {
    return topScorer
      ? `${topScorer.name} is the top scorer with ${topScorer.runs} runs off ${topScorer.ballsFaced} balls.`
      : null;
  }
  if (/\b(top wicket|most wickets|best bowler|wicket taker)\b/.test(q)) {
    return topBowler?.wickets
      ? `${topBowler.name} has taken ${topBowler.wickets} wicket(s) for ${topBowler.runsConceded} runs.`
      : null;
  }
  if (/\b(who is batting|who is at the crease|current batter|striker)\b/.test(q)) {
    return `${facts.currentBatsman} is on strike.`;
  }
  if (/\b(who is bowling|current bowler)\b/.test(q)) {
    return `${facts.currentBowler} is bowling.`;
  }
  if (/\b(run rate|crr|scoring rate)\b/.test(q)) {
    return `The current run rate is ${facts.runRate} runs per over.`;
  }
  if (/\b(extras?|wides?|no.?balls?|byes?|leg.?byes?)\b/.test(q)) {
    const breakdown = Object.entries(facts.extrasByType)
      .map(([type, value]) => `${value} ${type}${value === 1 ? '' : 's'}`)
      .join(', ');
    return `Total extras: ${facts.extras}${breakdown ? ` (${breakdown})` : ''}.`;
  }
  if (/\b(six|sixes|four|fours|boundary|boundaries)\b/.test(q)) {
    return `There have been ${facts.fours} fours and ${facts.sixes} sixes.`;
  }
  if (/\b(last over|previous over|this over)\b/.test(q)) {
    return lastOver ? `Over ${lastOver.over + 1} went for ${lastOver.runs} run(s).` : null;
  }
  if (/\b(last ball|last delivery|recent ball|what happened)\b/.test(q)) {
    return last
      ? `Last ball (seq ${last.seq}): ${last.totalRuns} run(s)${last.wicket ? ', wicket' : ''}.`
      : null;
  }
  if (/\b(overs|legal balls|deliveries|how many balls)\b/.test(q)) {
    return `${facts.overs} overs (${facts.legalBalls} legal balls, ${facts.deliveries} deliveries).`;
  }
  if (/\b(wicket|wickets|how many out)\b/.test(q)) {
    return `${facts.wickets} wicket(s) have fallen.`;
  }
  if (/\b(score|runs|how many|current)\b/.test(q)) {
    return `${facts.title}: ${facts.runs}/${facts.wickets} after ${facts.overs} overs, run rate ${facts.runRate}.`;
  }
  return null;
}

/** Optional LLM phrasing that is rejected unless every number exists in stored facts. */
async function tryGroundedLlm(facts: MatchFacts, question: string): Promise<string> {
  const factsText = JSON.stringify(facts);
  const answer = await askGroq(
    [
      {
        role: 'system',
        content:
          'Answer the cricket question using ONLY the JSON facts provided. Never invent numbers or names. If the answer is not in the facts, reply exactly: "I don\'t have enough match data." One short sentence, no markdown.',
      },
      { role: 'user', content: `Facts: ${factsText}\nQuestion: ${question}` },
    ],
    2000,
  );
  if (!answer) return INSUFFICIENT_DATA;
  if (answer.includes(INSUFFICIENT_DATA)) return INSUFFICIENT_DATA;
  const factNumbers = new Set(factsText.match(/\d+(?:\.\d+)?/g) ?? []);
  const answerNumbers = answer.match(/\d+(?:\.\d+)?/g) ?? [];
  if (!answerNumbers.every((number) => factNumbers.has(number))) return INSUFFICIENT_DATA;
  return answer.split('\n')[0].trim();
}

export async function answerQuestion(matchId: string, question: string): Promise<string> {
  const [match, balls] = await Promise.all([
    MatchModel.findOne({ matchId }).exec(),
    BallModel.find({ matchId }).sort({ seq: 1 }).lean().exec(),
  ]);
  if (!match || balls.length === 0) return INSUFFICIENT_DATA;

  const facts = buildMatchFacts(balls as unknown as BallDocument[], match);
  const deterministic = groundedAnswer(facts, question);
  if (deterministic) return deterministic;
  return tryGroundedLlm(facts, question);
}
