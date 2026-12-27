import { auditCatalogMatches, maxOversForFormat } from './matchValidator';
import { PLAYERS, PLAYERS_BY_TEAM } from './players';
import { getStadiumsForTournament } from './stadiums';
import { getTeamInfo, TEAMS } from './teams';
import { SIMULATED_SEASON_DATE, TOURNAMENTS } from './tournaments';

export interface BattingLine {
  name: string;
  status: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
}

export interface BowlingLine {
  name: string;
  overs: string;
  maidens?: number;
  runs: number;
  wickets: number;
  economy: number;
  dots: number;
}

export interface CatalogInnings {
  innings: number;
  battingTeam: string;
  battingTeamName: string;
  bowlingTeam: string;
  bowlingTeamName: string;
  runs: number;
  wickets: number;
  overs: string;
  extras: { total: number; wides: number; noballs: number; byes: number; legbyes: number };
  batting: BattingLine[];
  bowling: BowlingLine[];
  fallOfWickets: Array<{ wicket: number; score: string; batter: string; over: string }>;
  partnerships: Array<{ batters: string; runs: number; balls: number }>;
  manhattan: Array<{ over: number; runs: number; wickets: number }>;
}

export interface CatalogCommentary {
  overLabel: string;
  event: string;
  text: string;
  score: string;
}

export interface LiveMatchDetail {
  innings: 1 | 2;
  phase: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  currentRR: number;
  target: number | null;
  runsNeeded: number | null;
  ballsRemaining: number | null;
  requiredRR: number | null;
  striker: string;
  nonStriker: string;
  strikerRuns?: number;
  strikerBalls?: number;
  nonStrikerRuns?: number;
  nonStrikerBalls?: number;
  bowler: string;
  bowlerLegalBalls?: number;
  bowlerRuns?: number;
  bowlerWickets?: number;
  partnership: string;
  lastWicket: string | null;
  lastOverBalls: string[];
  currentOverBalls?: string[];
  lastBallToken?: string;
  lastBallSeq?: number;
  inningsBreakEndsAt?: string | null;
  currentOverRuns?: number;
  projectedScore?: number;
  highestPartnership?: string;
  flowEvents?: string[];
  daySession?: string;
}

export interface CatalogMatch {
  id: string;
  tournamentId: string;
  tournamentName: string;
  format: 'T20' | 'ODI' | 'Test' | 'The Hundred';
  status: 'live' | 'upcoming' | 'completed';
  date: string;
  venue: string;
  city: string;
  toss: string;
  teamAShort: string;
  teamAName: string;
  teamBShort: string;
  teamBName: string;
  teamAScore: string;
  teamBScore: string;
  target: number | null;
  winner: string | null;
  winnerShort: string | null;
  result: string | null;
  statusLine: string;
  summary: string;
  playerOfTheMatch: { name: string; teamShort: string; stats: string } | null;
  winProbability?: {
    teamA: number;
    teamB: number;
    reason: string;
  };
  liveDetail?: LiveMatchDetail;
  innings: CatalogInnings[];
  commentary: CatalogCommentary[];
}

