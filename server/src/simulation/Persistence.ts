import { BallModel } from '../models/Ball';
import type { MatchDocument } from '../models/Match';
import { MatchModel } from '../models/Match';
import { getBallsSince } from '../repositories/ballRepository';
import type { BallPayload } from '../types';
import { computeMatchResult, computePlayerOfTheMatch } from './ResultEngine';
import { getNextBatterName, getSquad } from './playerProfiles';
import { reconstructInningsFromBalls } from './ScoreEngine';

export async function loadMatch(matchId: string): Promise<MatchDocument | null> {
  return MatchModel.findOne({ matchId }).exec();
}

export async function loadAllBalls(matchId: string): Promise<BallPayload[]> {
  return getBallsSince(matchId, 0);
}

export async function nextSequence(matchId: string): Promise<number> {
  const last = await BallModel.findOne({ matchId }).sort({ seq: -1 }).select('seq').lean();
  return (last?.seq ?? 0) + 1;
}

export async function persistBall(payload: BallPayload, timestamp: Date): Promise<void> {
  await BallModel.create({ ...payload, timestamp });
}

export async function updateBallCommentary(
  matchId: string,
  seq: number,
  commentary: string,
): Promise<void> {
  await BallModel.updateOne({ matchId, seq }, { $set: { commentary } });
}

export async function persistMatch(match: MatchDocument): Promise<void> {
  await match.save();
}

/**
 * Reconstructs the authoritative match snapshot strictly from persisted balls.
 * Called on server boot so any crash or refresh always matches the stored ball log.
 */
export async function reconstructAndSaveMatchState(matchId: string): Promise<void> {
  const match = await MatchModel.findOne({ matchId }).exec();
  if (!match) return;

  const allStoredBalls = await loadAllBalls(matchId);
  if (allStoredBalls.length === 0) return;

  const loopStartSeq = match.loopStartSeq ?? 0;
  const balls = allStoredBalls.filter((b) => b.seq > loopStartSeq);
  if (balls.length === 0) return;

  const teamAShort = match.teamA.shortName;
  const teamBShort = match.teamB.shortName;
  const teamAName = match.teamA.name;
  const teamBName = match.teamB.name;

  // Guard against legacy demo matches that previously looped beyond innings 2.
  const maxInningsSeen = balls[balls.length - 1].innings;
  const effectiveInnings = maxInningsSeen >= 2 ? 2 : 1;

  const inn1 = reconstructInningsFromBalls(balls, 1, match.maxOvers, null);
  const target = inn1.isComplete ? inn1.runs + 1 : null;
  const inn2BallsExist = balls.some((b) => b.innings === 2);
  const inn2 = inn2BallsExist
    ? reconstructInningsFromBalls(balls, 2, match.maxOvers, target)
    : null;

  const nextInningsArr = [
    {
      innings: 1,
      battingTeam: teamAShort,
      bowlingTeam: teamBShort,
      runs: inn1.runs,
      wickets: inn1.wickets,
      legalBalls: inn1.legalBalls,
      overs: inn1.overs,
      ballsInCurrentOver: inn1.ballsInCurrentOver,
      isComplete: inn1.isComplete,
    },
  ];

  if (inn2) {
    nextInningsArr.push({
      innings: 2,
      battingTeam: teamBShort,
      bowlingTeam: teamAShort,
      runs: inn2.runs,
      wickets: inn2.wickets,
      legalBalls: inn2.legalBalls,
      overs: inn2.overs,
      ballsInCurrentOver: inn2.ballsInCurrentOver,
      isComplete: inn2.isComplete,
    });
  }

  let lifecycleState: 'UPCOMING' | 'LIVE' | 'INNINGS_BREAK' | 'SECOND_INNINGS' | 'FINISHED' =
    'LIVE';
  let status: 'upcoming' | 'live' | 'innings_break' | 'completed' = 'live';

  if (inn2 && inn2.isComplete) {
    lifecycleState = 'FINISHED';
    status = 'completed';
    const res = computeMatchResult({
      innings1TeamName: teamAName,
      innings1Runs: inn1.runs,
      innings2TeamName: teamBName,
      innings2Runs: inn2.runs,
      innings2Wickets: inn2.wickets,
    });
    match.winner = res.winner;
    match.result = res.result;
    match.playerOfTheMatch = computePlayerOfTheMatch(balls);
    if (!match.completedAt) match.completedAt = new Date();
  } else if (inn2) {
    lifecycleState = 'SECOND_INNINGS';
    status = 'live';
  } else if (inn1.isComplete) {
    lifecycleState = 'INNINGS_BREAK';
    status = 'innings_break';
    if (!match.inningsBreakEndsAt) {
      match.inningsBreakEndsAt = new Date(Date.now() + 6500);
    }
  } else {
    lifecycleState = 'LIVE';
    status = 'live';
  }

  const activeInn = effectiveInnings === 2 && inn2 ? inn2 : inn1;
  const activeBatShort = effectiveInnings === 2 ? teamBShort : teamAShort;
  const activeSquad = getSquad(activeBatShort);
  const currentBatsman = activeInn.lastBall?.batsman ?? activeSquad[0].name;
  const nonStriker =
    match.nonStriker && !activeInn.dismissed.has(match.nonStriker) && match.nonStriker !== currentBatsman
      ? match.nonStriker
      : getNextBatterName(activeBatShort, activeInn.dismissed, new Set([currentBatsman])) ??
        activeSquad[1]?.name ??
        currentBatsman;

  const existing = match.innings[0];
  const drifted =
    !existing ||
    match.innings.length !== nextInningsArr.length ||
    existing.runs !== inn1.runs ||
    existing.wickets !== inn1.wickets ||
    existing.legalBalls !== inn1.legalBalls ||
    match.currentInnings !== effectiveInnings ||
    match.lifecycleState !== lifecycleState ||
    match.status !== status ||
    (inn2 &&
      (!match.innings[1] ||
        match.innings[1].runs !== inn2.runs ||
        match.innings[1].wickets !== inn2.wickets ||
        match.innings[1].legalBalls !== inn2.legalBalls));

  if (!drifted) return;

  match.set('innings', nextInningsArr);
  match.currentInnings = effectiveInnings;
  match.target = target ?? undefined;
  match.lifecycleState = lifecycleState;
  match.status = status;
  match.currentBatsman = currentBatsman;
  match.nonStriker = nonStriker;
  if (activeInn.lastBall) {
    match.currentBowler = activeInn.lastBall.bowler;
  }
  await match.save();
}
