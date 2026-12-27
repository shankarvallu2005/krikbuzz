import { askGroq } from '../ai/groqClient';
import type { BallDocument } from '../models/Ball';
import { calculateMomentum, type AnalyticsBallLike, type MomentumOutput } from './momentumEngine';

export type TimelineTriggerType =
  | 'wicket'
  | 'six'
  | 'fifty'
  | 'hundred'
  | 'end_of_over'
  | 'innings_end';

export interface AiMatchInsight {
  turningPoint: string;
  momentumShift: string;
  keyPerformer: string;
  shortInsight: string;
}

export interface TimelineEvent {
  id: string;
  seq: number;
  innings: number;
  overLabel: string;
  type: TimelineTriggerType;
  headline: string;
  insight: AiMatchInsight;
  momentumScore: number;
  timestamp: string;
}

const MAX_TIMELINE_EVENTS = 60;
const timelines = new Map<string, TimelineEvent[]>();

type TimelineBallLike = AnalyticsBallLike & Pick<BallDocument, 'timestamp'>;

function toOverLabel(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

function groundedNumbersOk(text: string, factsText: string): boolean {
  const answerNums = text.match(/\d+(?:\.\d+)?/g) ?? [];
  const factNums = new Set(factsText.match(/\d+(?:\.\d+)?/g) ?? []);
  return answerNums.every((n) => factNums.has(n));
}

/** Detects which milestone/key event triggers fired on the latest delivery. */
export function detectTimelineTriggers(
  inningsBalls: AnalyticsBallLike[],
  maxOvers: number,
): TimelineTriggerType[] {
  if (inningsBalls.length === 0) return [];
  const latest = inningsBalls[inningsBalls.length - 1];
  const triggers: TimelineTriggerType[] = [];

  if (latest.wicket) triggers.push('wicket');
  if (latest.runsOffBat === 6) triggers.push('six');

  // Batter milestone checks (50 / 100 crossed on this exact delivery)
  if (latest.runsOffBat > 0) {
    const batterRunsAfter = inningsBalls
      .filter((b) => b.batsman === latest.batsman)
      .reduce((sum, b) => sum + b.runsOffBat, 0);
    const batterRunsBefore = batterRunsAfter - latest.runsOffBat;
    if (batterRunsBefore < 100 && batterRunsAfter >= 100) triggers.push('hundred');
    else if (batterRunsBefore < 50 && batterRunsAfter >= 50) triggers.push('fifty');
  }

  const legalBalls = inningsBalls.filter((b) => b.legalBall).length;
  const wicketsLost = inningsBalls.filter((b) => b.wicket).length;
  const overEnded = latest.legalBall && legalBalls > 0 && legalBalls % 6 === 0;
  const inningsEnded = wicketsLost >= 10 || legalBalls >= maxOvers * 6;

  if (inningsEnded) triggers.push('innings_end');
  else if (overEnded) triggers.push('end_of_over');

  return triggers;
}

function buildFallbackHeadline(
  type: TimelineTriggerType,
  ball: AnalyticsBallLike,
  totalRuns: number,
  wicketsLost: number,
  battingTeam: string,
): string {
  switch (type) {
    case 'wicket':
      return `${ball.batsman} out (${ball.wicketType || 'dismissed'}) to ${ball.bowler}.`;
    case 'six':
      return `${ball.batsman} hits a six off ${ball.bowler}.`;
    case 'hundred':
      return `${ball.batsman} reaches a century for ${battingTeam}!`;
    case 'fifty':
      return `${ball.batsman} brings up a half-century for ${battingTeam}!`;
    case 'end_of_over':
      return `End of over ${ball.over + 1}: ${battingTeam} ${totalRuns}/${wicketsLost}.`;
    case 'innings_end':
      return `${battingTeam} finish on ${totalRuns}/${wicketsLost}.`;
  }
}

function buildFallbackInsight(
  type: TimelineTriggerType,
  ball: AnalyticsBallLike,
  momentum: MomentumOutput,
  totalRuns: number,
  wicketsLost: number,
  battingTeam: string,
): AiMatchInsight {
  if (type === 'wicket') {
    return {
      turningPoint: `${ball.bowler} removes ${ball.batsman}.`,
      momentumShift: `Momentum shifts toward the bowling side (${momentum.level}).`,
      keyPerformer: ball.bowler,
      shortInsight: `${battingTeam} stand at ${totalRuns}/${wicketsLost} after the breakthrough.`,
    };
  }
  if (type === 'six') {
    return {
      turningPoint: `${ball.batsman} clears the ropes off ${ball.bowler}.`,
      momentumShift: `Momentum surges to ${momentum.score}/100 (${momentum.level}).`,
      keyPerformer: ball.batsman,
      shortInsight: `${battingTeam} push to ${totalRuns}/${wicketsLost}.`,
    };
  }
  if (type === 'fifty' || type === 'hundred') {
    const milestone = type === 'hundred' ? 100 : 50;
    return {
      turningPoint: `${ball.batsman} passes ${milestone} runs.`,
      momentumShift: `Batting momentum sits at ${momentum.score}/100 (${momentum.level}).`,
      keyPerformer: ball.batsman,
      shortInsight: `${battingTeam} reach ${totalRuns}/${wicketsLost}.`,
    };
  }
  if (type === 'innings_end') {
    return {
      turningPoint: `${battingTeam} close the innings on ${totalRuns}/${wicketsLost}.`,
      momentumShift: `Closing momentum: ${momentum.score}/100 (${momentum.level}).`,
      keyPerformer: ball.batsman,
      shortInsight: `Innings complete at ${totalRuns}/${wicketsLost}.`,
    };
  }
  return {
    turningPoint: `Over ${ball.over + 1} completed with ${totalRuns}/${wicketsLost} on the board.`,
    momentumShift: `Momentum ${momentum.level} (${momentum.score}/100).`,
    keyPerformer: ball.bowler,
    shortInsight: momentum.reason,
  };
}

/** Optionally enriches a triggered event with Groq while enforcing strict fact grounding. */
async function generateTriggerInsight(
  type: TimelineTriggerType,
  ball: AnalyticsBallLike,
  momentum: MomentumOutput,
  totalRuns: number,
  wicketsLost: number,
  battingTeam: string,
): Promise<AiMatchInsight> {
  const fallback = buildFallbackInsight(type, ball, momentum, totalRuns, wicketsLost, battingTeam);
  const facts = {
    eventType: type,
    battingTeam,
    batsman: ball.batsman,
    bowler: ball.bowler,
    totalRuns,
    wicketsLost,
    momentumScore: momentum.score,
    momentumLevel: momentum.level,
    wicketType: ball.wicketType,
  };
  const factsText = JSON.stringify(facts);
  const raw = await askGroq(
    [
      {
        role: 'system',
        content:
          'Reply ONLY with strict JSON having keys: turningPoint, momentumShift, keyPerformer, shortInsight. Each value must be under 15 words. Use ONLY the provided JSON facts. Never invent any numbers.',
      },
      { role: 'user', content: factsText },
    ],
    1500,
  );
  if (!raw) return fallback;
  try {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return fallback;
    const parsed = JSON.parse(match[0]) as Partial<AiMatchInsight>;
    const candidate: AiMatchInsight = {
      turningPoint: String(parsed.turningPoint ?? '').trim() || fallback.turningPoint,
      momentumShift: String(parsed.momentumShift ?? '').trim() || fallback.momentumShift,
      keyPerformer: String(parsed.keyPerformer ?? '').trim() || fallback.keyPerformer,
      shortInsight: String(parsed.shortInsight ?? '').trim() || fallback.shortInsight,
    };
    const combined = `${candidate.turningPoint} ${candidate.momentumShift} ${candidate.shortInsight}`;
    if (!groundedNumbersOk(combined, factsText)) return fallback;
    return candidate;
  } catch {
    return fallback;
  }
}

/** Evaluates a single delivery for trigger events and records any generated timeline entries. */
export async function recordTimelineForLatestBall(
  matchId: string,
  inningsBalls: TimelineBallLike[],
  maxOvers: number,
  battingTeam: string,
  momentum: MomentumOutput,
  useLlm = true,
): Promise<TimelineEvent[]> {
  const triggers = detectTimelineTriggers(inningsBalls, maxOvers);
  if (triggers.length === 0) return [];

  const latest = inningsBalls[inningsBalls.length - 1];
  const totalRuns = inningsBalls.reduce((sum, b) => sum + b.totalRuns, 0);
  const wicketsLost = inningsBalls.filter((b) => b.wicket).length;
  const legalBalls = inningsBalls.filter((b) => b.legalBall).length;
  const overLabel = toOverLabel(legalBalls);
  const timestamp =
    latest.timestamp instanceof Date ? latest.timestamp.toISOString() : new Date().toISOString();

  const existing = timelines.get(matchId) ?? [];
  const created: TimelineEvent[] = [];

  for (const type of triggers) {
    const id = `${matchId}:${latest.seq}:${type}`;
    if (existing.some((event) => event.id === id)) continue;

    const headline = buildFallbackHeadline(type, latest, totalRuns, wicketsLost, battingTeam);
    const insight = useLlm
      ? await generateTriggerInsight(type, latest, momentum, totalRuns, wicketsLost, battingTeam)
      : buildFallbackInsight(type, latest, momentum, totalRuns, wicketsLost, battingTeam);

    const event: TimelineEvent = {
      id,
      seq: latest.seq,
      innings: latest.innings,
      overLabel,
      type,
      headline,
      insight,
      momentumScore: momentum.score,
      timestamp,
    };
    created.push(event);
  }

  if (created.length > 0) {
    const merged = [...existing, ...created].slice(-MAX_TIMELINE_EVENTS);
    timelines.set(matchId, merged);
  }

  return created;
}

/** Rebuilds deterministic timeline events from persisted ball history when cache is empty. */
export function buildTimelineFromHistory(
  matchId: string,
  allBalls: TimelineBallLike[],
  maxOvers: number,
  battingTeamByInnings: Map<number, string>,
): TimelineEvent[] {
  const cached = timelines.get(matchId);
  if (cached && cached.length > 0) {
    return [...cached].sort((a, b) => b.seq - a.seq);
  }

  const events: TimelineEvent[] = [];
  const byInnings = new Map<number, TimelineBallLike[]>();
  for (const ball of allBalls) {
    const list = byInnings.get(ball.innings) ?? [];
    list.push(ball);
    byInnings.set(ball.innings, list);
  }

  for (const [innings, balls] of byInnings.entries()) {
    const sorted = [...balls].sort((a, b) => a.seq - b.seq);
    const battingTeam = battingTeamByInnings.get(innings) ?? 'Batting';
    const prefix: TimelineBallLike[] = [];
    for (const ball of sorted) {
      prefix.push(ball);
      const triggers = detectTimelineTriggers(prefix, maxOvers);
      if (triggers.length === 0) continue;
      const totalRuns = prefix.reduce((s, b) => s + b.totalRuns, 0);
      const wicketsLost = prefix.filter((b) => b.wicket).length;
      const legalBalls = prefix.filter((b) => b.legalBall).length;
      const momentum = calculateMomentum({
        inningsBalls: prefix,
        currentRunRate: legalBalls === 0 ? 0 : Number(((totalRuns / legalBalls) * 6).toFixed(2)),
        requiredRunRate: null,
        target: null,
        ballsRemaining: Math.max(0, maxOvers * 6 - legalBalls),
        wicketsRemaining: Math.max(0, 10 - wicketsLost),
      });
      const timestamp =
        ball.timestamp instanceof Date ? ball.timestamp.toISOString() : new Date().toISOString();

      for (const type of triggers) {
        events.push({
          id: `${matchId}:${ball.seq}:${type}`,
          seq: ball.seq,
          innings,
          overLabel: toOverLabel(legalBalls),
          type,
          headline: buildFallbackHeadline(type, ball, totalRuns, wicketsLost, battingTeam),
          insight: buildFallbackInsight(type, ball, momentum, totalRuns, wicketsLost, battingTeam),
          momentumScore: momentum.score,
          timestamp,
        });
      }
    }
  }

  const capped = events.slice(-MAX_TIMELINE_EVENTS);
  if (capped.length > 0) timelines.set(matchId, capped);
  return [...capped].sort((a, b) => b.seq - a.seq);
}

export function getCachedTimeline(matchId: string): TimelineEvent[] {
  return [...(timelines.get(matchId) ?? [])].sort((a, b) => b.seq - a.seq);
}

export function clearTimelineCache(): void {
  timelines.clear();
}
