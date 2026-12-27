import mongoose from 'mongoose';
import { BallModel } from '../models/Ball';
import { MatchRecordModel } from '../models/MatchRecord';
import { socketRegistry } from '../socket/registry';
import {
  CATALOG_MATCHES,
  computeContextualWinProbability,
  type BattingLine,
  type BowlingLine,
  type CatalogMatch,
  type LiveMatchDetail,
} from './catalogGenerator';
import { maxOversForFormat } from './matchValidator';
import { PLAYERS, PLAYERS_BY_TEAM, type PlayerProfile } from './players';

export const MIN_TICK_MS = 3000;
export const MAX_TICK_MS = 8000;
export const CATALOG_INNINGS_BREAK_MS = 6000;
const MAX_COMMENTARY_ITEMS = 120;

const TEST_ONLY_PLAYERS = new Set([
  'Marnus Labuschagne',
  'Usman Khawaja',
  'Zak Crawley',
  'Dimuth Karunaratne',
  'Taijul Islam',
  'Saud Shakeel',
  'Mushfiqur Rahim',
]);

const COMMENTARY_LINES: Record<string, string[]> = {
  '0': ['Dot ball. Good length outside off, defended solidly.', 'Dot ball. Tight line on stump, batter lets it pass.'],
  '1': ['1 run. Tucked neatly into the leg side for a quick single.', '1 run. Pushed to long-on to rotate strike.'],
  '2': ['2 runs. Placed into the gap at deep cover, crisp running.', '2 runs. Whipped past midwicket for a comfortable brace.'],
  '3': ['3 runs. Driven into the outfield, great chase saves the boundary.'],
  '4': ['FOUR! Driven through covers.', 'FOUR! Cracked square through point with superb timing.', 'FOUR! Pulled firmly to the midwicket fence.'],
  '6': ['SIX! Massive hit over long-on.', 'SIX! Launched cleanly over deep midwicket!', 'SIX! Straight back over the bowler’s head.'],
  W: ['OUT! Caught at deep midwicket.', 'OUT! Clean bowled — clipped the top of off stump!', 'OUT! Edged to slips.', 'OUT! Trapped LBW in front of middle stump.'],
  wd: ['Wide. Drifted down the leg side, extra run added.', 'Wide. Too far outside off stump.'],
  nb: ['No ball. Overstepped the popping crease, free hit next!'],
  b: ['Bye! Beats the keeper and they sneak a quick single.'],
  lb: ['Leg bye! Clips the pad and rolls into the square leg gap.'],
};

const DISMISSALS = ['c deep midwicket', 'c slips', 'bowled', 'lbw', 'c cover', 'run out', 'stumped'];

export function getFormatSquad(teamShort: string, format: CatalogMatch['format']): PlayerProfile[] {
  const full = PLAYERS_BY_TEAM.get(teamShort) ?? PLAYERS.slice(0, 11);
  if (format === 'Test') return full;
  const filtered = full.filter((p) => !TEST_ONLY_PLAYERS.has(p.name));
  return filtered.length >= 6 ? filtered : full;
}

export function countLegalBallTokens(tokens: string[]): number {
  let legal = 0;
  for (const t of tokens) {
    const norm = t.trim().toLowerCase();
    if (norm === 'wd' || norm === 'nb') continue;
    legal += 1;
  }
  return legal;
}

export function generateCompletedOverBalls(rng: () => number, isTest: boolean): string[] {
  const legalPool = isTest
    ? ['0', '0', '0', '1', '0', '2', '4', '0', '1', 'W']
    : ['0', '1', '1', '2', '4', '0', '1', '6', '2', '4', '0', 'W', '3'];
  const tokens: string[] = [];
  let legalCount = 0;
  let extrasCount = 0;
  while (legalCount < 6) {
    const roll = rng();
    if (!isTest && extrasCount < 2 && roll < 0.09) {
      tokens.push(roll < 0.055 ? 'wd' : 'nb');
      extrasCount += 1;
    } else {
      tokens.push(legalPool[Math.floor(rng() * legalPool.length)]);
      legalCount += 1;
    }
  }
  return tokens;
}

interface DeliveryOutcome {
  token: string;
  runsOffBat: number;
  extraRuns: number;
  extraType: 'none' | 'wide' | 'noball' | 'bye' | 'legbye';
  totalRuns: number;
  isLegal: boolean;
  isWicket: boolean;
}

