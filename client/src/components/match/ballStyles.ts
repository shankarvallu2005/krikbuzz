import type { Ball } from '../../types';
import { formatBallLabel } from '../../utils/format';

/**
 * Modern cricket circle color tokens:
 * Dot = Gray, 1 = Blue, 2 = Green, 3 = Teal, 4 = Orange,
 * 6 = Purple, Wicket = Red, Wide = Yellow, No Ball = Pink.
 */
export function ballColorClass(ball: Ball): string {
  if (ball.wicket) return 'bg-red-600 text-white';
  if (ball.extraType === 'wide') return 'bg-yellow-400 text-slate-950';
  if (ball.extraType === 'noball') return 'bg-pink-500 text-white';
  if (ball.runsOffBat === 6) return 'bg-purple-600 text-white';
  if (ball.runsOffBat === 4) return 'bg-orange-500 text-white';
  if (ball.totalRuns === 3) return 'bg-teal-600 text-white';
  if (ball.totalRuns === 2) return 'bg-emerald-600 text-white';
  if (ball.totalRuns === 1) return 'bg-blue-600 text-white';
  return 'bg-slate-200 text-slate-700';
}

export function ballTextLabel(ball: Ball): string {
  if (ball.extraType === 'none' && !ball.wicket && ball.totalRuns === 0) return '.';
  return formatBallLabel(ball);
}