export interface NewsArticle {
  id: string;
  title: string;
  summary: string;
  category: string;
  tag: string;
  publishedAt: string;
  readTime: string;
}

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildScorecardInnings(
  inningsNumber: number,
  batShort: string,
  bowlShort: string,
  format: CatalogMatch['format'],
  targetRuns: number | null,
  rng: () => number,
): CatalogInnings {
  const maxOvers = maxOversForFormat(format);
  const batTeam = getTeamInfo(batShort);
  const bowlTeam = getTeamInfo(bowlShort);
  const batSquad = (PLAYERS_BY_TEAM.get(batShort) ?? PLAYERS.slice(0, 8)).slice(0, 8);
  const bowlSquad = (PLAYERS_BY_TEAM.get(bowlShort) ?? PLAYERS.slice(0, 6))
    .slice(-5)
    .reverse();

  // Believable realistic score ranges per format
  const baseFirst =
    format === 'ODI'
      ? Math.round(255 + rng() * 85)
      : format === 'Test'
        ? Math.round(310 + rng() * 140)
        : format === 'The Hundred'
          ? Math.round(132 + rng() * 48)
          : Math.round(142 + rng() * 76); // T20: 142-218

  const isChaseWin = targetRuns !== null && rng() > 0.48;
  const finalRuns =
    targetRuns === null
      ? baseFirst
      : isChaseWin
        ? targetRuns + Math.floor(1 + rng() * (format === 'Test' ? 2 : 5))
        : Math.max(Math.round(baseFirst * 0.6), targetRuns - Math.floor(4 + rng() * (format === 'ODI' ? 42 : 24)));

  const finalWickets = isChaseWin
    ? Math.floor(2 + rng() * 6)
    : Math.floor(5 + rng() * 5);

  const wides = Math.floor(2 + rng() * 6);
  const noballs = Math.floor(rng() * 3);
  const byes = Math.floor(rng() * 3);
  const legbyes = Math.floor(1 + rng() * 4);
  const extrasTotal = wides + noballs + byes + legbyes;
  const batRunsGoal = Math.max(40, finalRuns - extrasTotal);

  const oversPlayed = isChaseWin
    ? Math.max(Math.floor(maxOvers * 0.75), maxOvers - Math.floor(1 + rng() * 3))
    : maxOvers;
  const totalLegalBalls = isChaseWin
    ? oversPlayed * 6 - Math.floor(1 + rng() * 5)
    : maxOvers * 6;
  const oversLabel = `${Math.floor(totalLegalBalls / 6)}.${totalLegalBalls % 6}`;

  // Exact distribution: sum(batting.runs) === batRunsGoal so batting + extras === finalRuns EXACTLY
  const weights = batSquad.map((_, i) => (i < 4 ? 1.8 - i * 0.15 : Math.max(0.25, 0.9 - i * 0.12)));
  const wSum = weights.reduce((a, b) => a + b, 0);
  let remainingRuns = batRunsGoal;
  let remainingBalls = totalLegalBalls;

  const batting: BattingLine[] = batSquad.map((player, idx) => {
    const isLast = idx === batSquad.length - 1;
    const share = weights[idx] / wSum;
    const runs = isLast
      ? Math.max(0, remainingRuns)
      : Math.min(remainingRuns, Math.round(batRunsGoal * share * (0.75 + rng() * 0.45)));
    const balls = isLast
      ? Math.max(1, remainingBalls)
      : Math.max(
          4,
          Math.min(
            Math.max(4, remainingBalls - (batSquad.length - idx)),
            Math.round(totalLegalBalls * share * (0.85 + rng() * 0.3)),
          ),
        );
    remainingRuns -= runs;
    remainingBalls -= balls;
    const fours = Math.floor((runs * 0.36) / 4);
    const sixes = format === 'Test' ? Math.floor((runs * 0.08) / 6) : Math.floor((runs * 0.18) / 6);
    const isOut = idx < finalWickets;
    const dismissalBowler = bowlSquad[idx % bowlSquad.length]?.name ?? 'Bowler';
    return {
      name: player.name,
      status: isOut ? (idx % 3 === 0 ? `b ${dismissalBowler}` : `c & b ${dismissalBowler}`) : 'not out',
      runs,
      balls,
      fours,
      sixes,
      strikeRate: balls > 0 ? Number(((runs / balls) * 100).toFixed(1)) : 0,
    };
  });

  // Bowling distribution
  const oversPerBowler = Math.max(1, Math.floor(oversPlayed / Math.max(1, bowlSquad.length)));
  let wkLeft = finalWickets;
  let rLeft = finalRuns;
  const bowling: BowlingLine[] = bowlSquad.map((bowler, idx) => {
    const isLast = idx === bowlSquad.length - 1;
    const ov = isLast ? Math.max(1, oversPlayed - oversPerBowler * idx) : oversPerBowler;
    const w = isLast ? Math.max(0, wkLeft) : Math.min(wkLeft, Math.floor(rng() * 3));
    const r = isLast ? Math.max(0, rLeft) : Math.min(rLeft, Math.round((finalRuns / bowlSquad.length) * (0.8 + rng() * 0.35)));
    wkLeft -= w;
    rLeft -= r;
    return {
      name: bowler.name,
      overs: `${ov}.0`,
      runs: r,
      wickets: w,
      economy: Number((r / ov).toFixed(2)),
      dots: Math.floor(ov * (1.8 + rng() * 2.2)),
    };
  });

  // Manhattan per-over breakdown summing cleanly
  const manhattan: Array<{ over: number; runs: number; wickets: number }> = [];
  let mRunsLeft = finalRuns;
  let mWkLeft = finalWickets;
  const barOvers = Math.min(oversPlayed, maxOvers);
  for (let o = 1; o <= barOvers; o += 1) {
    const isEnd = o === barOvers;
    const r = isEnd
      ? Math.max(0, mRunsLeft)
      : Math.max(1, Math.min(mRunsLeft, Math.round((finalRuns / barOvers) * (0.5 + rng() * 1.0))));
    const w = mWkLeft > 0 && (isEnd || rng() < finalWickets / barOvers) ? 1 : 0;
    mRunsLeft -= r;
    mWkLeft -= w;
    manhattan.push({ over: o, runs: r, wickets: w });
  }

  // Fall of wickets & partnerships
  const fallOfWickets: CatalogInnings['fallOfWickets'] = [];
  const partnerships: CatalogInnings['partnerships'] = [];
  let cumRuns = 0;
  let cumBalls = 0;
  for (let i = 0; i < Math.min(finalWickets, batting.length - 1); i += 1) {
    const wkCount = i + 1;
    const pRuns = Math.max(8, Math.round(finalRuns / (finalWickets + 1)));
    const pBalls = Math.max(10, Math.round(totalLegalBalls / (finalWickets + 1)));
    cumRuns = Math.min(finalRuns, cumRuns + pRuns);
    cumBalls = Math.min(totalLegalBalls, cumBalls + pBalls);
    fallOfWickets.push({
      wicket: wkCount,
      score: `${cumRuns}/${wkCount}`,
      batter: batting[i].name,
      over: `${Math.floor(cumBalls / 6)}.${cumBalls % 6}`,
    });
    partnerships.push({
      batters: `${batting[i].name} & ${batting[i + 1].name}`,
      runs: pRuns,
      balls: pBalls,
    });
  }

  return {
    innings: inningsNumber,
    battingTeam: batShort,
    battingTeamName: batTeam.name,
    bowlingTeam: bowlShort,
    bowlingTeamName: bowlTeam.name,
    runs: finalRuns,
    wickets: finalWickets,
    overs: oversLabel,
    extras: { total: extrasTotal, wides, noballs, byes, legbyes },
    batting,
    bowling,
    fallOfWickets,
    partnerships,
    manhattan,
  };
}

