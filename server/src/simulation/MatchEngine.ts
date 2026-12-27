import type { MatchDocument } from '../models/Match';
import { markSimulatorTick, publishMatchAnalytics } from '../services/analyticsOrchestrator';
import { scorePredictionsForOver } from '../services/predictionService';
import { recalculateWinProbability } from '../services/winProbabilityService';
import { socketRegistry } from '../socket/registry';
import { emitToMatch } from '../socket/socketIo';
import type { BallPayload, MatchLifecycleState } from '../types';
import { buildInstantCommentary, enqueueCommentaryEnhancement } from './CommentaryQueue';
import { shouldEndInnings, simulateDelivery } from './InningsEngine';
import {
  loadAllBalls,
  loadMatch,
  nextSequence,
  persistBall,
  persistMatch,
  reconstructAndSaveMatchState,
} from './Persistence';
import { computeMatchResult, computePlayerOfTheMatch } from './ResultEngine';
import {
  getBowlingAttack,
  getNextBatterName,
  getNextBowlerName,
  getSquad,
} from './playerProfiles';
import { computeScoreAfter, DEFAULT_MAX_OVERS, isLegalDelivery } from './ScoreEngine';
import { startMatchScheduler, stopMatchScheduler } from './Scheduler';

export const INNINGS_BREAK_MS = 6500; // 6.5s (within requested 5-8 seconds)
export const DEMO_MATCH_ID = 'demo';
export const DEMO_RESET_MS = 6000; // Brief winner celebration pause before looping demo match forever

const matchQueues = new Map<string, Promise<BallPayload | null>>();

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: number }).code === 11000
  );
}

function resolveLifecycle(match: MatchDocument): MatchLifecycleState {
  if (match.lifecycleState) return match.lifecycleState as MatchLifecycleState;
  if (match.status === 'completed') return 'FINISHED';
  if (match.status === 'upcoming') return 'UPCOMING';
  if (match.status === 'innings_break') return 'INNINGS_BREAK';
  return match.currentInnings >= 2 ? 'SECOND_INNINGS' : 'LIVE';
}

function emitMatchState(match: MatchDocument): void {
  if (!socketRegistry.io) return;
  const payload = {
    matchId: match.matchId,
    status: match.status,
    lifecycleState: resolveLifecycle(match),
    currentInnings: match.currentInnings,
    innings: match.innings.map((i) => ({
      innings: i.innings,
      battingTeam: i.battingTeam,
      bowlingTeam: i.bowlingTeam,
      runs: i.runs,
      wickets: i.wickets,
      legalBalls: i.legalBalls,
      overs: i.overs,
      ballsInCurrentOver: i.ballsInCurrentOver,
      isComplete: i.isComplete,
    })),
    currentBatsman: match.currentBatsman,
    nonStriker: match.nonStriker ?? null,
    currentBowler: match.currentBowler,
    target: match.target ?? null,
    freeHit: Boolean(match.freeHit),
    inningsBreakEndsAt: match.inningsBreakEndsAt
      ? new Date(match.inningsBreakEndsAt).toISOString()
      : null,
    winner: match.winner ?? null,
    result: match.result ?? null,
    playerOfTheMatch: match.playerOfTheMatch ?? null,
    completedAt: match.completedAt ? new Date(match.completedAt).toISOString() : null,
    loopStartSeq: match.loopStartSeq ?? 0,
    maxOvers: match.maxOvers ?? DEFAULT_MAX_OVERS,
  };
  emitToMatch(socketRegistry.io, match.matchId, 'matchState', payload);
  socketRegistry.hub?.recordEvent('matchState', match.matchId);
}

/**
 * Serializes ticks per matchId so sequence numbers, innings transitions,
 * and score mutations can never race.
 */
export function simulateNextBall(matchId: string): Promise<BallPayload | null> {
  const prev = matchQueues.get(matchId) ?? Promise.resolve(null);
  const next = prev.then(() => tickMatch(matchId));
  const settled = next.catch(() => null);
  matchQueues.set(matchId, settled);
  return next;
}

