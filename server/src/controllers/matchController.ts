import type { NextFunction, Request, Response } from 'express';
import { getBallsSince } from '../repositories/ballRepository';
import { findMatchByMatchId, listMatches } from '../repositories/matchRepository';
import { simulateNextBall, startMatch } from '../simulation/MatchEngine';
import { computePlayerOfTheMatch } from '../simulation/ResultEngine';
import { computeRequiredMetrics } from '../simulation/ScoreEngine';
import type { BallPayload, MatchLifecycleState } from '../types';

interface InningsRow {
  innings: number;
  battingTeam: string;
  bowlingTeam: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: number;
  ballsInCurrentOver: number;
  isComplete: boolean;
}

interface PotmRow {
  name: string;
  reason: string;
  runs: number;
  wickets: number;
}

interface MatchRow {
  matchId: string;
  title: string;
  format: string;
  status: string;
  lifecycleState?: string;
  venue: string;
  teamA?: { name: string; shortName: string };
  teamB?: { name: string; shortName: string };
  currentInnings: number;
  innings?: InningsRow[];
  currentBatsman: string;
  nonStriker?: string | null;
  currentBowler: string;
  target?: number | null;
  freeHit?: boolean | null;
  inningsBreakEndsAt?: Date | string | null;
  winner?: string | null;
  result?: string | null;
  playerOfTheMatch?: PotmRow | null;
  completedAt?: Date | string | null;
  loopStartSeq?: number | null;
  maxOvers: number;
}

function inferLifecycle(match: MatchRow): MatchLifecycleState {
  if (match.lifecycleState) return match.lifecycleState as MatchLifecycleState;
  if (match.status === 'completed') return 'FINISHED';
  if (match.status === 'upcoming') return 'UPCOMING';
  if (match.status === 'innings_break') return 'INNINGS_BREAK';
  return match.currentInnings >= 2 ? 'SECOND_INNINGS' : 'LIVE';
}

function toIsoOrNull(value?: Date | string | null): string | null {
  if (!value) return null;
  return typeof value === 'string' ? value : value.toISOString();
}

export function toMatchPayload(match: MatchRow) {
  const inningsList = (match.innings ?? []).map((i) => ({
    innings: i.innings,
    battingTeam: i.battingTeam,
    bowlingTeam: i.bowlingTeam,
    runs: i.runs,
    wickets: i.wickets,
    legalBalls: i.legalBalls,
    overs: i.overs,
    ballsInCurrentOver: i.ballsInCurrentOver,
    isComplete: i.isComplete,
  }));
  const activeInn =
    inningsList.find((i) => i.innings === match.currentInnings) ??
    inningsList[inningsList.length - 1];
  const req = computeRequiredMetrics({
    target: match.currentInnings >= 2 ? (match.target ?? null) : null,
    runs: activeInn?.runs ?? 0,
    legalBalls: activeInn?.legalBalls ?? 0,
    maxOvers: match.maxOvers,
  });

  return {
    matchId: match.matchId,
    title: match.title,
    format: match.format,
    status: match.status,
    lifecycleState: inferLifecycle(match),
    venue: match.venue,
    teams: [match.teamA?.name ?? 'Team A', match.teamB?.name ?? 'Team B'],
    shortNames: [match.teamA?.shortName ?? 'TMA', match.teamB?.shortName ?? 'TMB'],
    currentInnings: match.currentInnings,
    innings: inningsList,
    currentBatsman: match.currentBatsman,
    nonStriker: match.nonStriker ?? null,
    currentBowler: match.currentBowler,
    target: match.target ?? null,
    freeHit: Boolean(match.freeHit),
    inningsBreakEndsAt: toIsoOrNull(match.inningsBreakEndsAt),
    winner: match.winner ?? null,
    result: match.result ?? null,
    playerOfTheMatch: match.playerOfTheMatch ?? null,
    completedAt: toIsoOrNull(match.completedAt),
    loopStartSeq: match.loopStartSeq ?? 0,
    runsLeft: req.runsLeft,
    ballsLeft: req.ballsLeft,
    requiredRunRate: req.requiredRunRate,
    maxOvers: match.maxOvers,
  };
}

function buildManhattan(balls: BallPayload[]) {
  const byInningsOver = new Map<string, { innings: number; over: number; runs: number; wickets: number }>();
  for (const ball of balls) {
    const key = `${ball.innings}:${ball.over}`;
    const entry = byInningsOver.get(key) ?? {
      innings: ball.innings,
      over: ball.over + 1,
      runs: 0,
      wickets: 0,
    };
    entry.runs += ball.totalRuns;
    if (ball.wicket) entry.wickets += 1;
    byInningsOver.set(key, entry);
  }
  return [...byInningsOver.values()].sort((a, b) => a.innings - b.innings || a.over - b.over);
}

export async function listMatchesController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const matches = await listMatches();
    res.json({ matches: matches.map((m) => toMatchPayload(m as unknown as MatchRow)) });
  } catch (error) {
    next(error);
  }
}

export async function getMatchController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const match = await findMatchByMatchId(String(req.params.id));
    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }
    res.json(toMatchPayload(match as unknown as MatchRow));
  } catch (error) {
    next(error);
  }
}

export async function getBallsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const matchId = String(req.params.id);
    const match = await findMatchByMatchId(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }
    const rawSince = Number.parseInt(String(req.query.since ?? '0'), 10);
    const since = Number.isFinite(rawSince) && rawSince > 0 ? rawSince : 0;
    const balls = await getBallsSince(matchId, since);
    res.json({ balls });
  } catch (error) {
    next(error);
  }
}

export async function getMatchHistoryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const matchId = String(req.params.id);
    const match = await findMatchByMatchId(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }
    const balls = await getBallsSince(matchId, 0);
    const payload = toMatchPayload(match as unknown as MatchRow);
    res.json({
      match: payload,
      balls,
      manhattan: buildManhattan(balls),
      playerOfTheMatch: payload.playerOfTheMatch ?? computePlayerOfTheMatch(balls),
    });
  } catch (error) {
    next(error);
  }
}

export async function startMatchController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const matchId = String(req.params.id);
    const updated = await startMatch(matchId);
    if (!updated) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }
    res.json({ match: toMatchPayload(updated as unknown as MatchRow) });
  } catch (error) {
    next(error);
  }
}

export async function simulateBallController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const matchId = String(req.params.id);
    const match = await findMatchByMatchId(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }
    const ball = await simulateNextBall(matchId);
    res.status(201).json({ ball });
  } catch (error) {
    next(error);
  }
}
