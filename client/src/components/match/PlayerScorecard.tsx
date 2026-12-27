import { memo, useMemo, useState } from 'react';
import { WormGraphCard } from '../WormGraphCard';
import { ManhattanGraphCard } from './ManhattanGraphCard';
import { WagonWheelCard } from './WagonWheelCard';
import type { Ball, Innings, WormPoint } from '../../types';
import { formatOver } from '../../utils/format';

interface PlayerScorecardProps {
  inningsList: Innings[];
  teams: string[];
  balls: Ball[];
  currentInnings: number;
  currentBatsman: string;
  target: number | null;
  onSelectPlayer: (name: string) => void;
}

interface BatterRow {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  status: string;
  isActive: boolean;
}

interface BowlerRow {
  name: string;
  overs: string;
  maidens: number;
  runs: number;
  wickets: number;
  economy: number;
  dots: number;
}

interface PartnershipRow {
  label: string;
  runs: number;
  balls: number;
  wicketNumber: number | null;
}

export const PlayerScorecard = memo(function PlayerScorecard({
  inningsList,
  teams,
  balls,
  currentInnings,
  currentBatsman,
  target,
  onSelectPlayer,
}: PlayerScorecardProps) {
  const inningsNumbers = useMemo(() => {
    const set = new Set<number>([1]);
    for (const inn of inningsList) set.add(inn.innings);
    for (const b of balls) set.add(b.innings);
    set.add(currentInnings);
    return [...set].sort((a, b) => a - b);
  }, [inningsList, balls, currentInnings]);

  const [selectedInnings, setSelectedInnings] = useState<number>(currentInnings);
  const activeInnings = inningsNumbers.includes(selectedInnings) ? selectedInnings : inningsNumbers[0];

  const data = useMemo(() => {
    const inningsBalls = balls.filter((b) => b.innings === activeInnings);
    const batterMap = new Map<
      string,
      { runs: number; balls: number; fours: number; sixes: number; status: string }
    >();
    const bowlerMap = new Map<
      string,
      { legal: number; maidens: number; runs: number; wickets: number; dots: number }
    >();
    const overRunsByBowler = new Map<string, number>();
    const fow: Array<{ num: number; score: string; batter: string; over: string }> = [];
    const partnerships: PartnershipRow[] = [];
    const breakdown = { dots: 0, ones: 0, twos: 0, threes: 0, fours: 0, sixes: 0, extras: 0 };
    const extras = { total: 0, wides: 0, noballs: 0, byes: 0, legbyes: 0 };
    const worm: WormPoint[] = [];

    let pRuns = 0;
    let pBalls = 0;
    let pBatters = new Set<string>();
    let wicketCounter = 0;

    for (const ball of inningsBalls) {
      // Batting
      const bat = batterMap.get(ball.batsman) ?? {
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        status: 'not out',
      };
      bat.runs += ball.runsOffBat;
      if (ball.extraType !== 'wide') bat.balls += 1;
      if (ball.runsOffBat === 4) bat.fours += 1;
      if (ball.runsOffBat === 6) bat.sixes += 1;
      if (ball.wicket) {
        bat.status = ball.wicketType || 'out';
        wicketCounter += 1;
        fow.push({
          num: wicketCounter,
          score: `${ball.scoreAfter.runs}/${ball.scoreAfter.wickets}`,
          batter: ball.batsman,
          over: formatOver(ball.over, ball.ballInOver),
        });
      }
      batterMap.set(ball.batsman, bat);

      // Bowling
      const bowl = bowlerMap.get(ball.bowler) ?? { legal: 0, maidens: 0, runs: 0, wickets: 0, dots: 0 };
      const ovKey = `${ball.bowler}:${ball.over}`;
      const ovRuns = (overRunsByBowler.get(ovKey) ?? 0) + ball.totalRuns;
      overRunsByBowler.set(ovKey, ovRuns);
      if (ball.legalBall) bowl.legal += 1;
      bowl.runs += ball.totalRuns;
      if (ball.wicket) bowl.wickets += 1;
      if (ball.extraType === 'none' && ball.totalRuns === 0) bowl.dots += 1;
      if (ball.legalBall && ball.ballInOver === 6 && ovRuns === 0) bowl.maidens += 1;
      bowlerMap.set(ball.bowler, bowl);

      // Extras & Scoring breakdown
      if (ball.extraRuns > 0 || ball.extraType !== 'none') {
        extras.total += ball.extraRuns;
        breakdown.extras += ball.extraRuns;
        if (ball.extraType === 'wide') extras.wides += ball.extraRuns;
        if (ball.extraType === 'noball') extras.noballs += ball.extraRuns;
        if (ball.extraType === 'bye') extras.byes += ball.extraRuns;
        if (ball.extraType === 'legbye') extras.legbyes += ball.extraRuns;
      }
      if (ball.extraType === 'none' && ball.runsOffBat === 0 && !ball.wicket) breakdown.dots += 1;
      else if (ball.runsOffBat === 1) breakdown.ones += 1;
      else if (ball.runsOffBat === 2) breakdown.twos += 1;
      else if (ball.runsOffBat === 3) breakdown.threes += 1;
      else if (ball.runsOffBat === 4) breakdown.fours += 1;
      else if (ball.runsOffBat === 6) breakdown.sixes += 1;

      // Partnerships
      pBatters.add(ball.batsman);
      pRuns += ball.totalRuns;
      if (ball.legalBall) pBalls += 1;
      if (ball.wicket) {
        partnerships.push({
          label: [...pBatters].slice(0, 2).join(' & ') || ball.batsman,
          runs: pRuns,
          balls: pBalls,
          wicketNumber: wicketCounter,
        });
        pRuns = 0;
        pBalls = 0;
        pBatters = new Set<string>();
      }

      // Worm point
      const [ovPart = '0', ballPart = '0'] = ball.scoreAfter.overs.split('.');
      const legalBalls = (Number.parseInt(ovPart, 10) || 0) * 6 + (Number.parseInt(ballPart, 10) || 0);
      worm.push({
        seq: ball.seq,
        innings: ball.innings,
        overLabel: ball.scoreAfter.overs,
        legalBalls,
        runs: ball.scoreAfter.runs,
        wickets: ball.scoreAfter.wickets,
        runRate: ball.scoreAfter.runRate,
        isWicket: ball.wicket,
      });
    }

    if (pRuns > 0 || pBalls > 0) {
      partnerships.push({
        label: [...pBatters].slice(0, 2).join(' & ') || 'Current stand',
        runs: pRuns,
        balls: pBalls,
        wicketNumber: null,
      });
    }

    const batters: BatterRow[] = [...batterMap.entries()].map(([name, b]) => ({
      name,
      runs: b.runs,
      balls: b.balls,
      fours: b.fours,
      sixes: b.sixes,
      strikeRate: b.balls === 0 ? 0 : (b.runs / b.balls) * 100,
      status: b.status,
      isActive: activeInnings === currentInnings && name === currentBatsman && b.status === 'not out',
    }));

    const bowlers: BowlerRow[] = [...bowlerMap.entries()].map(([name, w]) => ({
      name,
      overs: `${Math.floor(w.legal / 6)}.${w.legal % 6}`,
      maidens: w.maidens,
      runs: w.runs,
      wickets: w.wickets,
      economy: w.legal === 0 ? 0 : (w.runs / w.legal) * 6,
      dots: w.dots,
    }));

    const lastBall = inningsBalls.length > 0 ? inningsBalls[inningsBalls.length - 1] : null;
    const inningsScore = inningsList.find((i) => i.innings === activeInnings);
    const totalRuns = lastBall?.scoreAfter.runs ?? inningsScore?.runs ?? 0;
    const totalWickets = lastBall?.scoreAfter.wickets ?? inningsScore?.wickets ?? 0;
    const totalOvers =
      lastBall?.scoreAfter.overs ??
      `${Math.floor((inningsScore?.legalBalls ?? 0) / 6)}.${(inningsScore?.legalBalls ?? 0) % 6}`;

    return {
      batters,
      bowlers,
      fow,
      partnerships,
      breakdown,
      extras,
      worm,
      totalRuns,
      totalWickets,
      totalOvers,
    };
  }, [balls, inningsList, activeInnings, currentInnings, currentBatsman]);

  const breakdownItems = [
    { label: 'Dots (0s)', value: data.breakdown.dots },
    { label: 'Ones (1s)', value: data.breakdown.ones },
    { label: 'Twos (2s)', value: data.breakdown.twos },
    { label: 'Threes (3s)', value: data.breakdown.threes },
    { label: 'Fours (4s)', value: data.breakdown.fours },
    { label: 'Sixes (6s)', value: data.breakdown.sixes },
    { label: 'Extra runs', value: data.breakdown.extras },
  ];

  return (
    <div className="space-y-5">
      {/* Innings Tabs */}
      <div className="kb-card flex flex-wrap items-center justify-between gap-3 py-4">
        <div role="tablist" aria-label="Innings selector" className="flex flex-wrap gap-2">
          {inningsNumbers.map((num) => {
            const label = num === 1 ? '1st Innings' : num === 2 ? '2nd Innings' : `Innings ${num}`;
            const teamName = teams[num - 1];
            const selected = num === activeInnings;
            return (
              <button
                key={num}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setSelectedInnings(num)}
                className={`rounded-xl px-4 py-2 text-[14px] font-semibold transition-colors ${
                  selected
                    ? 'bg-ink text-white dark:bg-brand'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {label}
                {teamName ? ` · ${teamName}` : ''}
              </button>
            );
          })}
        </div>
        <div className="text-[15px] font-bold tabular-nums text-ink dark:text-white">
          {data.totalRuns}/{data.totalWickets}{' '}
          <span className="font-normal text-muted">({data.totalOvers} ov)</span>
        </div>
      </div>

      {/* Batting */}
      <section className="kb-card">
        <h2 className="mb-4 text-[20px] font-bold text-ink dark:text-white">Batting</h2>
        {data.batters.length === 0 ? (
          <p className="text-[15px] text-muted">No batting records for this innings yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[500px] text-left text-[15px]">
              <thead>
                <tr className="border-b border-slate-200 text-[13px] font-semibold text-muted dark:border-slate-700">
                  <th className="pb-3 pr-3">Batter</th>
                  <th className="pb-3 px-2">Status</th>
                  <th className="pb-3 px-2 text-right">R</th>
                  <th className="pb-3 px-2 text-right">B</th>
                  <th className="pb-3 px-2 text-right">4s</th>
                  <th className="pb-3 px-2 text-right">6s</th>
                  <th className="pb-3 pl-2 text-right">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.batters.map((b) => (
                  <tr key={b.name}>
                    <td className="py-3 pr-3">
                      <button
                        type="button"
                        onClick={() => onSelectPlayer(b.name)}
                        className="font-semibold text-ink hover:text-brand dark:text-white"
                      >
                        {b.name}
                        {b.isActive ? ' *' : ''}
                      </button>
                    </td>
                    <td className="px-2 py-3 text-[13px] text-muted">{b.status}</td>
                    <td className="px-2 py-3 text-right font-bold tabular-nums text-ink dark:text-white">
                      {b.runs}
                    </td>
                    <td className="px-2 py-3 text-right tabular-nums text-muted">{b.balls}</td>
                    <td className="px-2 py-3 text-right tabular-nums text-ink dark:text-slate-200">
                      {b.fours}
                    </td>
                    <td className="px-2 py-3 text-right tabular-nums text-ink dark:text-slate-200">
                      {b.sixes}
                    </td>
                    <td className="pl-2 py-3 text-right tabular-nums text-muted">
                      {b.strikeRate.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Extras */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-[14px] dark:border-slate-800">
          <span className="font-semibold text-ink dark:text-white">Extras</span>
          <span className="tabular-nums text-muted">
            <strong className="text-ink dark:text-white">{data.extras.total}</strong>{' '}
            (wd {data.extras.wides}, nb {data.extras.noballs}, b {data.extras.byes}, lb {data.extras.legbyes})
          </span>
        </div>
      </section>

      {/* Bowling */}
      <section className="kb-card">
        <h2 className="mb-4 text-[20px] font-bold text-ink dark:text-white">Bowling</h2>
        {data.bowlers.length === 0 ? (
          <p className="text-[15px] text-muted">No bowling figures for this innings yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[440px] text-left text-[15px]">
              <thead>
                <tr className="border-b border-slate-200 text-[13px] font-semibold text-muted dark:border-slate-700">
                  <th className="pb-3 pr-3">Bowler</th>
                  <th className="pb-3 px-2 text-right">O</th>
                  <th className="pb-3 px-2 text-right">M</th>
                  <th className="pb-3 px-2 text-right">R</th>
                  <th className="pb-3 px-2 text-right">W</th>
                  <th className="pb-3 px-2 text-right">Econ</th>
                  <th className="pb-3 pl-2 text-right">Dots</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.bowlers.map((w) => (
                  <tr key={w.name}>
                    <td className="py-3 pr-3">
                      <button
                        type="button"
                        onClick={() => onSelectPlayer(w.name)}
                        className="font-semibold text-ink hover:text-brand dark:text-white"
                      >
                        {w.name}
                      </button>
                    </td>
                    <td className="px-2 py-3 text-right tabular-nums text-muted">{w.overs}</td>
                    <td className="px-2 py-3 text-right tabular-nums text-muted">{w.maidens}</td>
                    <td className="px-2 py-3 text-right tabular-nums text-ink dark:text-slate-200">
                      {w.runs}
                    </td>
                    <td className="px-2 py-3 text-right font-bold tabular-nums text-red-600 dark:text-red-400">
                      {w.wickets}
                    </td>
                    <td className="px-2 py-3 text-right tabular-nums text-ink dark:text-slate-200">
                      {w.economy.toFixed(2)}
                    </td>
                    <td className="pl-2 py-3 text-right tabular-nums text-muted">{w.dots}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Fall of Wickets & Partnerships */}
      <div className="grid gap-5 md:grid-cols-2">
        <section className="kb-card">
          <h2 className="mb-4 text-[20px] font-bold text-ink dark:text-white">Fall of Wickets</h2>
          {data.fow.length === 0 ? (
            <p className="text-[15px] text-muted">No wickets have fallen yet.</p>
          ) : (
            <ul className="space-y-2.5 text-[14px]">
              {data.fow.map((item) => (
                <li
                  key={`${item.num}-${item.over}`}
                  className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-b-0 dark:border-slate-800"
                >
                  <span className="font-semibold text-ink dark:text-white">
                    {item.score} · {item.batter}
                  </span>
                  <span className="tabular-nums text-muted">{item.over} ov</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="kb-card">
          <h2 className="mb-4 text-[20px] font-bold text-ink dark:text-white">Partnerships</h2>
          {data.partnerships.length === 0 ? (
            <p className="text-[15px] text-muted">No partnerships recorded yet.</p>
          ) : (
            <ul className="space-y-2.5 text-[14px]">
              {data.partnerships.map((p, idx) => (
                <li
                  key={`${p.label}-${idx}`}
                  className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-b-0 dark:border-slate-800"
                >
                  <span className="truncate pr-3 font-medium text-ink dark:text-white">
                    {p.label}
                  </span>
                  <span className="shrink-0 tabular-nums font-semibold text-ink dark:text-white">
                    {p.runs}{' '}
                    <span className="font-normal text-muted">({p.balls})</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Run Rate Graph */}
      <WormGraphCard points={data.worm} target={activeInnings > 1 ? target : null} />

      {/* Manhattan & Wagon Wheel */}
      <div className="grid gap-5 xl:grid-cols-2">
        <ManhattanGraphCard balls={balls} innings={activeInnings} />
        <WagonWheelCard balls={balls} innings={activeInnings} />
      </div>

      {/* Scoring Breakdown */}
      <section className="kb-card">
        <h2 className="mb-4 text-[20px] font-bold text-ink dark:text-white">Scoring Breakdown</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
          {breakdownItems.map((item) => (
            <div
              key={item.label}
              className="rounded-[12px] border border-slate-100 bg-slate-50 px-3 py-3 text-center dark:border-slate-800 dark:bg-slate-800/50"
            >
              <div className="text-[22px] font-bold tabular-nums text-ink dark:text-white">
                {item.value}
              </div>
              <div className="mt-0.5 text-[12px] text-muted">{item.label}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
});
