import { memo } from 'react';
import { Link } from 'react-router-dom';
import { Server } from 'lucide-react';
import type { BatterAnalytics, BowlerAnalytics, Match } from '../../types';

interface SquadsPanelProps {
  match: Match;
  batters: BatterAnalytics[];
  bowlers: BowlerAnalytics[];
  onSelectPlayer: (name: string) => void;
}

export const SquadsPanel = memo(function SquadsPanel({
  match,
  batters,
  bowlers,
  onSelectPlayer,
}: SquadsPanelProps) {
  return (
    <section className="kb-card">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[20px] font-bold text-ink dark:text-white">Playing XI (Active Feed)</h2>
        <span className="text-[13px] text-muted">{match.teams.join(' vs ')}</span>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <h3 className="mb-3 text-[13px] font-semibold uppercase tracking-wide text-muted">
            Batters Observed ({match.teams[0] ?? 'Team A'})
          </h3>
          {batters.length === 0 ? (
            <p className="text-[14px] text-muted">Populates as players bat in the live feed.</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {batters.map((b) => (
                <li key={b.name}>
                  <button
                    type="button"
                    onClick={() => onSelectPlayer(b.name)}
                    className="flex w-full items-center justify-between py-2.5 text-left text-[14px] hover:text-brand"
                  >
                    <span className="font-semibold text-ink dark:text-white">{b.name}</span>
                    <span className="tabular-nums text-[13px] text-muted">
                      {b.runs} ({b.balls})
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="mb-3 text-[13px] font-semibold uppercase tracking-wide text-muted">
            Bowlers Observed ({match.teams[1] ?? 'Team B'})
          </h3>
          {bowlers.length === 0 ? (
            <p className="text-[14px] text-muted">Populates as bowlers deliver overs.</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {bowlers.map((w) => (
                <li key={w.name}>
                  <button
                    type="button"
                    onClick={() => onSelectPlayer(w.name)}
                    className="flex w-full items-center justify-between py-2.5 text-left text-[14px] hover:text-brand"
                  >
                    <span className="font-semibold text-ink dark:text-white">{w.name}</span>
                    <span className="tabular-nums text-[13px] text-muted">
                      {w.wickets}/{w.runsConceded} ({w.overs})
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
});

interface MatchInfoPanelProps {
  match: Match;
  batters: BatterAnalytics[];
  bowlers: BowlerAnalytics[];
  onSelectPlayer: (name: string) => void;
}

export const MatchInfoPanel = memo(function MatchInfoPanel({
  match,
  batters,
  bowlers,
  onSelectPlayer,
}: MatchInfoPanelProps) {
  const details = [
    { label: 'Series', value: match.title },
    { label: 'Teams', value: match.teams.join(' vs ') },
    { label: 'Format', value: `${match.format} (${match.maxOvers} overs)` },
    { label: 'Status', value: match.status.toUpperCase() },
    { label: 'Venue', value: match.venue },
    { label: 'Date', value: 'Thu, 15 Apr 2027' },
    { label: 'Start Time', value: '7:30 PM Local' },
    { label: 'Toss', value: `${match.teams[0] ?? 'Team A'} won the toss (placeholder)` },
    { label: 'Umpires', value: 'Richard Illingworth, Nitin Menon' },
    { label: 'Match Referee', value: 'Ranjan Madugalle' },
    { label: 'Weather', value: '28°C · Clear, Light Breeze' },
    { label: 'Pitch Report', value: 'Balanced surface · Good bounce' },
  ];

  return (
    <div className="space-y-5">
      <section className="kb-card">
        <h2 className="mb-4 text-[20px] font-bold text-ink dark:text-white">Match Info</h2>
        <dl className="divide-y divide-slate-100 dark:divide-slate-800">
          {details.map((item) => (
            <div
              key={item.label}
              className="flex flex-wrap items-center justify-between gap-2 py-3 text-[15px]"
            >
              <dt className="text-muted">{item.label}</dt>
              <dd className="text-right font-semibold text-ink dark:text-white">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <SquadsPanel
        match={match}
        batters={batters}
        bowlers={bowlers}
        onSelectPlayer={onSelectPlayer}
      />

      <div className="kb-card flex items-center justify-between gap-3 py-4">
        <span className="text-[13px] text-muted">System architecture and telemetry</span>
        <Link
          to="/dev/architecture"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[13px] font-semibold text-ink hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
        >
          <Server className="h-3.5 w-3.5" aria-hidden="true" />
          Architecture
        </Link>
      </div>
    </div>
  );
});