function buildCommentaryHighlights(inn1: CatalogInnings, inn2?: CatalogInnings): CatalogCommentary[] {
  const entries: CatalogCommentary[] = [];
  const src = inn2 ?? inn1;
  const topBat = [...src.batting].sort((a, b) => b.runs - a.runs)[0];
  const topBowl = [...src.bowling].sort((a, b) => b.wickets - a.wickets)[0];

  if (inn2) {
    entries.push({
      overLabel: inn2.overs,
      event: 'RESULT',
      text: `End of the match! ${inn2.battingTeamName} finish on ${inn2.runs}/${inn2.wickets} chasing ${inn1.runs + 1}.`,
      score: `${inn2.runs}/${inn2.wickets}`,
    });
  }
  if (topBat) {
    entries.push({
      overLabel: `${Math.max(1, Math.floor((src.manhattan.length || 4) * 0.72))}.4`,
      event: 'FOUR',
      text: `${topBat.name} threads a crisp drive through extra cover! Moves to ${topBat.runs} (${topBat.balls}).`,
      score: `${Math.round(src.runs * 0.78)}/${Math.max(1, src.wickets - 1)}`,
    });
  }
  if (topBowl && topBowl.wickets > 0) {
    entries.push({
      overLabel: `${Math.max(1, Math.floor((src.manhattan.length || 4) * 0.52))}.2`,
      event: 'WICKET',
      text: `OUT! ${topBowl.name} strikes at a crucial moment — figures now ${topBowl.wickets}/${topBowl.runs}.`,
      score: `${Math.round(src.runs * 0.55)}/${Math.max(1, Math.floor(src.wickets / 2))}`,
    });
  }
  if (src.manhattan.length >= 6) {
    const ppRuns = src.manhattan.slice(0, 6).reduce((s, m) => s + m.runs, 0);
    entries.push({
      overLabel: '6.0',
      event: 'OVER',
      text: `End of Powerplay: ${src.battingTeamName} reach ${ppRuns} in the first 6 overs.`,
      score: `${ppRuns}/1`,
    });
  }
  entries.push({
    overLabel: '0.1',
    event: 'START',
    text: `${src.battingTeamName} begin their innings under bright skies.`,
    score: '0/0',
  });
  return entries;
}

