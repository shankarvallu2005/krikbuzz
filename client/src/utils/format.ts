import type { Ball, Match } from '../types';

export function formatBallLabel(ball: Ball): string {
  if (ball.wicket) return 'W';
  if (ball.extraType === 'wide') return 'wd';
  if (ball.extraType === 'noball') return 'nb';
  if (ball.extraType === 'bye') return `${ball.totalRuns}b`;
  if (ball.extraType === 'legbye') return `${ball.totalRuns}lb`;
  if (ball.totalRuns === 0) return '•';
  if (ball.totalRuns === 4) return '4';
  if (ball.totalRuns === 6) return '6';
  return String(ball.totalRuns);
}

export function ballTone(ball: Ball): 'wicket' | 'boundary' | 'six' | 'extra' | 'dot' | 'run' {
  if (ball.wicket) return 'wicket';
  if (ball.totalRuns >= 6 && ball.runsOffBat === 6) return 'six';
  if (ball.runsOffBat === 4) return 'boundary';
  if (ball.extraType !== 'none') return 'extra';
  if (ball.totalRuns === 0) return 'dot';
  return 'run';
}

export function formatOver(over: number, ballInOver: number): string {
  return `${over}.${ballInOver}`;
}

export function formatClock(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function currentOverNumber(match: Match | null, balls: Ball[]): number {
  if (!match) return 0;
  const innings = match.innings.find((item) => item.innings === match.currentInnings);
  const legalBalls =
    innings?.legalBalls ?? balls.filter((ball) => ball.legalBall && ball.innings === match.currentInnings).length;
  return Math.floor(legalBalls / 6);
}

export function latestScore(balls: Ball[]): Ball['scoreAfter'] | null {
  for (let index = balls.length - 1; index >= 0; index -= 1) {
    if (balls[index].scoreAfter) return balls[index].scoreAfter;
  }
  return null;
}

export function describeError(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as { response?: { data?: { error?: string } } }).response;
    if (response?.data?.error) return response.data.error;
  }
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Please try again.';
}
