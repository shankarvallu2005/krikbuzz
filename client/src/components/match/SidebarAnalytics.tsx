import { memo } from 'react';
import { Activity, Flame, Gauge, Sparkles, TrendingUp, Trophy } from 'lucide-react';
import type { MatchAnalyticsSnapshot, WinProbability } from '../../types';

interface SidebarAnalyticsProps {
  winProbability: WinProbability | null;
  analytics: MatchAnalyticsSnapshot | null;
  target: number | null;
  onOpenInsights: () => void;
}

export const SidebarAnalytics = memo(function SidebarAnalytics({
  winProbability,
  analytics,
  target,
  onOpenInsights,
}: SidebarAnalyticsProps) {
  const momentum = analytics?.momentum ?? null;
  const pressure = analytics?.pressure ?? null;
  const metrics = analytics?.metrics ?? null;
  const worm = analytics?.worm ?? [];

  const maxRuns = Math.max(20, target ?? 0, ...worm.map((p) => p.runs));
  const maxBalls = Math.max(6, ...worm.map((p) => p.legalBalls));
  const w = 260;
  const h = 92;
  const pad = 10;
  const xOf = (b: number) => pad + (b / maxBalls) * (w - pad * 2);
  const yOf = (r: number) => h - pad - (r / maxRuns) * (h - pad * 2);
  const miniPath =
    worm.length === 0
      ? ''
      : worm.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(p.legalBalls).toFixed(1)} ${yOf(p.runs).toFixed(1)}`).join(' ');

  return (
    <aside className="space-y-4" aria-label="Compact match analytics">
      {/* Compact Win Predictor */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-surface">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
            <Trophy className="h-3.5 w-3.5 text-ai" aria-hidden="true" />
            Win Predictor
          </h3>
          {winProbability && (
            <span className="rounded-full bg-ai/15 px-2 py-0.5 text-[10px] font-bold text-orange-700 dark:text-ai">
              {winProbability.confidence}
              {winProbability.stability ? ` · ${winProbability.stability}` : ''}
            </span>
          )}
        </div>

        {winProbability ? (
          <div className="mt-3 space-y-2.5">
            <CompactProbBar
              label={winProbability.teamA.name}
              pct={winProbability.teamA.probability}
              barClass="bg-score"
            />
            <CompactProbBar
              label={winProbability.teamB.name}
              pct={winProbability.teamB.probability}
              barClass="bg-boundary"
            />
            <p className="flex items-start gap-1.5 pt-1 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
              <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-ai" aria-hidden="true" />
              <span>{winProbability.reason}</span>
            </p>
          </div>
        ) : (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Calculating...</p>
        )}
      </section>

      {/* Compact Momentum (Purple) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-surface">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
            <Flame className="h-3.5 w-3.5 text-momentum" aria-hidden="true" />
            Momentum
          </h3>
          {momentum && (
            <span className="rounded-full bg-momentum/15 px-2 py-0.5 text-[10px] font-bold text-purple-700 dark:text-purple-300">
              {momentum.level} · {momentum.score}
            </span>
          )}
        </div>
        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-purple-600 to-momentum transition-[width] duration-300 ease-out"
            style={{ width: `${momentum?.score ?? 50}%` }}
          />
        </div>
        {momentum && (
          <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">{momentum.reason}</p>
        )}
      </section>

      {/* Compact Pressure (Amber) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-surface">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
            <Gauge className="h-3.5 w-3.5 text-pressure" aria-hidden="true" />
            Pressure
          </h3>
          {pressure && (
            <span className="rounded-full bg-pressure/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-pressure">
              {pressure.level} · {pressure.score}
            </span>
          )}
        </div>
        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-pressure transition-[width] duration-300 ease-out"
            style={{ width: `${pressure?.score ?? 25}%` }}
          />
        </div>
        {pressure && (
          <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">{pressure.reason}</p>
        )}
      </section>

      {/* Compact Expected / Projected / Rates */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-surface">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
          <TrendingUp className="h-3.5 w-3.5 text-score" aria-hidden="true" />
          Projections &amp; Rate
        </h3>
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <MiniKpi
            label="Expected Score"
            value={metrics ? String(metrics.expectedScore) : '—'}
            accent="text-score"
          />
          <MiniKpi
            label="Projected Total"
            value={metrics ? String(metrics.expectedScore) : '—'}
            accent="text-boundary"
          />
          <MiniKpi
            label="Current RR"
            value={metrics ? metrics.currentRR.toFixed(2) : '—'}
          />
          <MiniKpi
            label="Required RR"
            value={metrics && metrics.requiredRR !== null ? metrics.requiredRR.toFixed(2) : '—'}
            accent="text-pressure"
          />
        </div>
      </section>

      {/* Mini Worm Graph */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-surface">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
            <Activity className="h-3.5 w-3.5 text-score" aria-hidden="true" />
            Mini Worm Graph
          </h3>
          <button
            type="button"
            onClick={onOpenInsights}
            className="text-[11px] font-semibold text-boundary hover:underline"
          >
            Expand →
          </button>
        </div>
        {worm.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Waiting for data...
          </p>
        ) : (
          <svg
            viewBox={`0 0 ${w} ${h}`}
            className="h-24 w-full rounded-xl bg-slate-50 dark:bg-navy/70"
            role="img"
            aria-label="Mini worm graph"
          >
            {target !== null && target > 0 && (
              <line
                x1={pad}
                y1={yOf(target)}
                x2={w - pad}
                y2={yOf(target)}
                stroke="#f59e0b"
                strokeDasharray="4 3"
                strokeWidth="1"
              />
            )}
            <path
              d={miniPath}
              fill="none"
              stroke="#22c55e"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {worm
              .filter((p) => p.isWicket)
              .map((p) => (
                <circle
                  key={`mw-${p.seq}`}
                  cx={xOf(p.legalBalls)}
                  cy={yOf(p.runs)}
                  r={3}
                  className="fill-wicket"
                />
              ))}
          </svg>
        )}
      </section>
    </aside>
  );
});

function CompactProbBar({ label, pct, barClass }: { label: string; pct: number; barClass: string }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs font-semibold">
        <span className="text-slate-700 dark:text-slate-200">{label}</span>
        <span className="tabular-nums text-slate-900 dark:text-white">{pct}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div
          className={`h-full rounded-full transition-[width] duration-300 ease-out ${barClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function MiniKpi({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-navy/70">
      <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {label}
      </div>
      <div className={`mt-0.5 text-base font-extrabold tabular-nums ${accent ?? 'text-slate-900 dark:text-white'}`}>
        {value}
      </div>
    </div>
  );
}