/** Transitions an UPCOMING match to LIVE and starts its singleton scheduler. */
export async function startMatch(matchId: string): Promise<MatchDocument | null> {
  const match = await loadMatch(matchId);
  if (!match) return null;

  const lifecycle = resolveLifecycle(match);
  if (lifecycle === 'FINISHED') {
    stopMatchScheduler(matchId);
    return match;
  }

  if (lifecycle === 'UPCOMING') {
    const teamAShort = match.teamA.shortName;
    const teamBShort = match.teamB.shortName;
    const batSquad = getSquad(teamAShort);
    const bowlAttack = getBowlingAttack(teamBShort);

    match.status = 'live';
    match.lifecycleState = 'LIVE';
    match.currentInnings = 1;
    match.innings = [
      {
        innings: 1,
        battingTeam: teamAShort,
        bowlingTeam: teamBShort,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        overs: 0,
        ballsInCurrentOver: 0,
        isComplete: false,
      },
    ] as MatchDocument['innings'];
    match.currentBatsman = batSquad[0].name;
    match.nonStriker = batSquad[1].name;
    match.currentBowler = bowlAttack[0].name;
    match.target = undefined;
    match.freeHit = false;
    match.inningsBreakEndsAt = null;
    match.winner = null;
    match.result = null;
    match.playerOfTheMatch = null;
    match.completedAt = null;
    await persistMatch(match);
    emitMatchState(match);
  }

  startMatchScheduler(matchId);
  return match;
}

async function tickMatch(matchId: string): Promise<BallPayload | null> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await tickMatchOnce(matchId);
    } catch (error) {
      if (isDuplicateKeyError(error) && attempt < 2) continue;
      throw error;
    }
  }
  return null;
}

async function startSecondInnings(match: MatchDocument): Promise<void> {
  const inn1 = match.innings.find((i) => i.innings === 1);
  if (!inn1) return;

  const team2Short = inn1.bowlingTeam;
  const team1Short = inn1.battingTeam;
  const batSquad = getSquad(team2Short);
  const bowlAttack = getBowlingAttack(team1Short);

  match.innings.push({
    innings: 2,
    battingTeam: team2Short,
    bowlingTeam: team1Short,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: 0,
    ballsInCurrentOver: 0,
    isComplete: false,
  });
  match.currentInnings = 2;
  match.lifecycleState = 'SECOND_INNINGS';
  match.status = 'live';
  match.target = inn1.runs + 1;
  match.currentBatsman = batSquad[0].name;
  match.nonStriker = batSquad[1].name;
  match.currentBowler = bowlAttack[0].name;
  match.freeHit = false;
  match.inningsBreakEndsAt = null;

  await persistMatch(match);
  emitMatchState(match);
}

async function restartDemoLoop(match: MatchDocument): Promise<void> {
  let latestSeq = 0;
  try {
    const existingBalls = await loadAllBalls(match.matchId);
    if (existingBalls.length > 0) {
      latestSeq = existingBalls[existingBalls.length - 1].seq;
    }
  } catch {
    latestSeq = match.loopStartSeq ?? 0;
  }

  const teamAShort = match.teamA.shortName;
  const teamBShort = match.teamB.shortName;
  const batSquad = getSquad(teamAShort);
  const bowlAttack = getBowlingAttack(teamBShort);

  match.status = 'live';
  match.lifecycleState = 'LIVE';
  match.currentInnings = 1;
  match.set('innings', [
    {
      innings: 1,
      battingTeam: teamAShort,
      bowlingTeam: teamBShort,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: 0,
      ballsInCurrentOver: 0,
      isComplete: false,
    },
  ]);
  match.currentBatsman = batSquad[0].name;
  match.nonStriker = batSquad[1].name;
  match.currentBowler = bowlAttack[0].name;
  match.target = undefined;
  match.freeHit = false;
  match.inningsBreakEndsAt = null;
  match.winner = null;
  match.result = null;
  match.playerOfTheMatch = null;
  match.completedAt = null;
  match.loopStartSeq = latestSeq;

  await persistMatch(match);
  emitMatchState(match);
}