function rollDelivery(isTest: boolean, rng: () => number): DeliveryOutcome {
  const r = rng();
  if (isTest) {
    if (r < 0.49) return { token: '0', runsOffBat: 0, extraRuns: 0, extraType: 'none', totalRuns: 0, isLegal: true, isWicket: false };
    if (r < 0.70) return { token: '1', runsOffBat: 1, extraRuns: 0, extraType: 'none', totalRuns: 1, isLegal: true, isWicket: false };
    if (r < 0.78) return { token: '2', runsOffBat: 2, extraRuns: 0, extraType: 'none', totalRuns: 2, isLegal: true, isWicket: false };
    if (r < 0.81) return { token: '3', runsOffBat: 3, extraRuns: 0, extraType: 'none', totalRuns: 3, isLegal: true, isWicket: false };
    if (r < 0.90) return { token: '4', runsOffBat: 4, extraRuns: 0, extraType: 'none', totalRuns: 4, isLegal: true, isWicket: false };
    if (r < 0.92) return { token: '6', runsOffBat: 6, extraRuns: 0, extraType: 'none', totalRuns: 6, isLegal: true, isWicket: false };
    if (r < 0.955) return { token: 'W', runsOffBat: 0, extraRuns: 0, extraType: 'none', totalRuns: 0, isLegal: true, isWicket: true };
    if (r < 0.97) return { token: 'wd', runsOffBat: 0, extraRuns: 1, extraType: 'wide', totalRuns: 1, isLegal: false, isWicket: false };
    if (r < 0.985) return { token: 'nb', runsOffBat: 0, extraRuns: 1, extraType: 'noball', totalRuns: 1, isLegal: false, isWicket: false };
    return { token: 'lb', runsOffBat: 0, extraRuns: 1, extraType: 'legbye', totalRuns: 1, isLegal: true, isWicket: false };
  }
  if (r < 0.27) return { token: '0', runsOffBat: 0, extraRuns: 0, extraType: 'none', totalRuns: 0, isLegal: true, isWicket: false };
  if (r < 0.54) return { token: '1', runsOffBat: 1, extraRuns: 0, extraType: 'none', totalRuns: 1, isLegal: true, isWicket: false };
  if (r < 0.64) return { token: '2', runsOffBat: 2, extraRuns: 0, extraType: 'none', totalRuns: 2, isLegal: true, isWicket: false };
  if (r < 0.66) return { token: '3', runsOffBat: 3, extraRuns: 0, extraType: 'none', totalRuns: 3, isLegal: true, isWicket: false };
  if (r < 0.78) return { token: '4', runsOffBat: 4, extraRuns: 0, extraType: 'none', totalRuns: 4, isLegal: true, isWicket: false };
  if (r < 0.85) return { token: '6', runsOffBat: 6, extraRuns: 0, extraType: 'none', totalRuns: 6, isLegal: true, isWicket: false };
  if (r < 0.90) return { token: 'W', runsOffBat: 0, extraRuns: 0, extraType: 'none', totalRuns: 0, isLegal: true, isWicket: true };
  if (r < 0.945) return { token: 'wd', runsOffBat: 0, extraRuns: 1, extraType: 'wide', totalRuns: 1, isLegal: false, isWicket: false };
  if (r < 0.975) return { token: 'nb', runsOffBat: 0, extraRuns: 1, extraType: 'noball', totalRuns: 1, isLegal: false, isWicket: false };
  if (r < 0.988) return { token: 'b', runsOffBat: 0, extraRuns: 1, extraType: 'bye', totalRuns: 1, isLegal: true, isWicket: false };
  return { token: 'lb', runsOffBat: 0, extraRuns: 1, extraType: 'legbye', totalRuns: 1, isLegal: true, isWicket: false };
}

