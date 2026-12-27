import { askGroq } from '../ai/groqClient';
import { buildWormSeries, computePlayerAnalytics } from './analyticsEngine';
import type { AnalyticsBallLike } from './momentumEngine';

export interface InningsSummary {
  innings: number;
  battingTeam: string;
  bowlingTeam: string;
  finalScore: string;
  overs: string;
  topBatter: { name: string; runs: number; balls: number; strikeRate: number } | null;
  topBowler: { name: string; wickets: number; runsConceded: number; economy: number } | null;
  turningPoint: string;
  momentumGraphSummary: string;
  highlights: [string, string, string];
}

const summariesCache = new Map<string, InningsSummary>();

function findTurningPoint(balls: AnalyticsBallLike[], battingTeam: string): string {
  // Biggest scoring over or most destructive wicket over
  const byOver = new Map<number, { runs: number; wickets: number }>();
  for (const ball of balls) {
    const stat = byOver.get(ball.over) ?? { runs: 0, wickets: 0 };
    stat.runs += ball.totalRuns;
    if (ball.wicket) stat.wickets += 1;
    byOver.set(ball.over, stat);
  }
  let bestOver = 0;
  let bestImpact = -1;
  let bestStat = { runs: 0, wickets: 0 };
  for (const [over, stat] of byOver.entries()) {
    const impact = stat.runs + stat.wickets * 10;
    if (impact > bestImpact) {
      bestImpact = impact;
      bestOver = over;
      bestStat = stat;
    }
  }
  if (bestImpact < 0) return `Early stage for ${battingTeam}.`;
  return `Over ${bestOver + 1} yielded ${bestStat.runs} runs and ${bestStat.wickets} wicket(s).`;
}

function summarizeMomentumCurve(balls: AnalyticsBallLike[]): string {
  const worm = buildWormSeries(balls);
  if (worm.length < 2) return 'Momentum curve is just beginning to form.';
  const midpoint = worm[Math.floor(worm.length / 2)];
  const final = worm[worm.length - 1];
  const firstHalfRR = midpoint.runRate;
  const secondHalfBalls = Math.max(1, final.legalBalls - midpoint.legalBalls);
  const secondHalfRuns = final.runs - midpoint.runs;
  const secondHalfRR = Number(((secondHalfRuns / secondHalfBalls) * 6).toFixed(2));

  if (secondHalfRR > firstHalfRR + 1.5) {
    return `Strong finish: run rate accelerated from ${firstHalfRR} to ${secondHalfRR}.`;
  }
  if (firstHalfRR > secondHalfRR + 1.5) {
    return `Faded late: run rate slowed from ${firstHalfRR} down to ${secondHalfRR}.`;
  }
  return `Steady scoring pace from ${firstHalfRR} through ${secondHalfRR} RPO.`;
}

function groundedNumbersOk(text: string, factsText: string): boolean {
  const answerNums = text.match(/\d+(?:\.\d+)?/g) ?? [];
  const factNums = new Set(factsText.match(/\d+(?:\.\d+)?/g) ?? []);
  return answerNums.every((n) => factNums.has(n));
}

/** Builds a grounded innings summary with Top Batter, Top Bowler, Turning Point, and 3 highlights. */
export async function generateInningsSummary(
  matchId: string,
  innings: number,
  battingTeam: string,
  bowlingTeam: string,
  inningsBalls: AnalyticsBallLike[],
  useLlm = true,
): Promise<InningsSummary> {
  const sorted = [...inningsBalls].sort((a, b) => a.seq - b.seq);
  const totalRuns = sorted.reduce((sum, b) => sum + b.totalRuns, 0);
  const wicketsLost = Math.min(10, sorted.filter((b) => b.wicket).length);
  const legalBalls = sorted.filter((b) => b.legalBall).length;
  const overs = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
  const finalScore = `${totalRuns}/${wicketsLost}`;

  const { batters, bowlers } = computePlayerAnalytics(sorted, totalRuns);
  const topB = batters[0] ?? null;
  const topW = bowlers[0] ?? null;
  const fours = sorted.filter((b) => b.runsOffBat === 4).length;
  const sixes = sorted.filter((b) => b.runsOffBat === 6).length;

  const turningPoint = findTurningPoint(sorted, battingTeam);
  const momentumGraphSummary = summarizeMomentumCurve(sorted);

  let highlights: [string, string, string] = [
    topB
      ? `${topB.name} topped the batting with ${topB.runs} off ${topB.balls} balls (SR ${topB.strikeRate}).`
      : `${battingTeam} posted ${finalScore} in ${overs} overs.`,
    topW
      ? `${topW.name} led the bowling with ${topW.wickets} wicket(s) for ${topW.runsConceded} runs.`
      : `${bowlingTeam} bowled ${overs} overs conceding ${totalRuns} runs.`,
    `${fours} fours and ${sixes} sixes shaped the innings score of ${finalScore}.`,
  ];

  if (useLlm && sorted.length > 0) {
    const facts = {
      battingTeam,
      bowlingTeam,
      finalScore,
      overs,
      fours,
      sixes,
      topBatter: topB ? { name: topB.name, runs: topB.runs, balls: topB.balls } : null,
      topBowler: topW
        ? { name: topW.name, wickets: topW.wickets, runsConceded: topW.runsConceded }
        : null,
      turningPoint,
    };
    const factsText = JSON.stringify(facts);
    const raw = await askGroq(
      [
        {
          role: 'system',
          content:
            'Return ONLY a JSON array of exactly 3 short cricket innings highlight strings (max 18 words each). Use ONLY the supplied facts. Never invent any numbers.',
        },
        { role: 'user', content: factsText },
      ],
      1800,
    );
    if (raw) {
      try {
        const match = raw.match(/\[[\s\S]*\]/);
        if (match) {
          const parsed = JSON.parse(match[0]) as unknown[];
          if (
            Array.isArray(parsed) &&
            parsed.length === 3 &&
            parsed.every((item): item is string => typeof item === 'string' && groundedNumbersOk(item, factsText))
          ) {
            const items = parsed as string[];
            highlights = [items[0].trim(), items[1].trim(), items[2].trim()];
          }
        }
      } catch {
        // Keep deterministic grounded highlights.
      }
    }
  }

  const summary: InningsSummary = {
    innings,
    battingTeam,
    bowlingTeam,
    finalScore,
    overs,
    topBatter: topB
      ? { name: topB.name, runs: topB.runs, balls: topB.balls, strikeRate: topB.strikeRate }
      : null,
    topBowler: topW
      ? {
          name: topW.name,
          wickets: topW.wickets,
          runsConceded: topW.runsConceded,
          economy: topW.economy,
        }
      : null,
    turningPoint,
    momentumGraphSummary,
    highlights,
  };

  summariesCache.set(`${matchId}:${innings}`, summary);
  return summary;
}

export function getCachedSummaries(matchId: string): InningsSummary[] {
  const prefix = `${matchId}:`;
  const result: InningsSummary[] = [];
  for (const [key, value] of summariesCache.entries()) {
    if (key.startsWith(prefix)) result.push(value);
  }
  return result.sort((a, b) => a.innings - b.innings);
}

export function clearSummaryCache(): void {
  summariesCache.clear();
}