export function computeContextualWinProbability(params: {
  teamAShort: string;
  teamBShort: string;
  currentInnings: number;
  runs: number;
  target: number | null;
  wicketsLost: number;
  legalBalls: number;
  maxOvers: number;
}): { teamA: number; teamB: number; reason: string } {
  const teamA = getTeamInfo(params.teamAShort);
  const teamB = getTeamInfo(params.teamBShort);
  const maxBalls = Math.max(6, params.maxOvers * 6);
  const ballsLeft = Math.max(0, maxBalls - params.legalBalls);
  const wicketsLeft = Math.max(0, 10 - params.wicketsLost);
  const parRR = params.maxOvers <= 10 ? 9.0 : params.maxOvers <= 20 ? 8.25 : params.maxOvers <= 50 ? 5.6 : 3.4;
  const crr = params.legalBalls > 0 ? (params.runs / params.legalBalls) * 6 : parRR;
  const formDiff =
    (teamA.form.filter((f) => f === 'W').length - teamB.form.filter((f) => f === 'W').length) * 1.1;
  const winPctDiff = (teamA.winPct - teamB.winPct) * 0.12;
  const priorBias = Math.max(-0.25, Math.min(0.25, (formDiff + winPctDiff) / 25));

  // Team A always bats 1st; Team B always chases in 2nd innings.
  if (params.currentInnings === 2 && params.target !== null) {
    const runsLeft = Math.max(0, params.target - params.runs);
    if (runsLeft === 0) {
      return {
        teamA: 0,
        teamB: 100,
        reason: `${teamB.name} reached the target of ${params.target} with ${wicketsLeft} wickets remaining.`,
      };
    }
    if (wicketsLeft === 0 || ballsLeft === 0) {
      return {
        teamA: 100,
        teamB: 0,
        reason: `${teamA.name} defended ${params.target} as ${teamB.name} finished ${runsLeft} runs short.`,
      };
    }
    const rrr = (runsLeft / Math.max(1, ballsLeft)) * 6;
    const wktMult =
      wicketsLeft >= 7 ? 1.06 : wicketsLeft >= 5 ? 0.98 : wicketsLeft >= 3 ? 0.84 : wicketsLeft === 2 ? 0.68 : 0.5;
    const achievableRR = parRR * wktMult;
    const urgency = 1 + Math.max(0, Math.min(0.7, (1 - ballsLeft / maxBalls) * 0.7));
    const logitB = ((achievableRR - rrr) * 0.42 * urgency) + (wicketsLeft - 5) * 0.16 - priorBias;
    const probB = Math.max(2, Math.min(98, Math.round((1 / (1 + Math.exp(-logitB))) * 100)));
    const probA = 100 - probB;
    const reason =
      probB >= 55
        ? `${teamB.name} need ${runsLeft} runs from ${ballsLeft} balls with ${wicketsLeft} wickets left (RRR ${rrr.toFixed(2)}).`
        : `${teamA.name} hold the edge as ${teamB.name} require ${runsLeft} from ${ballsLeft} balls (RRR ${rrr.toFixed(2)}).`;
    return { teamA: probA, teamB: probB, reason };
  }

  // Innings 1: Bayesian-smoothed run rate toward format par so early overs stay realistic.
  const progress = Math.max(0, Math.min(1, params.legalBalls / maxBalls));
  const priorBalls = Math.min(24, Math.max(12, maxBalls * 0.2));
  const smoothedRR = (params.runs + (parRR * priorBalls) / 6) / ((params.legalBalls + priorBalls) / 6);
  const expectedWicketsLeft = 10 - progress * 5.8;
  const rawLogitA = (smoothedRR - parRR) * 0.34 + (wicketsLeft - expectedWicketsLeft) * 0.22 + priorBias;
  const maxLogit = progress < 0.35 ? 1.2 : 2.4;
  const dampLogitA = Math.max(-maxLogit, Math.min(maxLogit, rawLogitA));
  const probA = Math.max(10, Math.min(90, Math.round((1 / (1 + Math.exp(-dampLogitA))) * 100)));
  const reason = `${probA >= 50 ? teamA.name : teamB.name} hold the edge on CRR ${crr.toFixed(2)} with ${wicketsLeft} wickets in hand.`;
  return { teamA: probA, teamB: 100 - probA, reason };
}

const TEST_ONLY_SET = new Set([
  'Marnus Labuschagne',
  'Usman Khawaja',
  'Zak Crawley',
  'Dimuth Karunaratne',
  'Taijul Islam',
  'Saud Shakeel',
  'Mushfiqur Rahim',
]);

function generateLastOver(rng: () => number, isTest: boolean): string[] {
  const legalPool = isTest
    ? ['0', '0', '0', '1', '0', '2', '4', '0', '1']
    : ['0', '1', '1', '2', '4', '0', '1', '6', '2', '4', '0', 'W'];
  const tokens: string[] = [];
  let legalCount = 0;
  let extras = 0;
  while (legalCount < 6) {
    if (!isTest && extras < 2 && rng() < 0.08) {
      tokens.push(rng() < 0.55 ? 'wd' : 'nb');
      extras += 1;
    } else {
      tokens.push(legalPool[Math.floor(rng() * legalPool.length)]);
      legalCount += 1;
    }
  }
  return tokens;
}

function formatFixtureLabel(date: Date, anchorDate: Date, slotTime: string): string {
  const diffDays = Math.round((date.getTime() - anchorDate.getTime()) / 86_400_000);
  if (diffDays <= 0) return `Today · ${slotTime}`;
  if (diffDays === 1) return `Tomorrow · ${slotTime}`;
  const dayStr = date.toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  return `${dayStr} · ${slotTime}`;
}

function curWicketsSafe(w: number): number {
  return Math.max(0, Math.min(10, w));
}