function formatOvers(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

function parseOversToLegal(oversStr: string): number {
  const [ov = '0', b = '0'] = oversStr.split('.');
  return (Number.parseInt(ov, 10) || 0) * 6 + (Number.parseInt(b, 10) || 0);
}

function parsePartnership(str: string): { runs: number; balls: number } {
  const m = str.match(/(\d+)\((\d+)\)/);
  return { runs: m ? Number(m[1]) : 0, balls: m ? Number(m[2]) : 0 };
}

function buildDeliveryLabel(overIndex: number, ballInOverBefore: number, delivery: DeliveryOutcome): string {
  if (!delivery.isLegal) {
    const suffix = delivery.extraType === 'wide' ? 'Wd' : 'Nb';
    return `${overIndex + 1}.${Math.max(1, ballInOverBefore)} ${suffix}`;
  }
  return `${overIndex + 1}.${ballInOverBefore + 1}`;
}

function pickCommentary(token: string, rng: () => number): string {
  const options = COMMENTARY_LINES[token] ?? COMMENTARY_LINES['0'];
  return options[Math.floor(rng() * options.length)];
}

function ensureActiveInnings(match: CatalogMatch, inningsNum: 1 | 2) {
  let inn = match.innings.find((i) => i.innings === inningsNum);
  if (!inn) {
    const isSecond = inningsNum === 2;
    inn = {
      innings: inningsNum,
      battingTeam: isSecond ? match.teamBShort : match.teamAShort,
      battingTeamName: isSecond ? match.teamBName : match.teamAName,
      bowlingTeam: isSecond ? match.teamAShort : match.teamBShort,
      bowlingTeamName: isSecond ? match.teamAName : match.teamBName,
      runs: 0,
      wickets: 0,
      overs: '0.0',
      extras: { total: 0, wides: 0, noballs: 0, byes: 0, legbyes: 0 },
      batting: [],
      bowling: [],
      fallOfWickets: [],
      partnerships: [],
      manhattan: [],
    };
    match.innings.push(inn);
  }
  return inn;
}

function updateLiveScorecard(
  match: CatalogMatch,
  inningsNum: 1 | 2,
  striker: string,
  bowler: string,
  delivery: DeliveryOutcome,
  overIndex: number,
  dismissalText: string,
  totalRunsAfter: number,
  wicketsAfter: number,
  oversStrAfter: string,
  overCompleted: boolean,
  currentOverRuns: number,
) {
  const inn = ensureActiveInnings(match, inningsNum);
  inn.runs = totalRunsAfter;
  inn.wickets = wicketsAfter;
  inn.overs = oversStrAfter;
  if (delivery.extraType === 'wide') {
    inn.extras.wides += delivery.extraRuns;
    inn.extras.total += delivery.extraRuns;
  } else if (delivery.extraType === 'noball') {
    inn.extras.noballs += delivery.extraRuns;
    inn.extras.total += delivery.extraRuns;
  } else if (delivery.extraType === 'bye') {
    inn.extras.byes += delivery.extraRuns;
    inn.extras.total += delivery.extraRuns;
  } else if (delivery.extraType === 'legbye') {
    inn.extras.legbyes += delivery.extraRuns;
    inn.extras.total += delivery.extraRuns;
  }

  let bat: BattingLine | undefined = inn.batting.find((b) => b.name === striker);
  if (!bat) {
    bat = { name: striker, status: 'not out', runs: 0, balls: 0, fours: 0, sixes: 0, strikeRate: 0 };
    inn.batting.push(bat);
  }
  bat.runs += delivery.runsOffBat;
  if (delivery.extraType !== 'wide') bat.balls += 1;
  if (delivery.runsOffBat === 4) bat.fours += 1;
  if (delivery.runsOffBat === 6) bat.sixes += 1;
  bat.strikeRate = bat.balls > 0 ? Number(((bat.runs / bat.balls) * 100).toFixed(1)) : 0;
  if (delivery.isWicket) {
    bat.status = dismissalText;
    inn.fallOfWickets.push({
      wicket: wicketsAfter,
      score: `${totalRunsAfter}/${wicketsAfter}`,
      batter: striker,
      over: oversStrAfter,
    });
  }

  let bowl: BowlingLine | undefined = inn.bowling.find((w) => w.name === bowler);
  if (!bowl) {
    bowl = { name: bowler, overs: '0.0', maidens: 0, runs: 0, wickets: 0, economy: 0, dots: 0 };
    inn.bowling.push(bowl);
  }
  const prevLegal = parseOversToLegal(bowl.overs);
  const nextLegal = prevLegal + (delivery.isLegal ? 1 : 0);
  bowl.overs = formatOvers(nextLegal);
  bowl.runs += delivery.totalRuns;
  if (delivery.isWicket) bowl.wickets += 1;
  if (delivery.isLegal && delivery.totalRuns === 0) bowl.dots += 1;
  if (overCompleted && currentOverRuns === 0) bowl.maidens = (bowl.maidens ?? 0) + 1;
  bowl.economy = nextLegal > 0 ? Number(((bowl.runs * 6) / nextLegal).toFixed(2)) : 0;

  let mBar = inn.manhattan.find((m) => m.over === overIndex + 1);
  if (!mBar) {
    mBar = { over: overIndex + 1, runs: 0, wickets: 0 };
    inn.manhattan.push(mBar);
  }
  mBar.runs += delivery.totalRuns;
  if (delivery.isWicket) mBar.wickets += 1;
}

/**
 * Advances a single LIVE catalog match by one delivery (or exits innings break).
 * Purely updates match state — MongoDB persistence runs asynchronously when connected.
 */
export function tickLiveCatalogMatch(
  match: CatalogMatch,
  rng: () => number = Math.random,
): CatalogMatch | null {
  if (match.status !== 'live' || !match.liveDetail) return null;

  const ld: LiveMatchDetail = match.liveDetail;
  const maxOvers = maxOversForFormat(match.format);
  const maxLegalBalls = maxOvers * 6;
  const isTest = match.format === 'Test';

  // Automatic innings break countdown -> start 2nd innings chase
  if (ld.inningsBreakEndsAt) {
    const breakEnd = new Date(ld.inningsBreakEndsAt).getTime();
    if (Date.now() < breakEnd) return null;

    const chaseSquad = getFormatSquad(match.teamBShort, match.format);
    const bowlAttack = getFormatSquad(match.teamAShort, match.format).filter(
      (p) => p.role === 'Bowler' || p.role === 'All-Rounder',
    );
    const target = match.target ?? (ld.runs + 1);
    const initRRR = isTest ? null : Number(((target * 6) / maxLegalBalls).toFixed(2));
    ensureActiveInnings(match, 2);
    match.teamBScore = '0/0 (0.0)';
    const statusLine = isTest
      ? `Day 3 · ${match.teamBName} trail by ${target - 1} runs`
      : `Need ${target} runs · ${maxLegalBalls} balls left · RRR ${initRRR?.toFixed(2)} · CRR 0.00`;
    match.result = statusLine;
    match.statusLine = statusLine;
    match.liveDetail = {
      innings: 2,
      phase: isTest ? 'Day 3 · Session 2' : 'Powerplay',
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: '0.0',
      currentRR: 0,
      target,
      runsNeeded: isTest ? null : target,
      ballsRemaining: isTest ? null : maxLegalBalls,
      requiredRR: initRRR,
      striker: chaseSquad[0]?.name ?? 'Batter 1',
      nonStriker: chaseSquad[1]?.name ?? 'Batter 2',
      strikerRuns: 0,
      strikerBalls: 0,
      nonStrikerRuns: 0,
      nonStrikerBalls: 0,
      bowler: bowlAttack[0]?.name ?? 'Bowler',
      bowlerLegalBalls: 0,
      bowlerRuns: 0,
      bowlerWickets: 0,
      partnership: '0(0)',
      lastWicket: null,
      lastOverBalls: [],
      currentOverBalls: [],
      currentOverRuns: 0,
      lastBallToken: '0',
      lastBallSeq: (ld.lastBallSeq ?? 0) + 1,
      inningsBreakEndsAt: null,
      daySession: isTest ? 'Day 3 · Session 2' : undefined,
    };
    return match;
  }

  const delivery = rollDelivery(isTest, rng);
  const overIndex = Math.floor(ld.legalBalls / 6);
  const ballInOverBefore = ld.legalBalls % 6;
  const newRuns = ld.runs + delivery.totalRuns;
  const newWickets = ld.wickets + (delivery.isWicket ? 1 : 0);
  const newLegalBalls = ld.legalBalls + (delivery.isLegal ? 1 : 0);
  const oversStr = formatOvers(newLegalBalls);
  const currentRR = newLegalBalls > 0 ? Number(((newRuns * 6) / newLegalBalls).toFixed(2)) : 0;

  const currentOverTokens = [...(ld.currentOverBalls ?? []), delivery.token];
  const currentOverRuns = (ld.currentOverRuns ?? 0) + delivery.totalRuns;
  const overComplete = delivery.isLegal && newLegalBalls % 6 === 0;
  const nextLastOverBalls = overComplete ? currentOverTokens : ld.lastOverBalls;
  const nextCurrentOverBalls = overComplete ? [] : currentOverTokens;
  const nextCurrentOverRuns = overComplete ? 0 : currentOverRuns;

  const batTeamShort = ld.innings === 2 ? match.teamBShort : match.teamAShort;
  const bowlTeamShort = ld.innings === 2 ? match.teamAShort : match.teamBShort;
  const batSquad = getFormatSquad(batTeamShort, match.format);
  const bowlSquad = getFormatSquad(bowlTeamShort, match.format).filter(
    (p) => p.role === 'Bowler' || p.role === 'All-Rounder',
  );
  const effectiveBowlSquad = bowlSquad.length > 0 ? bowlSquad : getFormatSquad(bowlTeamShort, match.format);

  let striker = ld.striker || batSquad[0]?.name || 'Batter 1';
  let nonStriker = ld.nonStriker || batSquad[1]?.name || 'Batter 2';
  let strikerRuns = (ld.strikerRuns ?? 0) + delivery.runsOffBat;
  let strikerBalls = (ld.strikerBalls ?? 0) + (delivery.token === 'wd' ? 0 : 1);
  let nonStrikerRuns = ld.nonStrikerRuns ?? 0;
  let nonStrikerBalls = ld.nonStrikerBalls ?? 0;
  let bowler = ld.bowler || effectiveBowlSquad[0]?.name || 'Bowler';
  let bowlerLegalBalls = (ld.bowlerLegalBalls ?? 0) + (delivery.isLegal ? 1 : 0);
  let bowlerRuns = (ld.bowlerRuns ?? 0) + delivery.totalRuns;
  let bowlerWickets = (ld.bowlerWickets ?? 0) + (delivery.isWicket ? 1 : 0);

  const prevP = parsePartnership(ld.partnership);
  let pRuns = prevP.runs + delivery.totalRuns;
  let pBalls = prevP.balls + (delivery.isLegal ? 1 : 0);
  let lastWicket = ld.lastWicket;
  const dismissalKind = DISMISSALS[Math.floor(rng() * DISMISSALS.length)];
  const dismissalText = `${dismissalKind} b ${bowler}`;

  // Record scorecard & commentary timeline
  const label = buildDeliveryLabel(overIndex, ballInOverBefore, delivery);
  const commentaryText = pickCommentary(delivery.token, rng);
  match.commentary.unshift({
    overLabel: label,
    event:
      delivery.token === 'W'
        ? 'WICKET'
        : delivery.token === '6'
          ? 'SIX'
          : delivery.token === '4'
            ? 'FOUR'
            : delivery.token === 'wd'
              ? 'WIDE'
              : delivery.token === 'nb'
                ? 'NO BALL'
                : delivery.token === '0'
                  ? 'DOT'
                  : 'RUN',
    text: `${bowler} to ${striker}. ${commentaryText}`,
    score: `${newRuns}/${newWickets}`,
  });
  if (match.commentary.length > MAX_COMMENTARY_ITEMS) {
    match.commentary.length = MAX_COMMENTARY_ITEMS;
  }

  updateLiveScorecard(
    match,
    ld.innings,
    striker,
    bowler,
    delivery,
    overIndex,
    dismissalText,
    newRuns,
    newWickets,
    oversStr,
    overComplete,
    currentOverRuns,
  );

  // Fire-and-forget MongoDB timeline persistence when connected
  const nextSeq = (ld.lastBallSeq ?? 0) + 1;
  if (mongoose.connection.readyState === 1) {
    void BallModel.updateOne(
      { matchId: match.id, seq: nextSeq },
      {
        $setOnInsert: {
          matchId: match.id,
          seq: nextSeq,
          innings: ld.innings,
          over: overIndex,
          ballInOver: delivery.isLegal ? ballInOverBefore + 1 : Math.max(1, ballInOverBefore),
          legalBall: delivery.isLegal,
          runsOffBat: delivery.runsOffBat,
          extraRuns: delivery.extraRuns,
          extraType: delivery.extraType,
          totalRuns: delivery.totalRuns,
          wicket: delivery.isWicket,
          wicketType: delivery.isWicket ? dismissalKind : '',
          batsman: striker,
          nonStriker,
          bowler,
          commentary: commentaryText,
          scoreAfter: { runs: newRuns, wickets: newWickets, overs: oversStr, runRate: currentRR },
          timestamp: new Date(),
        },
      },
      { upsert: true },
    ).catch(() => undefined);
  }

  if (delivery.isWicket) {
    lastWicket = `${newRuns}/${newWickets} (${striker})`;
    pRuns = 0;
    pBalls = 0;
    const nextIdx = Math.min(newWickets + 1, batSquad.length - 1);
    const nextBat = batSquad[nextIdx]?.name ?? striker;
    striker = nextBat !== nonStriker ? nextBat : (batSquad[Math.min(nextIdx + 1, batSquad.length - 1)]?.name ?? nextBat);
    strikerRuns = 0;
    strikerBalls = 0;
  } else if (delivery.runsOffBat % 2 === 1) {
    [striker, nonStriker] = [nonStriker, striker];
    [strikerRuns, nonStrikerRuns] = [nonStrikerRuns, strikerRuns];
    [strikerBalls, nonStrikerBalls] = [nonStrikerBalls, strikerBalls];
  }

  if (overComplete) {
    [striker, nonStriker] = [nonStriker, striker];
    [strikerRuns, nonStrikerRuns] = [nonStrikerRuns, strikerRuns];
    [strikerBalls, nonStrikerBalls] = [nonStrikerBalls, strikerBalls];
    const bIdx = effectiveBowlSquad.findIndex((p) => p.name === bowler);
    bowler = effectiveBowlSquad[(bIdx + 1) % effectiveBowlSquad.length]?.name ?? bowler;
    bowlerLegalBalls = 0;
    bowlerRuns = 0;
    bowlerWickets = 0;
  }

  const inningsEnded =
    newWickets >= 10 ||
    newLegalBalls >= maxLegalBalls ||
    (!isTest && ld.innings === 2 && ld.target !== null && newRuns >= ld.target);

  if (inningsEnded && ld.innings === 1) {
    const newTarget = newRuns + 1;
    match.teamAScore = `${newRuns}/${newWickets} (${oversStr})`;
    match.target = newTarget;
    const breakEndsAt = new Date(Date.now() + CATALOG_INNINGS_BREAK_MS).toISOString();
    match.result = `Innings Break · Target ${newTarget}`;
    match.statusLine = `Innings Break · Target ${newTarget}`;
    match.liveDetail = {
      ...ld,
      runs: newRuns,
      wickets: newWickets,
      legalBalls: newLegalBalls,
      overs: oversStr,
      currentRR,
      target: newTarget,
      lastOverBalls: nextLastOverBalls,
      currentOverBalls: [],
      currentOverRuns: 0,
      lastBallToken: delivery.token,
      lastBallSeq: nextSeq,
      inningsBreakEndsAt: breakEndsAt,
    };
    return match;
  }

  if (inningsEnded && ld.innings === 2) {
    const inn1Runs = ld.target !== null ? ld.target - 1 : 0;
    const chased = newRuns > inn1Runs;
    const tied = newRuns === inn1Runs;
    const result = tied
      ? isTest
        ? 'Match Drawn'
        : 'Match Tied'
      : chased
        ? `${match.teamBName} won by ${Math.max(1, 10 - newWickets)} wicket${10 - newWickets === 1 ? '' : 's'}`
        : `${match.teamAName} won by ${Math.max(1, inn1Runs - newRuns)} run${inn1Runs - newRuns === 1 ? '' : 's'}`;

    match.status = 'completed';
    match.teamBScore = `${newRuns}/${newWickets} (${oversStr})`;
    match.winner = tied ? (isTest ? 'Draw' : 'Tie') : chased ? match.teamBName : match.teamAName;
    match.winnerShort = tied ? null : chased ? match.teamBShort : match.teamAShort;
    match.result = result;
    match.statusLine = result;
    match.playerOfTheMatch = {
      name: chased ? striker : bowler,
      teamShort: chased ? match.teamBShort : match.teamAShort,
      stats: chased ? `${strikerRuns} (${strikerBalls})` : `${bowlerWickets}/${bowlerRuns}`,
    };
    match.liveDetail = undefined;
    return match;
  }

  const runsNeeded = !isTest && ld.target !== null ? Math.max(0, ld.target - newRuns) : null;
  const ballsRemaining = !isTest && ld.innings === 2 ? Math.max(0, maxLegalBalls - newLegalBalls) : null;
  const requiredRR =
    !isTest && runsNeeded !== null && ballsRemaining !== null && ballsRemaining > 0
      ? Number(((runsNeeded * 6) / ballsRemaining).toFixed(2))
      : null;

  const phase = isTest
    ? ld.daySession ?? ld.phase
    : newLegalBalls <= 36
      ? 'Powerplay'
      : newLegalBalls >= maxLegalBalls - 24
        ? 'Death Overs'
        : 'Middle Overs';

  const statusLine = isTest
    ? `${phase} · ${match.teamBName} trail by ${Math.max(1, (ld.target ?? newRuns + 1) - 1 - newRuns)} runs`
    : ld.innings === 2
      ? `Need ${runsNeeded} runs · ${ballsRemaining} balls left · RRR ${requiredRR?.toFixed(2)} · CRR ${currentRR.toFixed(2)}`
      : `${phase} · ${newRuns}/${newWickets} · ${oversStr} ov · CRR ${currentRR.toFixed(2)} · P'ship ${pRuns}(${pBalls})`;

  const scoreStr = `${newRuns}/${newWickets} (${oversStr})`;
  if (ld.innings === 1) match.teamAScore = scoreStr;
  else match.teamBScore = scoreStr;

  match.result = statusLine;
  match.statusLine = statusLine;
  match.winProbability = computeContextualWinProbability({
    teamAShort: match.teamAShort,
    teamBShort: match.teamBShort,
    currentInnings: ld.innings,
    runs: newRuns,
    target: ld.target,
    wicketsLost: newWickets,
    legalBalls: newLegalBalls,
    maxOvers,
  });

  // Match flow milestone detection
  const flowEvents = [...(ld.flowEvents ?? [])];
  const pushMilestone = (labelText: string) => {
    if (!flowEvents.includes(labelText)) flowEvents.unshift(labelText);
  };
  if (ld.runs < 50 && newRuns >= 50) pushMilestone('50 Team Runs');
  if (ld.runs < 100 && newRuns >= 100) pushMilestone('100 Team Runs');
  if (prevP.runs < 50 && pRuns >= 50) pushMilestone('50 Partnership');
  if ((ld.strikerRuns ?? 0) < 50 && strikerRuns >= 50) pushMilestone(`Batter Fifty: ${striker}`);
  if ((ld.strikerRuns ?? 0) < 100 && strikerRuns >= 100) pushMilestone(`Century: ${striker}`);
  if ((ld.bowlerWickets ?? 0) < 3 && bowlerWickets === 3) pushMilestone(`3 Wickets: ${bowler}`);
  if ((ld.bowlerWickets ?? 0) < 5 && bowlerWickets === 5) pushMilestone(`5 Wickets: ${bowler}`);
  if (!isTest && overComplete && newLegalBalls === 36) pushMilestone('Powerplay Complete');
  if (!isTest && overComplete && newLegalBalls === 54) pushMilestone('Strategic Timeout');
  if (isTest && overComplete && newLegalBalls === 180) pushMilestone('Drinks Break');
  if (!isTest && overComplete && newLegalBalls === maxLegalBalls - 6) pushMilestone('Final Over');
  if (delivery.isWicket) pushMilestone(`New Batter: ${striker}`);
  if (flowEvents.length > 10) flowEvents.length = 10;

  const projectedScore = isTest
    ? undefined
    : newLegalBalls > 0
      ? Math.round((newRuns / newLegalBalls) * maxLegalBalls)
      : 0;
  const prevBestP = parsePartnership(ld.highestPartnership ?? ld.partnership);
  const highestPartnership = pRuns >= prevBestP.runs ? `${pRuns}(${pBalls})` : (ld.highestPartnership ?? ld.partnership);

  match.liveDetail = {
    innings: ld.innings,
    phase,
    runs: newRuns,
    wickets: newWickets,
    legalBalls: newLegalBalls,
    overs: oversStr,
    currentRR,
    target: ld.target,
    runsNeeded,
    ballsRemaining,
    requiredRR,
    striker,
    nonStriker,
    strikerRuns,
    strikerBalls,
    nonStrikerRuns,
    nonStrikerBalls,
    bowler,
    bowlerLegalBalls,
    bowlerRuns,
    bowlerWickets,
    partnership: `${pRuns}(${pBalls})`,
    lastWicket,
    lastOverBalls: nextLastOverBalls,
    currentOverBalls: nextCurrentOverBalls,
    currentOverRuns: nextCurrentOverRuns,
    lastBallToken: delivery.token,
    lastBallSeq: nextSeq,
    inningsBreakEndsAt: null,
    projectedScore,
    highestPartnership,
    flowEvents,
    daySession: isTest ? phase : undefined,
  };
  return match;
}

/**
 * Reusable LiveMatchEngineService running each live match independently
 * on a random 3-8 second delivery interval without interfering with sibling matches.
 */
export class LiveMatchEngineService {
  private readonly timers = new Map<string, NodeJS.Timeout>();
  private running = false;

  startAll(matches: CatalogMatch[] = CATALOG_MATCHES): void {
    this.stopAll();
    this.running = true;
    for (const match of matches) {
      if (match.status === 'live') {
        this.scheduleNext(match);
      }
    }
  }

  private scheduleNext(match: CatalogMatch): void {
    if (!this.running || match.status !== 'live') {
      this.timers.delete(match.id);
      return;
    }
    const delayMs = MIN_TICK_MS + Math.floor(Math.random() * (MAX_TICK_MS - MIN_TICK_MS + 1));
    const timer = setTimeout(() => {
      const updated = tickLiveCatalogMatch(match);
      if (updated) {
        this.persistSnapshot(updated);
        this.broadcastUpdate(updated);
      }
      if (match.status === 'live') {
        this.scheduleNext(match);
      } else {
        this.timers.delete(match.id);
      }
    }, delayMs);
    this.timers.set(match.id, timer);
  }

  private persistSnapshot(match: CatalogMatch): void {
    if (mongoose.connection.readyState !== 1) return;
    const { id, date, ...rest } = match;
    void MatchRecordModel.updateOne(
      { matchRecordId: id },
      { $set: { matchRecordId: id, date: new Date(date), ...rest } },
      { upsert: true },
    ).catch(() => undefined);
  }

  private broadcastUpdate(match: CatalogMatch): void {
    if (!socketRegistry.io) return;
    const summary: Partial<CatalogMatch> = { ...match };
    delete summary.innings;
    delete summary.commentary;
    socketRegistry.io.emit('catalogLiveUpdate', [summary]);
  }

  stop(matchId: string): void {
    const timer = this.timers.get(matchId);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(matchId);
    }
  }

  stopAll(): void {
    this.running = false;
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
  }
}