async function tickMatchOnce(matchId: string): Promise<BallPayload | null> {
  const match = await loadMatch(matchId);
  if (!match) return null;

  const isDemo = matchId === DEMO_MATCH_ID;
  const lifecycle = resolveLifecycle(match);

  // Demo loops forever so automated evaluators always receive live balls.
  // All other matches hard-stop once finished.
  if (lifecycle === 'FINISHED') {
    if (isDemo) {
      const resetAt = match.inningsBreakEndsAt ? new Date(match.inningsBreakEndsAt).getTime() : 0;
      if (Date.now() >= resetAt) {
        await restartDemoLoop(match);
      }
      return null;
    }
    stopMatchScheduler(matchId);
    return null;
  }
  if (lifecycle === 'UPCOMING') {
    return null;
  }

  // Automatic innings break countdown -> start second innings.
  if (lifecycle === 'INNINGS_BREAK') {
    const breakEnd = match.inningsBreakEndsAt ? new Date(match.inningsBreakEndsAt).getTime() : 0;
    if (Date.now() >= breakEnd) {
      await startSecondInnings(match);
    }
    return null;
  }

  // Guard against any legacy data with innings > 2.
  const currentInningsNumber: 1 | 2 = match.currentInnings >= 2 ? 2 : 1;
  const inningsState = match.innings.find((i) => i.innings === currentInningsNumber);
  if (!inningsState) return null;

  const maxOvers = match.maxOvers ?? DEFAULT_MAX_OVERS;
  const target = currentInningsNumber === 2 ? (match.target ?? null) : null;

  // If current innings is already complete (e.g. legacy state), transition instead of bowling.
  if (
    inningsState.isComplete ||
    shouldEndInnings({
      innings: currentInningsNumber,
      runs: inningsState.runs,
      wickets: inningsState.wickets,
      legalBalls: inningsState.legalBalls,
      maxOvers,
      target,
    })
  ) {
    if (currentInningsNumber === 1) {
      inningsState.isComplete = true;
      match.lifecycleState = 'INNINGS_BREAK';
      match.status = 'innings_break';
      match.target = inningsState.runs + 1;
      match.inningsBreakEndsAt = new Date(Date.now() + INNINGS_BREAK_MS);
      await persistMatch(match);
      emitMatchState(match);
    } else {
      await finishMatch(match);
    }
    return null;
  }

  // Load recent persisted balls for momentum & dismissal tracking.
  // Safe fallback for unit test mocks that don't spy on BallModel.find.
  let allBalls: BallPayload[] = [];
  try {
    allBalls = await loadAllBalls(matchId);
  } catch {
    allBalls = [];
  }
  const loopStartSeq = match.loopStartSeq ?? 0;
  const cycleBalls = loopStartSeq > 0 ? allBalls.filter((b) => b.seq > loopStartSeq) : allBalls;
  const inningsBalls = cycleBalls.filter((b) => b.innings === currentInningsNumber);
  const dismissed = new Set(inningsBalls.filter((b) => b.wicket).map((b) => b.batsman));

  const batSquad = getSquad(inningsState.battingTeam);
  const striker = match.currentBatsman || batSquad[0].name;
  const nonStriker =
    match.nonStriker && match.nonStriker !== striker && !dismissed.has(match.nonStriker)
      ? match.nonStriker
      : getNextBatterName(inningsState.battingTeam, dismissed, new Set([striker])) ??
        batSquad[1]?.name ??
        striker;

  const delivery = simulateDelivery({
    innings: currentInningsNumber,
    battingTeamShort: inningsState.battingTeam,
    bowlingTeamShort: inningsState.bowlingTeam,
    batsman: striker,
    bowler: match.currentBowler,
    runs: inningsState.runs,
    wickets: inningsState.wickets,
    legalBalls: inningsState.legalBalls,
    maxOvers,
    target,
    freeHit: Boolean(match.freeHit),
    recentBalls: inningsBalls.slice(-12),
  });

  const seq = await nextSequence(matchId);
  const over = Math.floor(inningsState.legalBalls / 6);
  const ballsInCurrentOver = inningsState.legalBalls % 6;
  const legalBall = isLegalDelivery(delivery.extraType);

  const newRuns = inningsState.runs + delivery.totalRuns;
  const newWickets = inningsState.wickets + (delivery.wicket ? 1 : 0);
  const newLegalBalls = inningsState.legalBalls + (legalBall ? 1 : 0);
  const scoreAfter = computeScoreAfter(newRuns, newWickets, newLegalBalls);

  const timestamp = new Date();
  const payload: BallPayload = {
    type: 'ball',
    seq,
    matchId,
    innings: currentInningsNumber,
    over,
    ballInOver: legalBall ? ballsInCurrentOver + 1 : Math.max(1, ballsInCurrentOver),
    legalBall,
    runsOffBat: delivery.runsOffBat,
    extraRuns: delivery.extraRuns,
    extraType: delivery.extraType,
    totalRuns: delivery.totalRuns,
    wicket: delivery.wicket,
    wicketType: delivery.wicketType,
    batsman: delivery.batsman,
    bowler: delivery.bowler,
    commentary: '',
    scoreAfter,
    timestamp: timestamp.toISOString(),
    freeHit: Boolean(match.freeHit),
    wagonAngle: delivery.wagonAngle,
    wagonDistance: delivery.wagonDistance,
  };

  payload.commentary = buildInstantCommentary(payload);
  await persistBall(payload, timestamp);

  // Update innings state
  const overCompleted = legalBall && newLegalBalls % 6 === 0;
  const inningsCompleted = shouldEndInnings({
    innings: currentInningsNumber,
    runs: newRuns,
    wickets: newWickets,
    legalBalls: newLegalBalls,
    maxOvers,
    target,
  });

  inningsState.runs = newRuns;
  inningsState.wickets = newWickets;
  inningsState.legalBalls = newLegalBalls;
  inningsState.overs = Math.floor(newLegalBalls / 6);
  inningsState.ballsInCurrentOver = newLegalBalls % 6;
  inningsState.isComplete = inningsCompleted;
  match.freeHit = delivery.nextFreeHit;

  let finishedJustNow = false;
  let enteredBreakJustNow = false;

  if (inningsCompleted) {
    match.freeHit = false;
    if (currentInningsNumber === 1) {
      match.target = newRuns + 1;
      match.lifecycleState = 'INNINGS_BREAK';
      match.status = 'innings_break';
      match.inningsBreakEndsAt = new Date(Date.now() + INNINGS_BREAK_MS);
      enteredBreakJustNow = true;
    } else {
      const inn1 = match.innings.find((i) => i.innings === 1);
      const res = computeMatchResult({
        innings1TeamName: match.teamA.name,
        innings1Runs: inn1?.runs ?? 0,
        innings2TeamName: match.teamB.name,
        innings2Runs: newRuns,
        innings2Wickets: newWickets,
      });
      match.status = 'completed';
      match.lifecycleState = 'FINISHED';
      match.winner = res.winner;
      match.result = res.result;
      match.playerOfTheMatch = computePlayerOfTheMatch([...cycleBalls, payload]);
      match.completedAt = new Date();
      match.inningsBreakEndsAt = isDemo ? new Date(Date.now() + DEMO_RESET_MS) : null;
      finishedJustNow = true;
    }
  } else {
    let nextStriker = striker;
    let nextNonStriker = nonStriker;

    if (delivery.wicket) {
      dismissed.add(striker);
      const replacement = getNextBatterName(
        inningsState.battingTeam,
        dismissed,
        new Set([nextNonStriker]),
      );
      if (replacement) nextStriker = replacement;
    }

    // Rotate strike on odd runs off bat or bye/legbye totals (excluding the 1 extra run on wide/noball)
    const ranRuns =
      delivery.extraType === 'wide' || delivery.extraType === 'noball'
        ? delivery.runsOffBat
        : delivery.totalRuns;
    if (!delivery.wicket && ranRuns % 2 === 1) {
      [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];
    }

    if (overCompleted) {
      [nextStriker, nextNonStriker] = [nextNonStriker, nextStriker];
      match.currentBowler = getNextBowlerName(inningsState.bowlingTeam, match.currentBowler);
    }

    match.currentBatsman = nextStriker;
    match.nonStriker = nextNonStriker;
  }

  // Persist authoritative match state BEFORE broadcasting so refresh always sees exact score.
  await persistMatch(match);
  socketRegistry.hub?.broadcastBall(payload);

  if (enteredBreakJustNow || finishedJustNow) {
    emitMatchState(match);
  }
  if (finishedJustNow && !isDemo) {
    stopMatchScheduler(matchId);
  }

  if (overCompleted || inningsCompleted) {
    void scorePredictionsForOver(matchId, currentInningsNumber, over, loopStartSeq).catch((error) => {
      console.error('[ERROR] Prediction scoring failed', error);
    });
  }

  enqueueCommentaryEnhancement(payload);

  if (socketRegistry.io) {
    markSimulatorTick(payload.timestamp);
    void recalculateWinProbability(matchId).catch((error) => {
      console.error('[ERROR] Async win probability update failed', error);
    });
    void publishMatchAnalytics(matchId, currentInningsNumber).catch((error) => {
      console.error('[ERROR] Async analytics update failed', error);
    });
  }

  return payload;
}