function buildCatalog(): {
  matches: CatalogMatch[];
  news: NewsArticle[];
} {
  const rng = createRng(20270415);
  const rawMatches: CatalogMatch[] = [];
  const anchorMs = SIMULATED_SEASON_DATE.getTime();

  const completedTournaments = TOURNAMENTS.filter((t) => t.status === 'Completed');
  const upcomingTournaments = TOURNAMENTS.filter((t) => t.status === 'Upcoming');

  // 1. 60 COMPLETED matches strictly BEFORE April 15, 2027 (host-matched venues!)
  for (let i = 0; i < 60; i += 1) {
    const tournament = completedTournaments[i % completedTournaments.length];
    const pool = tournament.teams.length >= 2 ? tournament.teams : ['IND', 'AUS', 'ENG', 'SA'];
    const idxA = i % pool.length;
    const idxB = (idxA + 1 + Math.floor(rng() * (pool.length - 1))) % pool.length;
    const teamAShort = pool[idxA];
    const teamBShort = pool[idxB === idxA ? (idxA + 1) % pool.length : idxB];
    const teamA = getTeamInfo(teamAShort);
    const teamB = getTeamInfo(teamBShort);
    const hostStadiums = getStadiumsForTournament(tournament.id);
    const stadium = hostStadiums[i % hostStadiums.length];

    const inn1 = buildScorecardInnings(1, teamAShort, teamBShort, tournament.format, null, rng);
    const target = inn1.runs + 1;
    const inn2 = buildScorecardInnings(2, teamBShort, teamAShort, tournament.format, target, rng);
    const bWins = inn2.runs > inn1.runs;
    const isTie = inn2.runs === inn1.runs;
    const winnerTeam = isTie ? null : bWins ? teamB : teamA;
    const result = isTie
      ? tournament.format === 'Test'
        ? 'Match Drawn'
        : 'Match Tied'
      : bWins
        ? `${teamB.name} won by ${Math.max(1, 10 - inn2.wickets)} wickets`
        : `${teamA.name} won by ${Math.max(1, inn1.runs - inn2.runs)} runs`;

    const winInnings = bWins ? inn2 : inn1;
    const potmBat = [...winInnings.batting].sort((a, b) => b.runs - a.runs)[0];
    const matchDate = new Date(anchorMs - (i + 2) * 86_400_000 * 3).toISOString();

    rawMatches.push({
      id: `comp-${tournament.id}-${i + 1}`,
      tournamentId: tournament.id,
      tournamentName: tournament.name,
      format: tournament.format,
      status: 'completed',
      date: matchDate,
      venue: stadium.name,
      city: stadium.city,
      toss: `${rng() > 0.5 ? teamA.name : teamB.name} won the toss and elected to ${rng() > 0.45 ? 'bat' : 'field'} first`,
      teamAShort,
      teamAName: teamA.name,
      teamBShort,
      teamBName: teamB.name,
      teamAScore: `${inn1.runs}/${inn1.wickets} (${inn1.overs})`,
      teamBScore: `${inn2.runs}/${inn2.wickets} (${inn2.overs})`,
      target,
      winner: isTie ? (tournament.format === 'Test' ? 'Draw' : 'Tie') : winnerTeam!.name,
      winnerShort: winnerTeam ? winnerTeam.shortName : null,
      result,
      statusLine: result,
      summary: `${winnerTeam ? winnerTeam.name : 'Both teams'} delivered a memorable contest at ${stadium.name}, highlighted by ${potmBat.name}'s ${potmBat.runs} (${potmBat.balls}).`,
      playerOfTheMatch: {
        name: potmBat.name,
        teamShort: winnerTeam ? winnerTeam.shortName : teamA.shortName,
        stats: `${potmBat.runs} (${potmBat.balls})`,
      },
      innings: [inn1, inn2],
      commentary: buildCommentaryHighlights(inn1, inn2),
    });
  }

  // 2. 6 LIVE international matches — each with a DISTINCT series name & independent calculations!
  const liveConfigs: Array<[string, string, string, 1 | 2, string]> = [
    ['icc-t20-wc', 'IND', 'AUS', 2, 'ICC T20 World Cup'],
    ['bilateral-t20i', 'ENG', 'SA', 1, 'Bilateral T20I Series'],
    ['tri-series', 'PAK', 'NZ', 2, 'International Tri-Series'],
    ['asia-cup', 'SL', 'BAN', 1, 'Asia Cup T20'],
    ['bilateral-t20i', 'WI', 'AFG', 2, 'Caribbean T20I Series'],
    ['wtc-2027', 'AUS', 'IND', 2, 'ICC World Test Championship'],
  ];
  liveConfigs.forEach(([tId, shortA, shortB, curInn, displaySeries], idx) => {
    const t = TOURNAMENTS.find((x) => x.id === tId) ?? TOURNAMENTS[0];
    const maxOvers = maxOversForFormat(t.format);
    const maxLegalBalls = maxOvers * 6;
    const teamA = getTeamInfo(shortA);
    const teamB = getTeamInfo(shortB);
    const hostStadiums = getStadiumsForTournament(t.id);
    const stadium = hostStadiums[(idx + 1) % hostStadiums.length];
    const inn1 = buildScorecardInnings(1, shortA, shortB, t.format, null, rng);

    const isTest = t.format === 'Test';
    const curLegalBalls = isTest
      ? 180 + Math.floor(rng() * 140)
      : curInn === 1
        ? 22 + Math.floor(rng() * 78) // independent ball count across PP / Middle / Death
        : 60 + Math.floor(rng() * 48); // independent chase stage
    const oversStr = `${Math.floor(curLegalBalls / 6)}.${curLegalBalls % 6}`;
    const target = curInn === 2 ? inn1.runs + 1 : null;
    const curWkts = isTest
      ? 2 + Math.floor(rng() * 5)
      : curLegalBalls <= 36
        ? Math.floor(rng() * 3)
        : 2 + Math.floor(rng() * 4);
    const curRuns = isTest
      ? Math.max(95, inn1.runs - Math.floor(28 + rng() * 140))
      : curInn === 1
        ? Math.round((curLegalBalls / 6) * (7.1 + rng() * 2.4))
        : Math.max(60, Math.min(inn1.runs - 12, Math.round((inn1.runs * curLegalBalls) / maxLegalBalls + (rng() - 0.5) * 24)));

    const currentRR = Number(((curRuns * 6) / curLegalBalls).toFixed(2));
    const runsNeeded = !isTest && target !== null ? Math.max(1, target - curRuns) : null;
    const ballsRemaining = !isTest && curInn === 2 ? Math.max(1, maxLegalBalls - curLegalBalls) : null;
    const requiredRR =
      !isTest && runsNeeded !== null && ballsRemaining !== null
        ? Number(((runsNeeded * 6) / ballsRemaining).toFixed(2))
        : null;

    const phase = isTest
      ? `Day ${2 + (idx % 3)} · Session ${1 + (idx % 3)}`
      : curLegalBalls <= 36
        ? 'Powerplay'
        : curLegalBalls >= maxLegalBalls - 24
          ? 'Death Overs'
          : 'Middle Overs';

    const winProb = computeContextualWinProbability({
      teamAShort: shortA,
      teamBShort: shortB,
      currentInnings: curInn,
      runs: curRuns,
      target,
      wicketsLost: curWkts,
      legalBalls: curLegalBalls,
      maxOvers,
    });

    const fullBatSquad = PLAYERS_BY_TEAM.get(curInn === 2 ? shortB : shortA) ?? PLAYERS.slice(0, 6);
    const batSquad = isTest ? fullBatSquad : fullBatSquad.filter((p) => !TEST_ONLY_SET.has(p.name));
    const fullBowlSquad = PLAYERS_BY_TEAM.get(curInn === 2 ? shortA : shortB) ?? PLAYERS.slice(-5);
    const bowlSquad = fullBowlSquad.filter((p) => p.role === 'Bowler' || p.role === 'All-Rounder');
    const activeBowlSquad = bowlSquad.length > 0 ? bowlSquad : fullBowlSquad.slice(-5);
    const striker = batSquad[Math.min(curWkts, batSquad.length - 1)]?.name ?? 'Batter 1';
    const nonStriker = batSquad[Math.min(curWkts + 1, batSquad.length - 1)]?.name ?? 'Batter 2';
    const bowler = activeBowlSquad[Math.floor(rng() * activeBowlSquad.length)]?.name ?? 'Bowler';
    const pBalls = Math.max(6, Math.min(curLegalBalls, 12 + Math.floor(rng() * 32)));
    const pRuns = Math.max(6, Math.min(curRuns, Math.round(pBalls * (0.9 + rng() * 0.8))));
    const dismissedName = curWkts > 0 ? (batSquad[curWkts - 1]?.name ?? 'Batter') : null;
    const lastWicket = curWkts > 0 ? `${Math.max(4, curRuns - pRuns)}/${curWkts} (${dismissedName})` : null;
    const lastOverBalls = generateLastOver(rng, isTest);

    const statusLine = isTest
      ? `${phase} · ${teamB.name} trail by ${Math.max(1, inn1.runs - curRuns)} runs`
      : curInn === 2
        ? `Need ${runsNeeded} runs · ${ballsRemaining} balls left · RRR ${requiredRR?.toFixed(2)} · CRR ${currentRR.toFixed(2)}`
        : `${phase} · ${curRuns}/${curWicketsSafe(curWkts)} · ${oversStr} ov · CRR ${currentRR.toFixed(2)} · P'ship ${pRuns}(${pBalls})`;

    rawMatches.push({
      id: `live-${tId}-${idx + 1}`,
      tournamentId: t.id,
      tournamentName: displaySeries,
      format: t.format,
      status: 'live',
      date: SIMULATED_SEASON_DATE.toISOString(),
      venue: stadium.name,
      city: stadium.city,
      toss: `${rng() > 0.5 ? teamA.name : teamB.name} won the toss and elected to ${curInn === 2 ? 'bat' : rng() > 0.5 ? 'bat' : 'field'} first`,
      teamAShort: shortA,
      teamAName: teamA.name,
      teamBShort: shortB,
      teamBName: teamB.name,
      teamAScore: curInn === 2 ? `${inn1.runs}/${inn1.wickets} (${inn1.overs})` : `${curRuns}/${curWkts} (${oversStr})`,
      teamBScore: curInn === 2 ? `${curRuns}/${curWkts} (${oversStr})` : 'Yet to bat',
      target,
      winner: null,
      winnerShort: null,
      result: statusLine,
      statusLine,
      summary: `${statusLine} at ${stadium.name}, ${stadium.city}.`,
      playerOfTheMatch: null,
      winProbability: winProb,
      liveDetail: {
        innings: curInn,
        phase,
        runs: curRuns,
        wickets: curWkts,
        legalBalls: curLegalBalls,
        overs: oversStr,
        currentRR,
        target,
        runsNeeded,
        ballsRemaining,
        requiredRR,
        striker,
        nonStriker,
        strikerRuns: Math.round(pRuns * 0.55),
        strikerBalls: Math.max(1, Math.round(pBalls * 0.52)),
        nonStrikerRuns: Math.max(0, pRuns - Math.round(pRuns * 0.55)),
        nonStrikerBalls: Math.max(1, pBalls - Math.max(1, Math.round(pBalls * 0.52))),
        bowler,
        bowlerLegalBalls: 12 + (idx % 3) * 6,
        bowlerRuns: 14 + idx * 4,
        bowlerWickets: idx % 3,
        partnership: `${pRuns}(${pBalls})`,
        lastWicket,
        lastOverBalls,
        currentOverBalls: [],
        lastBallToken: lastOverBalls[lastOverBalls.length - 1] ?? '0',
        lastBallSeq: 1,
        daySession: isTest ? phase : undefined,
      },
      innings: [inn1],
      commentary: buildCommentaryHighlights(inn1),
    });
  });

  // 3. 12 UPCOMING international fixtures with realistic dates, times, and host-matched venues
  const upcomingPairs: Array<[string, string, string, string]> = [
    ['bilateral-t20i', 'IND', 'AUS', '7:30 PM'],
    ['bilateral-t20i', 'ENG', 'SA', '6:30 PM'],
    ['tri-series', 'PAK', 'NZ', '3:00 PM'],
    ['bilateral-t20i', 'SL', 'BAN', '7:00 PM'],
    ['bilateral-t20i', 'WI', 'AFG', '8:00 PM'],
    ['asia-cup', 'IND', 'PAK', '7:30 PM'],
    ['asia-cup', 'SL', 'BAN', '3:30 PM'],
    ['asia-cup', 'AFG', 'NEP', '7:30 PM'],
    ['icc-wc', 'IND', 'AUS', '1:30 PM'],
    ['icc-wc', 'ENG', 'SA', '1:30 PM'],
    ['bilateral-odi', 'IND', 'NZ', '1:30 PM'],
    ['bilateral-odi', 'AUS', 'ENG', '10:00 AM'],
  ];
  upcomingPairs.forEach(([tId, shortA, shortB, slotTime], idx) => {
    const t = upcomingTournaments.find((x) => x.id === tId) ?? TOURNAMENTS.find((x) => x.id === tId) ?? TOURNAMENTS[0];
    const teamA = getTeamInfo(shortA);
    const teamB = getTeamInfo(shortB);
    const hostStadiums = getStadiumsForTournament(t.id);
    const stadium = hostStadiums[idx % hostStadiums.length];
    const offsetDays = t.id === 'icc-wc' ? 95 + idx * 2 : t.id === 'asia-cup' ? 45 + idx * 2 : idx + 1;
    const matchDate = new Date(anchorMs + offsetDays * 86_400_000);
    const scheduleLabel = formatFixtureLabel(matchDate, SIMULATED_SEASON_DATE, slotTime);

    rawMatches.push({
      id: `up-${tId}-${idx + 1}`,
      tournamentId: t.id,
      tournamentName: t.name,
      format: t.format,
      status: 'upcoming',
      date: matchDate.toISOString(),
      venue: stadium.name,
      city: stadium.city,
      toss: 'Toss 30 min before start',
      teamAShort: shortA,
      teamAName: teamA.name,
      teamBShort: shortB,
      teamBName: teamB.name,
      teamAScore: 'Scheduled',
      teamBScore: `Starts ${slotTime}`,
      target: null,
      winner: null,
      winnerShort: null,
      result: null,
      statusLine: scheduleLabel,
      summary: `Scheduled ${t.format} fixture in ${t.name} at ${stadium.name}, ${stadium.city}.`,
      playerOfTheMatch: null,
      innings: [],
      commentary: [],
    });
  });

  // 4. Editorial News Feed — 100% International Cricket (April 2027)
  const news: NewsArticle[] = [
    { id: 'n1', title: 'India and Australia renew fierce T20I rivalry at Wankhede', summary: 'Top-order fireworks and express pace bowling highlight the opening clash of the 2027 bilateral series.', category: 'Match Preview', tag: 'T20I 2027', publishedAt: new Date(anchorMs - 3_600_000).toISOString(), readTime: '3 min read' },
    { id: 'n2', title: 'ICC World Test Championship: Australia and India battle for final berth', summary: 'Day 3 promises gripping reverse swing with the middle session set to decide the crucial first-innings lead.', category: 'Test Cricket', tag: 'WTC 2025-27', publishedAt: new Date(anchorMs - 10_800_000).toISOString(), readTime: '4 min read' },
    { id: 'n3', title: 'Asia Cup 2027 squads to be announced next month', summary: 'Selectors weigh spin-heavy combinations ahead of the upcoming international tournament window.', category: 'Preview', tag: 'Asia Cup 2027', publishedAt: new Date(anchorMs - 21_600_000).toISOString(), readTime: '3 min read' },
    { id: 'n4', title: 'Looking back: ICC Champions Trophy 2026 final highlights', summary: 'Revisit the tactical blueprint behind India’s undefeated 2026 ODI campaign.', category: 'Archive', tag: 'CT 2026', publishedAt: new Date(anchorMs - 43_200_000).toISOString(), readTime: '5 min read' },
    { id: 'n5', title: 'ICC Cricket World Cup 2027 venues finalized across South Africa', summary: 'High-altitude bounce at The Wanderers expected to produce thrilling 300+ totals.', category: 'News', tag: 'WC 2027', publishedAt: new Date(anchorMs - 64_800_000).toISOString(), readTime: '3 min read' },
    { id: 'n6', title: 'Death-overs yorkers: how international pace attacks flip T20I chases', summary: 'Statistical breakdown of economy trends between overs 16 and 20 across recent bilateral series.', category: 'Analysis', tag: 'Stats', publishedAt: new Date(anchorMs - 86_400_000).toISOString(), readTime: '4 min read' },
  ];

  // Validate every match before exposing to the API
  const { validMatches } = auditCatalogMatches(rawMatches, false);
  return { matches: validMatches, news };
}

