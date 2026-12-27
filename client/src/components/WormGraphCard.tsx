import { memo, useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import type { WormPoint } from '../types';

interface WormGraphCardProps {
  points: WormPoint[];
  target?: number | null;
}

const WIDTH = 640;
const HEIGHT = 220;
const PAD = { top: 20, right: 20, bottom: 28, left: 40 };

export const WormGraphCard = memo(function WormGraphCard({ points, target = null }: WormGraphCardProps) {
  const [replayIndex, setReplayIndex] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);

  const visibleCount = replayIndex === null ? points.length : Math.min(replayIndex, points.length);
  const visiblePoints = useMemo(() => points.slice(0, visibleCount), [points, visibleCount]);

  useEffect(() => {
    if (!playing) return;
    if (points.length === 0 || replayIndex === null || replayIndex >= points.length) {
      setPlaying(false);
      setReplayIndex(null);
      return;
    }
    const timer = window.setTimeout(() => {
      setReplayIndex((prev) => (prev === null ? null : prev + 1));
    }, 180);
    return () => window.clearTimeout(timer);
  }, [playing, replayIndex, points.length]);

  const { maxRuns, innerW, innerH, linePath, yTicks } = useMemo(() => {
    const mRuns = Math.max(20, target ?? 0, ...points.map((p) => p.runs));
    const mBalls = Math.max(6, ...points.map((p) => p.legalBalls));
    const iW = WIDTH - PAD.left - PAD.right;
    const iH = HEIGHT - PAD.top - PAD.bottom;
    const x = (legalBalls: number) => PAD.left + (legalBalls / mBalls) * iW;
    const y = (runs: number) => PAD.top + iH - (runs / mRuns) * iH;

    const lPath =
      visiblePoints.length === 0
        ? ''
        : visiblePoints
            .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${x(p.legalBalls).toFixed(1)} ${y(p.runs).toFixed(1)}`)
            .join(' ');
    const ticks = [0, Math.round(mRuns * 0.25), Math.round(mRuns * 0.5), Math.round(mRuns * 0.75), mRuns];

    return { maxRuns: mRuns, innerW: iW, innerH: iH, linePath: lPath, yTicks: ticks };
  }, [points, target, visiblePoints]);

  const maxBalls = useMemo(() => Math.max(6, ...points.map((p) => p.legalBalls)), [points]);
  const xOf = (legalBalls: number) => PAD.left + (legalBalls / maxBalls) * innerW;
  const yOf = (runs: number) => PAD.top + innerH - (runs / maxRuns) * innerH;
  const currentPoint = visiblePoints.length > 0 ? visiblePoints[visiblePoints.length - 1] : null;

  const toggleReplay = () => {
    if (points.length === 0) return;
    if (playing) {
      setPlaying(false);
      return;
    }
    if (replayIndex === null || replayIndex >= points.length) {
      setReplayIndex(1);
    }
    setPlaying(true);
  };

  const resetLive = () => {
    setPlaying(false);
    setReplayIndex(null);
  };

  return (
    <section className="kb-card">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[20px] font-bold text-ink dark:text-white">Run Rate Graph</h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleReplay}
            disabled={points.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[13px] font-semibold text-ink hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {playing ? 'Pause' : 'Replay'}
          </button>
          {replayIndex !== null && (
            <button
              type="button"
              onClick={resetLive}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[13px] font-semibold text-brand hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Live
            </button>
          )}
        </div>
      </div>

      {points.length === 0 ? (
        <p className="text-[15px] text-muted">Run rate graph will populate as deliveries arrive.</p>
      ) : (
        <div className="space-y-3">
          <div className="overflow-hidden rounded-[12px] border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-900">
            <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-48 w-full sm:h-56" role="img" aria-label="Match runs worm graph">
              {yTicks.map((tick) => (
                <g key={tick}>
                  <line
                    x1={PAD.left}
                    y1={yOf(tick)}
                    x2={WIDTH - PAD.right}
                    y2={yOf(tick)}
                    stroke="rgba(100,116,139,0.2)"
                    strokeDasharray="3 4"
                  />
                  <text
                    x={PAD.left - 8}
                    y={yOf(tick) + 4}
                    textAnchor="end"
                    className="fill-slate-500 text-[10px]"
                  >
                    {tick}
                  </text>
                </g>
              ))}

              {target !== null && target > 0 && (
                <g>
                  <line
                    x1={PAD.left}
                    y1={yOf(target)}
                    x2={WIDTH - PAD.right}
                    y2={yOf(target)}
                    stroke="#d97706"
                    strokeDasharray="5 4"
                    strokeWidth="1.5"
                  />
                  <text
                    x={WIDTH - PAD.right}
                    y={Math.max(12, yOf(target) - 5)}
                    textAnchor="end"
                    className="fill-amber-600 text-[10px] font-semibold"
                  >
                    Target {target}
                  </text>
                </g>
              )}

              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#059669"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {visiblePoints
                .filter((p) => p.isWicket)
                .map((p) => (
                  <circle
                    key={`wk-${p.seq}`}
                    cx={xOf(p.legalBalls)}
                    cy={yOf(p.runs)}
                    r={4.5}
                    className="fill-red-600 stroke-white dark:stroke-slate-900"
                    strokeWidth="1.5"
                  >
                    <title>{`Wicket at ${p.overLabel} (${p.runs}/${p.wickets})`}</title>
                  </circle>
                ))}

              {currentPoint && (
                <circle
                  cx={xOf(currentPoint.legalBalls)}
                  cy={yOf(currentPoint.runs)}
                  r={4.5}
                  className="fill-ink stroke-white dark:fill-white dark:stroke-slate-900"
                  strokeWidth="1.5"
                />
              )}

              <text x={PAD.left} y={HEIGHT - 8} className="fill-slate-500 text-[10px]">
                0.0 ov
              </text>
              <text x={WIDTH - PAD.right} y={HEIGHT - 8} textAnchor="end" className="fill-slate-500 text-[10px]">
                {currentPoint ? `${currentPoint.overLabel} ov` : ''}
              </text>
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-[13px]">
            <input
              type="range"
              min={1}
              max={points.length}
              value={visibleCount || 1}
              onChange={(e) => {
                setPlaying(false);
                const next = Number(e.target.value);
                setReplayIndex(next >= points.length ? null : next);
              }}
              aria-label="Replay worm graph delivery"
              className="flex-1 accent-brand"
            />
            {currentPoint && (
              <span className="tabular-nums text-muted">
                Over <strong className="text-ink dark:text-white">{currentPoint.overLabel}</strong> ·{' '}
                <strong className="text-ink dark:text-white">
                  {currentPoint.runs}/{currentPoint.wickets}
                </strong>{' '}
                · RR {currentPoint.runRate}
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
});