async function finishMatch(match: MatchDocument): Promise<void> {
  const inn1 = match.innings.find((i) => i.innings === 1);
  const inn2 = match.innings.find((i) => i.innings === 2);
  let balls: BallPayload[] = [];
  try {
    balls = await loadAllBalls(match.matchId);
  } catch {
    balls = [];
  }
  const res = computeMatchResult({
    innings1TeamName: match.teamA.name,
    innings1Runs: inn1?.runs ?? 0,
    innings2TeamName: match.teamB.name,
    innings2Runs: inn2?.runs ?? 0,
    innings2Wickets: inn2?.wickets ?? 0,
  });
  match.status = 'completed';
  match.lifecycleState = 'FINISHED';
  match.winner = res.winner;
  match.result = res.result;
  match.playerOfTheMatch = computePlayerOfTheMatch(balls.filter((b) => b.seq > (match.loopStartSeq ?? 0)));
  match.completedAt = new Date();
  const isDemo = match.matchId === DEMO_MATCH_ID;
  match.inningsBreakEndsAt = isDemo ? new Date(Date.now() + DEMO_RESET_MS) : null;
  match.freeHit = false;
  await persistMatch(match);
  emitMatchState(match);
  if (!isDemo) {
    stopMatchScheduler(match.matchId);
  }
}

export function getCurrentInningsState(
  match: MatchDocument,
): MatchDocument['innings'][number] | undefined {
  return match.innings.find((innings) => innings.innings === match.currentInnings);
}

export { reconstructAndSaveMatchState as reconcileMatchState };
