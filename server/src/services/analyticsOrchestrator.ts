import { BallModel, type BallDocument } from '../models/Ball';
import { MatchModel } from '../models/Match';
import { socketRegistry } from '../socket/registry';
import { emitToMatch } from '../socket/socketIo';
import { HttpError } from '../utils/HttpError';
import { buildMatchAnalytics, type MatchAnalyticsSnapshot } from './analyticsEngine';
import type { AnalyticsBallLike } from './momentumEngine';
import { generateInningsSummary, getCachedSummaries, type InningsSummary } from './summaryService';
import {
  buildTimelineFromHistory,
  detectTimelineTriggers,
  recordTimelineForLatestBall,
  type TimelineEvent,
} from './timelineService';
import { getCachedWinProbability, getWinProbability } from './winProbabilityService';

const analyticsCache = new Map<string, MatchAnalyticsSnapshot>();
let lastSimulatorTickAt: string | null = null;
let simulatorRunning = false;

export function markSimulatorTick(timestampIso = new Date().toISOString()): void {
  simulatorRunning = true;
  lastSimulatorTickAt = timestampIso;
}

export function getSimulatorTelemetry(): { running: boolean; lastTickAt: string | null } {
  return { running: simulatorRunning, lastTickAt: lastSimulatorTickAt };
}

/**
 * Runs asynchronously after every persisted ball without blocking BallHub.broadcastBall.
 * Emits additive Socket.IO events: `analytics`, `timeline`, and `summary` (on innings end).
 */
export async function publishMatchAnalytics(
  matchId: string,
  inningsJustPlayed: number,
): Promise<MatchAnalyticsSnapshot | null> {
  const match = await MatchModel.findOne({ matchId }).exec();
  if (!match) return null;

  const loopStartSeq = match.loopStartSeq ?? 0;
  const ballFilter =
    loopStartSeq > 0
      ? { matchId, innings: inningsJustPlayed, seq: { $gt: loopStartSeq } }
      : { matchId, innings: inningsJustPlayed };
  const balls = (await BallModel.find(ballFilter)
    .sort({ seq: 1 })
    .lean()
    .exec()) as unknown as Array<AnalyticsBallLike & Pick<BallDocument, 'timestamp'>>;

  const inningsState = match.innings.find((item) => item.innings === inningsJustPlayed);
  const battingTeam = inningsState?.battingTeam ?? match.teamA.shortName;
  const bowlingTeam = inningsState?.bowlingTeam ?? match.teamB.shortName;

  // Build snapshot using the innings just played (for live updates right on the final ball too)
  const snapshotMatch = {
    matchId: match.matchId,
    currentInnings: inningsJustPlayed,
    maxOvers: match.maxOvers,
    innings: match.innings,
    target: match.target,
  };
  const snapshot = buildMatchAnalytics(snapshotMatch, balls);
  analyticsCache.set(matchId, snapshot);

  const io = socketRegistry.io;
  if (io) {
    emitToMatch(io, matchId, 'analytics', snapshot);
    socketRegistry.hub?.recordEvent('analytics', matchId, snapshot.seq);
  }

  // Trigger AI match insights ONLY on key events (wicket, six, 50, 100, end of over, innings end)
  const triggers = detectTimelineTriggers(balls, match.maxOvers);
  if (triggers.length > 0) {
    const createdEvents = await recordTimelineForLatestBall(
      matchId,
      balls,
      match.maxOvers,
      battingTeam,
      snapshot.momentum,
      true,
    );
    if (io && createdEvents.length > 0) {
      for (const event of createdEvents) {
        emitToMatch(io, matchId, 'timeline', event);
        socketRegistry.hub?.recordEvent(`timeline:${event.type}`, matchId, event.seq);
      }
    }

    if (triggers.includes('innings_end')) {
      const summary = await generateInningsSummary(
        matchId,
        inningsJustPlayed,
        battingTeam,
        bowlingTeam,
        balls,
        true,
      );
      if (io) {
        emitToMatch(io, matchId, 'summary', summary);
        socketRegistry.hub?.recordEvent('summary', matchId, snapshot.seq);
      }
    }
  }

  return snapshot;
}

/** Returns the full analytics snapshot for a match (fresh from DB when cache is stale). */
export async function getMatchAnalytics(matchId: string): Promise<MatchAnalyticsSnapshot> {
  const match = await MatchModel.findOne({ matchId }).lean().exec();
  if (!match) throw new HttpError(404, 'Match not found');

  const loopStartSeq = match.loopStartSeq ?? 0;
  const ballFilter =
    loopStartSeq > 0
      ? { matchId, innings: match.currentInnings, seq: { $gt: loopStartSeq } }
      : { matchId, innings: match.currentInnings };
  const latestBall = await BallModel.findOne(ballFilter)
    .sort({ seq: -1 })
    .select('seq')
    .lean()
    .exec();
  const latestSeq = latestBall?.seq ?? loopStartSeq;

  const cached = analyticsCache.get(matchId);
  if (cached && cached.innings === match.currentInnings && cached.seq === latestSeq) {
    return cached;
  }

  const balls = (await BallModel.find(ballFilter)
    .sort({ seq: 1 })
    .lean()
    .exec()) as unknown as AnalyticsBallLike[];

  const snapshot = buildMatchAnalytics(match, balls);
  analyticsCache.set(matchId, snapshot);
  return snapshot;
}

