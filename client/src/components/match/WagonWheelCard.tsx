import { memo, useMemo } from 'react';
import type { Ball } from '../../types';

interface WagonWheelCardProps {
  balls: Ball[];
  innings: number;
}

const SIZE = 260;
const CX = SIZE / 2;
const CY = SIZE / 2;
const MAX_R = 112;

function strokeColorForRuns(runsOffBat: number): string {
  if (runsOffBat === 6) return '#7c3aed';
  if (runsOffBat === 4) return '#ea580c';
  if (runsOffBat >= 2) return '#059669';
  return '#2563eb';
}

function deterministicAngle(seq: number): number {
  return (seq * 137.5) % 360;
}

export const WagonWheelCard = memo(function WagonWheelCard({
  balls,
  innings,
}: WagonWheelCardProps) {
  const shots = useMemo(() => {
    return balls
      .filter((b) => b.innings === innings && b.runsOffBat > 0)
      .map((b) => {
        const angleDeg = typeof b.wagonAngle === 'number' ? b.wagonAngle : deterministicAngle(b.seq);
        const dist =
          typeof b.wagonDistance === 'number'
            ? b.wagonDistance
            : b.runsOffBat === 6
              ? 0.96
              : b.runsOffBat === 4
                ? 0.86
                : 0.45;
        const rad = (angleDeg * Math.PI) / 180;
        return {
          seq: b.seq,
          x2: CX + Math.cos(rad) * MAX_R * dist,
          y2: CY + Math.sin(rad) * MAX_R * dist,
          runs: b.runsOffBat,
          color: strokeColorForRuns(b.runsOffBat),
          label: `${b.batsman}: ${b.runsOffBat} run${b.runsOffBat === 1 ? '' : 's'} (over ${b.over}.${b.ballInOver})`,
        };
      });
  }, [balls, innings]);

  const counts = useMemo(() => {
    let ones = 0;
    let twos = 0;
    let fours = 0;
    let sixes = 0;
    for (const s of shots) {
      if (s.runs === 6) sixes += 1;
      else if (s.runs === 4) fours += 1;
      else if (s.runs >= 2) twos += 1;
      else ones += 1;
    }
    return { ones, twos, fours, sixes };
  }, [shots]);

  return (
    <section className="kb-card">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-[20px] font-bold text-ink dark:text-white">Wagon Wheel</h2>
        <span className="text-[13px] text-muted">Innings {innings}</span>
      </div>

      {shots.length === 0 ? (
        <p className="py-6 text-[15px] text-muted">Scoring shots will appear once batters score runs.</p>
      ) : (
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-around">
          <svg
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            className="h-60 w-60 shrink-0"
            role="img"
            aria-label="Cricket wagon wheel scoring shots"
          >
            <circle
              cx={CX}
              cy={CY}
              r={MAX_R}
              className="fill-emerald-50 stroke-emerald-600/40 dark:fill-emerald-950/30 dark:stroke-emerald-500/40"
              strokeWidth="2"
            />
            <circle
              cx={CX}
              cy={CY}
              r={MAX_R * 0.5}
              fill="none"
              className="stroke-emerald-600/30 dark:stroke-emerald-500/30"
              strokeDasharray="4 4"
              strokeWidth="1.5"
            />
            <rect
              x={CX - 4}
              y={CY - 14}
              width="8"
              height="28"
              rx="2"
              className="fill-amber-200 dark:fill-amber-600/50"
            />
            {shots.map((shot) => (
              <line
                key={shot.seq}
                x1={CX}
                y1={CY}
                x2={shot.x2.toFixed(1)}
                y2={shot.y2.toFixed(1)}
                stroke={shot.color}
                strokeWidth={shot.runs >= 4 ? '2.2' : '1.4'}
                strokeOpacity={shot.runs >= 4 ? '0.9' : '0.6'}
                strokeLinecap="round"
              >
                <title>{shot.label}</title>
              </line>
            ))}
            <circle cx={CX} cy={CY} r="3" className="fill-ink dark:fill-white" />
          </svg>

          <dl className="grid w-full max-w-[200px] grid-cols-2 gap-3 text-[13px]">
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
              <dt className="flex items-center gap-1.5 text-muted">
                <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> 1s
              </dt>
              <dd className="mt-1 text-[18px] font-bold tabular-nums text-ink dark:text-white">{counts.ones}</dd>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
              <dt className="flex items-center gap-1.5 text-muted">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> 2s/3s
              </dt>
              <dd className="mt-1 text-[18px] font-bold tabular-nums text-ink dark:text-white">{counts.twos}</dd>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
              <dt className="flex items-center gap-1.5 text-muted">
                <span className="h-2.5 w-2.5 rounded-full bg-orange-500" /> 4s
              </dt>
              <dd className="mt-1 text-[18px] font-bold tabular-nums text-ink dark:text-white">{counts.fours}</dd>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
              <dt className="flex items-center gap-1.5 text-muted">
                <span className="h-2.5 w-2.5 rounded-full bg-purple-600" /> 6s
              </dt>
              <dd className="mt-1 text-[18px] font-bold tabular-nums text-ink dark:text-white">{counts.sixes}</dd>
            </div>
          </dl>
        </div>
      )}
    </section>
  );
});