export const liveMatchEngine = new LiveMatchEngineService();

/** Resumes persisted match states from MongoDB on startup instead of resetting. */
export async function resumeLiveCatalogMatches(): Promise<void> {
  if (mongoose.connection.readyState !== 1) return;
  try {
    for (const match of CATALOG_MATCHES) {
      if (match.status !== 'live') continue;
      const saved = await MatchRecordModel.findOne({ matchRecordId: match.id }).lean();
      if (!saved) continue;
      match.status = saved.status as CatalogMatch['status'];
      match.teamAScore = saved.teamAScore;
      match.teamBScore = saved.teamBScore;
      match.target = saved.target ?? null;
      match.winner = saved.winner ?? null;
      match.winnerShort = saved.winnerShort ?? null;
      match.result = saved.result ?? null;
      match.statusLine = saved.statusLine ?? match.statusLine;
      if (saved.liveDetail) match.liveDetail = saved.liveDetail as LiveMatchDetail;
      if (Array.isArray(saved.innings) && saved.innings.length > 0) {
        match.innings = saved.innings as CatalogMatch['innings'];
      }
      if (Array.isArray(saved.commentary) && saved.commentary.length > 0) {
        match.commentary = saved.commentary as CatalogMatch['commentary'];
      }
    }
  } catch {
    // non-fatal: keep validated in-memory state if DB snapshot is unavailable
  }
}

export function tickAllLiveCatalogMatches(rng: () => number = Math.random): CatalogMatch[] {
  const updated: CatalogMatch[] = [];
  for (const match of CATALOG_MATCHES) {
    if (match.status !== 'live') continue;
    const next = tickLiveCatalogMatch(match, rng);
    if (next) updated.push(next);
  }
  return updated;
}

export function startLiveCatalogSimulator(): void {
  liveMatchEngine.startAll(CATALOG_MATCHES);
}

export function stopLiveCatalogSimulator(): void {
  liveMatchEngine.stopAll();
}