/** Returns timeline events for a match (backfilling from stored balls if uncached). */
export async function getMatchTimeline(matchId: string): Promise<TimelineEvent[]> {
  const match = await MatchModel.findOne({ matchId }).lean().exec();
  if (!match) throw new HttpError(404, 'Match not found');

  const allBalls = (await BallModel.find({ matchId })
    .sort({ seq: 1 })
    .lean()
    .exec()) as unknown as Array<AnalyticsBallLike & Pick<BallDocument, 'timestamp'>>;

  const battingTeamByInnings = new Map<number, string>();
  for (const innings of match.innings) {
    battingTeamByInnings.set(innings.innings, innings.battingTeam);
  }
  return buildTimelineFromHistory(matchId, allBalls, match.maxOvers, battingTeamByInnings);
}

/** Returns innings summaries (generates deterministically for completed/current innings if missing). */
export async function getMatchSummaries(
  matchId: string,
  requestedInnings?: number,
): Promise<InningsSummary[]> {
  const match = await MatchModel.findOne({ matchId }).lean().exec();
  if (!match) throw new HttpError(404, 'Match not found');

  const cached = getCachedSummaries(matchId);
  if (requestedInnings) {
    const found = cached.find((s) => s.innings === requestedInnings);
    if (found) return [found];
    const innState = match.innings.find((i) => i.innings === requestedInnings);
    if (!innState) throw new HttpError(404, 'Innings not found');
    const balls = (await BallModel.find({ matchId, innings: requestedInnings })
      .sort({ seq: 1 })
      .lean()
      .exec()) as unknown as AnalyticsBallLike[];
    const summary = await generateInningsSummary(
      matchId,
      requestedInnings,
      innState.battingTeam,
      innState.bowlingTeam,
      balls,
      false,
    );
    return [summary];
  }

  // Always include cached completed innings; if none completed yet, build a live snapshot of current innings.
  if (cached.length > 0) return cached;

  const currentState = match.innings.find((i) => i.innings === match.currentInnings);
  if (!currentState) return [];
  const balls = (await BallModel.find({ matchId, innings: match.currentInnings })
    .sort({ seq: 1 })
    .lean()
    .exec()) as unknown as AnalyticsBallLike[];
  if (balls.length === 0) return [];
  const summary = await generateInningsSummary(
    matchId,
    match.currentInnings,
    currentState.battingTeam,
    currentState.bowlingTeam,
    balls,
    false,
  );
  return [summary];
}

/** Builds live read-only telemetry snapshot for `/dev/architecture`. */
export async function getDeveloperArchitectureSnapshot(matchId = 'demo') {
  const hubTelemetry = socketRegistry.hub?.getTelemetry() ?? {
    connectedClients: 0,
    rawWsClients: 0,
    socketIoClients: 0,
    replayingClients: 0,
    recentEvents: [],
  };

  let analytics: MatchAnalyticsSnapshot | null = analyticsCache.get(matchId) ?? null;
  let winProbability = getCachedWinProbability(matchId);
  let currentSeq = analytics?.seq ?? 0;

  try {
    if (!analytics) analytics = await getMatchAnalytics(matchId);
    if (!winProbability) winProbability = await getWinProbability(matchId);
    currentSeq = analytics?.seq ?? currentSeq;
  } catch {
    // Non-fatal if match hasn't seeded yet.
  }

  return {
    matchId,
    apiHealth: 'ok',
    timestamp: new Date().toISOString(),
    currentSeq,
    replayStatus: hubTelemetry.replayingClients > 0 ? 'replaying' : 'synced',
    sockets: {
      total: hubTelemetry.connectedClients,
      rawWs: hubTelemetry.rawWsClients,
      socketIo: hubTelemetry.socketIoClients,
      replaying: hubTelemetry.replayingClients,
      connectedUsers: hubTelemetry.connectedClients,
    },
    simulator: getSimulatorTelemetry(),
    momentum: analytics?.momentum ?? null,
    pressure: analytics?.pressure ?? null,
    winPredictorInputs: winProbability?.inputs ?? null,
    winProbability: winProbability
      ? {
          teamA: winProbability.teamA,
          teamB: winProbability.teamB,
          confidence: winProbability.confidence,
          confidenceScore: winProbability.confidenceScore,
          stability: winProbability.stability,
          stabilityScore: winProbability.stabilityScore,
        }
      : null,
    recentSocketEvents: hubTelemetry.recentEvents,
  };
}

export function clearAnalyticsCache(): void {
  analyticsCache.clear();
}