const CATALOG = buildCatalog();

export const CATALOG_MATCHES = CATALOG.matches;
export const CATALOG_NEWS = CATALOG.news;

export function getRankings() {
  const national = TEAMS.filter((t) => t.isNational);
  const nationalShorts = new Set(national.map((t) => t.shortName));

  // Strictly genuine international batters/wicketkeepers — zero bowlers!
  const topBatters = [...PLAYERS]
    .filter(
      (p) =>
        nationalShorts.has(p.teamShort) &&
        (p.role === 'Batter' || p.role === 'Wicketkeeper'),
    )
    .sort((a, b) => a.iccRanking - b.iccRanking || b.careerRuns - a.careerRuns)
    .slice(0, 10)
    .map((p, idx) => ({
      rank: idx + 1,
      id: p.id,
      name: p.name,
      teamShort: p.teamShort,
      teamName: p.teamName,
      rating: 890 - idx * 21,
      careerRuns: p.careerRuns,
    }));

  // Strictly genuine international bowlers — zero batters/keepers!
  const topBowlers = [...PLAYERS]
    .filter((p) => nationalShorts.has(p.teamShort) && p.role === 'Bowler')
    .sort((a, b) => a.iccRanking - b.iccRanking || b.wickets - a.wickets)
    .slice(0, 10)
    .map((p, idx) => ({
      rank: idx + 1,
      id: p.id,
      name: p.name,
      teamShort: p.teamShort,
      teamName: p.teamName,
      rating: 845 - idx * 19,
      wickets: p.wickets,
    }));

  const formatTeams = (fmt: 't20i' | 'odi' | 'test') =>
    [...national]
      .sort((a, b) => a.iccRanking[fmt] - b.iccRanking[fmt])
      .slice(0, 10)
      .map((t, idx) => ({
        rank: idx + 1,
        shortName: t.shortName,
        name: t.name,
        rating: 274 - idx * 14,
        winPct: t.winPct,
      }));

  return {
    t20i: { teams: formatTeams('t20i'), batters: topBatters, bowlers: topBowlers },
    odi: { teams: formatTeams('odi'), batters: topBatters, bowlers: topBowlers },
    test: { teams: formatTeams('test'), batters: topBatters, bowlers: topBowlers },
  };
}
