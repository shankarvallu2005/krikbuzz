import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { Bell, BellOff } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AskAiPanel } from '../components/match/AskAiPanel';
import { CommentaryFeed } from '../components/match/CommentaryFeed';
import { CreaseStrip } from '../components/match/CreaseStrip';
import { CurrentOverStrip } from '../components/match/CurrentOverStrip';
import { HeroMatchCard } from '../components/match/HeroMatchCard';
import { LiveBallBanner } from '../components/match/LiveBallBanner';
import { MatchLifecycleBanner } from '../components/match/MatchLifecycleBanner';
import { MatchNavBar, type MatchTabId } from '../components/match/MatchNavBar';
import { OversBreakdown } from '../components/match/OversBreakdown';
import { PlayerScorecard } from '../components/match/PlayerScorecard';
import { RightSidebar } from '../components/match/RightSidebar';
import { MatchInfoPanel } from '../components/match/SquadsInfoTabs';
import { PlayerAnalyticsModal } from '../components/PlayerAnalyticsModal';
import { TimelineInsightsCard } from '../components/TimelineInsightsCard';
import { BUCKETS, DEMO_MATCH_ID, FALLBACK_MATCH } from '../constants';
import { useAuth } from '../contexts/authContext';
import { useHeaderMeta } from '../contexts/headerContext';
import { useLivePlay } from '../hooks/useLivePlay';
import { useMatchSocket } from '../hooks/useMatchSocket';
import { useWicketAlerts } from '../hooks/useWicketAlerts';
import {
  askMatch,
  getChat,
  getLeaderboard,
  getMatch,
  getMatchAnalytics,
  getMatchSummaries,
  getMatchTimeline,
  getWinProbability,
  postChat,
  postPrediction,
  simulateBall,
  startMatch,
} from '../services/api';
import type {
  Ball,
  ChatMessage,
  InningsSummary,
  LeaderboardEntry,
  Match,
  MatchAnalyticsSnapshot,
  Prediction,
  RunBucket,
  TimelineEvent,
  WinProbability,
} from '../types';
import { describeError, formatClock } from '../utils/format';

// Lazy-load heavy analytics & highlights sections for faster initial load
const LazyGraphsTab = lazy(() => import('../components/match/GraphsTab'));
const LazyHighlightsTab = lazy(() => import('../components/match/HighlightsTab'));

const EMPTY_BATTERS: MatchAnalyticsSnapshot['players']['batters'] = [];
const EMPTY_BOWLERS: MatchAnalyticsSnapshot['players']['bowlers'] = [];

function TabFallback({ label }: { label: string }) {
  return (
    <div className="kb-card py-16 text-center text-[15px] text-muted">
      Loading {label}...
    </div>
  );
}

export function MatchPage() {
  const { id = DEMO_MATCH_ID } = useParams();
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const { setMatchMeta } = useHeaderMeta();

  const [activeTab, setActiveTab] = useState<MatchTabId>('live');
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);

  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [chatText, setChatText] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const [sendingChat, setSendingChat] = useState(false);

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [bucket, setBucket] = useState<RunBucket>('0-5');
  const [predictionOver, setPredictionOver] = useState<number>(2);
  const [predictionMessage, setPredictionMessage] = useState<string | null>(null);
  const [predictionError, setPredictionError] = useState<string | null>(null);
  const [submittingPrediction, setSubmittingPrediction] = useState(false);
  const [myPrediction, setMyPrediction] = useState<string | null>(null);
  const [simulateError, setSimulateError] = useState<string | null>(null);

  const [winProbability, setWinProbability] = useState<WinProbability | null>(null);
  const [analytics, setAnalytics] = useState<MatchAnalyticsSnapshot | null>(null);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [summaries, setSummaries] = useState<InningsSummary[]>([]);
  const [liveMatchOverride, setLiveMatchOverride] = useState<Partial<Match> | null>(null);

  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);

  const onChat = useCallback((message: ChatMessage) => {
    if (!message?.id) return;
    setChat((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message].slice(-50)));
  }, []);
  const onLeaderboard = useCallback((entries: LeaderboardEntry[]) => {
    if (Array.isArray(entries)) setLeaderboard(entries);
  }, []);
  const onPrediction = useCallback(
    (prediction: Prediction) => {
      if (user && prediction?.userId === user.id) {
        setMyPrediction(`Over ${prediction.over + 1}: ${prediction.bucket}`);
      }
    },
    [user],
  );
  const onWinProbability = useCallback((next: WinProbability) => {
    if (!next?.teamA || !next?.teamB) return;
    setWinProbability((prev) => {
      // Ignore out-of-order older deliveries so probability never jumps backwards.
      if (
        prev &&
        typeof next.seq === 'number' &&
        typeof prev.seq === 'number' &&
        next.seq < prev.seq
      ) {
        return prev;
      }
      if (
        prev &&
        prev.seq === next.seq &&
        prev.teamA.probability === next.teamA.probability &&
        prev.teamB.probability === next.teamB.probability &&
        prev.confidence === next.confidence &&
        prev.reason === next.reason &&
        prev.stability === next.stability
      ) {
        return prev;
      }
      return next;
    });
  }, []);
  const onAnalytics = useCallback((snapshot: MatchAnalyticsSnapshot) => {
    if (!snapshot?.metrics) return;
    setAnalytics((prev) => {
      if (prev && prev.seq === snapshot.seq && prev.innings === snapshot.innings) {
        return prev;
      }
      return snapshot;
    });
  }, []);
  const onTimeline = useCallback((event: TimelineEvent) => {
    if (!event?.id) return;
    setTimeline((prev) =>
      prev.some((e) => e.id === event.id) ? prev : [event, ...prev].slice(0, 60),
    );
  }, []);
  const onSummary = useCallback((summary: InningsSummary) => {
    if (!summary?.innings) return;
    setSummaries((prev) => {
      const filtered = prev.filter((s) => s.innings !== summary.innings);
      return [...filtered, summary].sort((a, b) => a.innings - b.innings);
    });
  }, []);
  const onMatchState = useCallback((nextState: Partial<Match> & { matchId: string }) => {
    if (nextState.matchId !== id) return;
    setLiveMatchOverride(nextState);
  }, [id]);

  const { balls, status, lastSeq, hydrated } = useMatchSocket(id, {
    onChat,
    onLeaderboard,
    onPrediction,
    onWinProbability,
    onAnalytics,
    onTimeline,
    onSummary,
    onMatchState,
  });

  const matchQuery = useQuery({
    queryKey: ['match', id],
    queryFn: () => getMatch(id),
    refetchInterval: 10000,
    retry: false,
  });

  const baseMatch: Match = matchQuery.data ?? (FALLBACK_MATCH as unknown as Match);
  const match: Match = useMemo(
    () => (liveMatchOverride ? { ...baseMatch, ...liveMatchOverride } : baseMatch),
    [baseMatch, liveMatchOverride],
  );
  const loopStartSeq = match.loopStartSeq ?? 0;

  // Scope displayed balls strictly to the current match cycle so looping `demo`
  // never mixes old cycle scores with the active match.
  const cycleBalls = useMemo(
    () => (loopStartSeq > 0 ? balls.filter((b) => b.seq > loopStartSeq) : balls),
    [balls, loopStartSeq],
  );

  // Keep MatchPlaybackEngine mounted continuously across all tab switches,
  // resetting cleanly whenever a `demo` loop cycle rolls over.
  const livePlay = useLivePlay(id, cycleBalls, winProbability, hydrated, loopStartSeq);

  // Clear derived snapshots whenever the demo match starts a new loop cycle.
  useEffect(() => {
    if (loopStartSeq <= 0) return;
    setWinProbability((prev) => (prev && typeof prev.seq === 'number' && prev.seq > loopStartSeq ? prev : null));
    setAnalytics((prev) => (prev && prev.seq > loopStartSeq ? prev : null));
    setTimeline([]);
    setSummaries([]);
  }, [loopStartSeq]);

  const wicketAlerts = useWicketAlerts(
    match.title ?? FALLBACK_MATCH.title,
    cycleBalls,
    hydrated,
  );

  useEffect(() => {
    let active = true;
    getChat(id)
      .then((messages) => {
        if (!active) return;
        setChat((existing) => {
          const byId = new Map<string, ChatMessage>();
          for (const message of [...messages].reverse()) byId.set(message.id, message);
          for (const message of existing) byId.set(message.id, message);
          return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(-50);
        });
      })
      .catch(() => {
        if (active) setChat([]);
      });
    getLeaderboard(id)
      .then((entries) => {
        if (active) setLeaderboard(entries);
      })
      .catch(() => {
        if (active) setLeaderboard([]);
      });
    getWinProbability(id)
      .then((result) => {
        if (active) setWinProbability(result);
      })
      .catch(() => {
        // non-fatal
      });
    getMatchAnalytics(id)
      .then((snapshot) => {
        if (active) setAnalytics(snapshot);
      })
      .catch(() => {
        if (active) setAnalytics(null);
      });
    getMatchTimeline(id)
      .then((events) => {
        if (active) setTimeline(events);
      })
      .catch(() => {
        if (active) setTimeline([]);
      });
    getMatchSummaries(id)
      .then((list) => {
        if (active) setSummaries(list);
      })
      .catch(() => {
        if (active) setSummaries([]);
      });
    return () => {
      active = false;
    };
  }, [id, token]);

  useEffect(() => {
    setLiveMatchOverride(null);
  }, [id]);

  const lifecycleState =
    match.lifecycleState ??
    (match.status === 'completed'
      ? 'FINISHED'
      : match.status === 'upcoming'
        ? 'UPCOMING'
        : match.status === 'innings_break'
          ? 'INNINGS_BREAK'
          : match.currentInnings >= 2
            ? 'SECOND_INNINGS'
            : 'LIVE');
  const isFinished = lifecycleState === 'FINISHED';
  const isLiveNow = lifecycleState === 'LIVE' || lifecycleState === 'SECOND_INNINGS';

  // Authoritative score always comes from persisted match state + current cycle's stored balls;
  // when finished, freeze strictly on the persisted match snapshot.
  const committedBalls = isFinished ? cycleBalls : livePlay.scoreboardBalls;
  const activeInningsNumber = match.currentInnings >= 2 ? 2 : 1;
  const currentInnings =
    match.innings.find((i) => i.innings === activeInningsNumber) ??
    match.innings[match.innings.length - 1];
  const latestBallInInnings = useMemo(() => {
    for (let i = committedBalls.length - 1; i >= 0; i -= 1) {
      if (committedBalls[i].innings === activeInningsNumber) return committedBalls[i];
    }
    return null;
  }, [committedBalls, activeInningsNumber]);
  const latestBall: Ball | null = latestBallInInnings;

  const overCommittedBalls = isFinished ? cycleBalls : livePlay.overBalls;
  const latestOverBall: Ball | null =
    overCommittedBalls.length > 0 ? overCommittedBalls[overCommittedBalls.length - 1] : null;
  const overIndexForStrip = latestOverBall && latestOverBall.innings === activeInningsNumber
    ? Number.parseInt(latestOverBall.scoreAfter.overs.split('.')[0] ?? '0', 10) || 0
    : Math.floor((currentInnings?.legalBalls ?? 0) / 6);

  const scoreFromBalls = latestBall?.scoreAfter ?? null;
  const runs = isFinished ? (currentInnings?.runs ?? 0) : (scoreFromBalls?.runs ?? currentInnings?.runs ?? 0);
  const wickets = isFinished ? (currentInnings?.wickets ?? 0) : (scoreFromBalls?.wickets ?? currentInnings?.wickets ?? 0);
  const overs = isFinished
    ? `${Math.floor((currentInnings?.legalBalls ?? 0) / 6)}.${(currentInnings?.legalBalls ?? 0) % 6}`
    : (scoreFromBalls?.overs ??
      `${Math.floor((currentInnings?.legalBalls ?? 0) / 6)}.${(currentInnings?.legalBalls ?? 0) % 6}`);
  const runRate = isFinished
    ? ((currentInnings?.legalBalls ?? 0) === 0 ? 0 : Number((((currentInnings?.runs ?? 0) / (currentInnings?.legalBalls ?? 1)) * 6).toFixed(2)))
    : (scoreFromBalls?.runRate ?? 0);
  const currentBatsman = latestBall?.batsman ?? match.currentBatsman;
  const currentBowler = latestBall?.bowler ?? match.currentBowler;

  const legalBallsCount = scoreFromBalls
    ? (() => {
        const [ovPart = '0', ballPart = '0'] = scoreFromBalls.overs.split('.');
        return (Number.parseInt(ovPart, 10) || 0) * 6 + (Number.parseInt(ballPart, 10) || 0);
      })()
    : (currentInnings?.legalBalls ?? 0);

  const currentOver = Math.floor(legalBallsCount / 6);
  // Use the authoritative latest server over (raw Socket.IO cycleBalls + match.innings)
  // so predictions never default to an already-started over while playback is catching up.
  const latestRawInInnings = useMemo(() => {
    for (let i = cycleBalls.length - 1; i >= 0; i -= 1) {
      if (cycleBalls[i].innings === activeInningsNumber) return cycleBalls[i];
    }
    return null;
  }, [cycleBalls, activeInningsNumber]);
  const rawServerOver = latestRawInInnings
    ? Number.parseInt(latestRawInInnings.scoreAfter.overs.split('.')[0] ?? '0', 10) || 0
    : 0;
  const serverCurrentOver = Math.max(
    Math.floor((currentInnings?.legalBalls ?? 0) / 6),
    rawServerOver,
  );
  const ballsRemaining = Math.max(0, match.maxOvers * 6 - legalBallsCount);
  const nextPredictableOver = Math.max(currentOver, serverCurrentOver) + 2;
  const predictionsClosedForInnings =
    lifecycleState === 'FINISHED' ||
    lifecycleState === 'INNINGS_BREAK' ||
    nextPredictableOver > match.maxOvers;

  // Derive required run rate from the exact same displayed score/target/ballsRemaining
  // so Hero, Sidebar, and Scorecard never disagree by a ball.
  const isChasing = activeInningsNumber > 1 && match.target !== null;
  const requiredRunRate = isChasing
    ? ballsRemaining > 0
      ? Number(((Math.max(0, (match.target as number) - runs) / ballsRemaining) * 6).toFixed(2))
      : null
    : null;
  const runsNeeded = isChasing && match.target !== null ? Math.max(0, match.target - runs) : null;

  useEffect(() => {
    setMatchMeta({
      title: match.title,
      isLive: match.status === 'live',
      status,
      lastSeq,
    });
  }, [match.title, match.status, status, lastSeq, setMatchMeta]);

  useEffect(() => {
    return () => setMatchMeta(null);
  }, [setMatchMeta]);

  useEffect(() => {
    setPredictionOver((prev) => {
      if (prev > match.maxOvers) return Math.min(match.maxOvers, nextPredictableOver);
      return Math.max(prev, nextPredictableOver);
    });
  }, [nextPredictableOver, match.maxOvers]);

  // Reset prediction input cleanly when a new innings or demo loop begins.
  useEffect(() => {
    setPredictionOver(Math.min(match.maxOvers, nextPredictableOver));
    setPredictionMessage(null);
    setPredictionError(null);
    setMyPrediction(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeInningsNumber, loopStartSeq]);

  const matchData = matchQuery.data;
  const refetchMatch = matchQuery.refetch;
  useEffect(() => {
    if (latestBall && matchData && latestBall.innings !== matchData.currentInnings) {
      void refetchMatch();
    }
  }, [latestBall, matchData, refetchMatch]);

  useEffect(() => {
    if (lastSeq <= 0 || status === 'live') return;
    let active = true;
    getWinProbability(id)
      .then((result) => {
        if (active) setWinProbability(result);
      })
      .catch(() => {
        // retry on next ball
      });
    return () => {
      active = false;
    };
  }, [id, lastSeq, status]);

  const submitChat = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      if (!user) {
        navigate('/login', { state: { from: `/match/${id}` } });
        return;
      }
      setChatError(null);
      setSendingChat(true);
      try {
        const message = await postChat(id, chatText);
        onChat(message);
        setChatText('');
      } catch (err) {
        setChatError(describeError(err));
      } finally {
        setSendingChat(false);
      }
    },
    [user, navigate, id, chatText, onChat],
  );

  const submitPrediction = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      if (!user) {
        navigate('/login', { state: { from: `/match/${id}` } });
        return;
      }
      setPredictionMessage(null);
      setPredictionError(null);
      setSubmittingPrediction(true);
      try {
        const prediction = await postPrediction(id, {
          innings: activeInningsNumber,
          over: predictionOver - 1,
          bucket,
        });
        setMyPrediction(`Over ${prediction.over + 1}: ${prediction.bucket}`);
        setPredictionMessage('Prediction saved! 10 pts exact, 3 pts adjacent.');
      } catch (err) {
        setPredictionError(describeError(err));
      } finally {
        setSubmittingPrediction(false);
      }
    },
    [user, navigate, id, activeInningsNumber, predictionOver, bucket],
  );

  const submitQuestion = useCallback(
    async (text: string) => {
      setAskError(null);
      setAnswer(null);
      setAsking(true);
      try {
        const result = await askMatch(id, text);
        setAnswer(result.answer);
      } catch (err) {
        setAskError(describeError(err));
      } finally {
        setAsking(false);
      }
    },
    [id],
  );

  const simulate = useCallback(async () => {
    setSimulateError(null);
    try {
      await simulateBall(id);
    } catch (err) {
      setSimulateError(describeError(err));
    }
  }, [id]);

  const handleStartMatch = useCallback(async () => {
    setSimulateError(null);
    try {
      const started = await startMatch(id);
      setLiveMatchOverride(started);
      void matchQuery.refetch();
    } catch (err) {
      setSimulateError(describeError(err));
    }
  }, [id, matchQuery]);

  const openStatisticsTab = useCallback(() => setActiveTab('statistics'), []);
  const openScorecardTab = useCallback(() => setActiveTab('scorecard'), []);
  const handleSimulate = useCallback(() => {
    void simulate();
  }, [simulate]);
  const handleClosePlayerModal = useCallback(() => setSelectedPlayer(null), []);
  const handleSubmitQuestion = useCallback(
    (q: string) => {
      void submitQuestion(q);
    },
    [submitQuestion],
  );
  const heroMatch = useMemo(
    () => (match.currentInnings === activeInningsNumber ? match : { ...match, currentInnings: activeInningsNumber }),
    [match, activeInningsNumber],
  );
  const teamsLabel = useMemo(() => heroMatch.teams.join(' vs '), [heroMatch.teams]);
  const teamAName = livePlay.displayedWinProbability?.teamA.name ?? heroMatch.teams[0] ?? 'Team A';
  const teamBName = livePlay.displayedWinProbability?.teamB.name ?? heroMatch.teams[1] ?? 'Team B';
  const teamAProb = livePlay.displayedWinProbability?.teamA.probability ?? 50;
  const teamBProb = livePlay.displayedWinProbability?.teamB.probability ?? 50;
  const battingTeamIsA =
    currentInnings?.battingTeam && heroMatch.shortNames?.[0]
      ? currentInnings.battingTeam.toUpperCase() === heroMatch.shortNames[0].toUpperCase()
      : activeInningsNumber === 1;
  const battingTeamName = battingTeamIsA ? teamAName : teamBName;
  const bowlingTeamName = battingTeamIsA ? teamBName : teamAName;
  const battingTeamShort = battingTeamIsA
    ? (heroMatch.shortNames?.[0] ?? currentInnings?.battingTeam ?? teamAName.slice(0, 3).toUpperCase())
    : (heroMatch.shortNames?.[1] ?? currentInnings?.battingTeam ?? teamBName.slice(0, 3).toUpperCase());
  const firstInningsData = match.innings.find((i) => i.innings === 1);
  const firstInningsSummary =
    activeInningsNumber === 2 && firstInningsData
      ? `${firstInningsData.battingTeam} ${firstInningsData.runs}/${firstInningsData.wickets} (${Math.floor(firstInningsData.legalBalls / 6)}.${firstInningsData.legalBalls % 6})`
      : null;
  const stableBatters = analytics?.players.batters ?? EMPTY_BATTERS;
  const stableBowlers = analytics?.players.bowlers ?? EMPTY_BOWLERS;
  const selectedBatter = useMemo(
    () => stableBatters.find((b) => b.name === selectedPlayer),
    [stableBatters, selectedPlayer],
  );
  const selectedBowler = useMemo(
    () => stableBowlers.find((w) => w.name === selectedPlayer),
    [stableBowlers, selectedPlayer],
  );

  return (
    <div className="space-y-5">
      {/* Offline / Reconnecting Banner */}
      {(status === 'reconnecting' || status === 'offline') && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-[12px] border border-amber-300 bg-amber-50 px-4 py-2.5 text-[13px] font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
        >
          {status === 'offline'
            ? 'You appear to be offline. Scores will resync automatically once reconnected.'
            : 'Reconnecting to live stream… Missed deliveries will replay in order.'}
        </div>
      )}

      {/* Dark Match Hero */}
      <HeroMatchCard
        seriesName={`${heroMatch.title} · ${heroMatch.format}`}
        teamsLabel={teamsLabel}
        isLive={isLiveNow}
        lifecycleLabel={
          lifecycleState === 'INNINGS_BREAK'
            ? 'INNINGS BREAK'
            : lifecycleState === 'FINISHED'
              ? 'COMPLETED'
              : lifecycleState === 'UPCOMING'
                ? 'UPCOMING'
                : undefined
        }
        freeHit={Boolean(match.freeHit)}
        battingTeamName={battingTeamName}
        battingTeamShort={battingTeamShort}
        bowlingTeamName={bowlingTeamName}
        currentInningsNumber={activeInningsNumber}
        firstInningsSummary={firstInningsSummary}
        runs={runs}
        wickets={wickets}
        overs={overs}
        runRate={runRate}
        requiredRunRate={requiredRunRate}
        target={isChasing ? match.target : null}
        ballsRemaining={ballsRemaining}
        teamAName={teamAName}
        teamBName={teamBName}
        teamAProb={teamAProb}
        teamBProb={teamBProb}
        lastBall={latestBall}
        isAdmin={user?.role === 'admin' && isLiveNow}
        onSimulate={handleSimulate}
        simulateError={simulateError}
      />

      {/* Lifecycle Banner: Upcoming / Innings Break / Finished Result */}
      <MatchLifecycleBanner
        match={match}
        isAdmin={user?.role === 'admin'}
        onStartMatch={() => void handleStartMatch()}
        onOpenScorecard={openScorecardTab}
      />

      {/* Sticky Match Navigation */}
      <MatchNavBar activeTab={activeTab} onChange={setActiveTab} />

      {/* Main Content (70% Left) + Sticky Right Sidebar (30% Desktop) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-10">
        <div
          id={`match-tabpanel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`match-tab-${activeTab}`}
          className="min-w-0 space-y-5 lg:col-span-7"
        >
          {activeTab === 'live' && (
            <>
              {/* Live Overview Card: Current Over + Key Rates + Target/Need */}
              <section aria-label="Live over summary" className="kb-card space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-[20px] font-bold text-ink dark:text-white">
                    {isFinished ? 'Final Over Summary' : 'Live Match'}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-medium text-muted">
                      {isFinished
                        ? match.result ?? 'Match completed'
                        : lifecycleState === 'INNINGS_BREAK'
                          ? 'Innings Break'
                          : lifecycleState === 'UPCOMING'
                            ? 'Waiting to start'
                            : livePlay.statusText}
                    </span>
                    {wicketAlerts.supported && (
                      <button
                        type="button"
                        onClick={() => void wicketAlerts.toggleAlerts()}
                        aria-pressed={wicketAlerts.enabled}
                        aria-label={wicketAlerts.enabled ? 'Disable wicket alerts' : 'Enable wicket alerts'}
                        title={
                          wicketAlerts.permission === 'denied'
                            ? 'Notifications blocked in browser settings'
                            : wicketAlerts.enabled
                              ? 'Wicket alerts on'
                              : 'Enable wicket alerts'
                        }
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[12px] font-semibold transition ${
                          wicketAlerts.enabled
                            ? 'border-brand/40 bg-brand/10 text-brand'
                            : 'border-slate-200 bg-slate-50 text-muted hover:text-ink dark:border-slate-700 dark:bg-slate-800 dark:hover:text-white'
                        }`}
                      >
                        {wicketAlerts.enabled ? (
                          <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span className="hidden sm:inline">
                          {wicketAlerts.enabled ? 'Alerts On' : 'Wicket Alerts'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                <CurrentOverStrip
                  balls={overCommittedBalls}
                  currentInnings={activeInningsNumber}
                  currentOverIndex={overIndexForStrip}
                  newestOverSeq={livePlay.newestOverSeq}
                />

                {isLiveNow && (
                  <LiveBallBanner
                    phase={livePlay.phase}
                    statusText={livePlay.statusText}
                    activeBall={livePlay.activeBall}
                    resultLabel={livePlay.resultLabel}
                    milestoneBanner={livePlay.milestoneBanner}
                    fallbackBowler={currentBowler}
                    fallbackBatter={currentBatsman}
                  />
                )}

                <dl className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-[13px] dark:border-slate-800 sm:grid-cols-6">
                  <div>
                    <dt className="text-muted">Current RR</dt>
                    <dd className="mt-0.5 text-[16px] font-bold tabular-nums text-ink dark:text-white">
                      {runRate.toFixed(2)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Required RR</dt>
                    <dd className="mt-0.5 text-[16px] font-bold tabular-nums text-ink dark:text-white">
                      {requiredRunRate !== null ? requiredRunRate.toFixed(2) : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Projected</dt>
                    <dd className="mt-0.5 text-[16px] font-bold tabular-nums text-ink dark:text-white">
                      {legalBallsCount > 0 ? Math.round((runs / legalBallsCount) * match.maxOvers * 6) : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Target</dt>
                    <dd className="mt-0.5 text-[16px] font-bold tabular-nums text-ink dark:text-white">
                      {isChasing && match.target !== null ? match.target : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Need Runs</dt>
                    <dd className="mt-0.5 text-[16px] font-bold tabular-nums text-ink dark:text-white">
                      {runsNeeded !== null ? runsNeeded : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted">Balls Left</dt>
                    <dd className="mt-0.5 text-[16px] font-bold tabular-nums text-ink dark:text-white">
                      {ballsRemaining}
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Current Batters, Bowler, Partnership & Last Wicket */}
              <CreaseStrip
                strikerName={currentBatsman}
                nonStrikerName={match.nonStriker ?? null}
                bowlerName={currentBowler}
                batters={stableBatters}
                bowlers={stableBowlers}
                partnership={analytics?.partnership ?? null}
                onSelectPlayer={setSelectedPlayer}
                dismissedBatter={livePlay.dismissedBatter}
                incomingBatter={livePlay.incomingBatter}
                committedBalls={livePlay.playerStatsBalls}
                currentInnings={activeInningsNumber}
              />

              {/* Commentary Timeline */}
              <CommentaryFeed
                balls={livePlay.commentaryBalls}
                highlightedSeq={livePlay.highlightedCommentarySeq}
                target={isChasing ? match.target : null}
                maxOvers={match.maxOvers}
                currentInnings={activeInningsNumber}
              />
            </>
          )}

          {activeTab === 'scorecard' && (
            <PlayerScorecard
              inningsList={match.innings}
              teams={heroMatch.teams}
              balls={committedBalls}
              currentInnings={activeInningsNumber}
              currentBatsman={currentBatsman}
              target={isChasing ? match.target : null}
              onSelectPlayer={setSelectedPlayer}
            />
          )}

          {activeTab === 'commentary' && (
            <>
              <CommentaryFeed
                balls={livePlay.commentaryBalls}
                highlightedSeq={livePlay.highlightedCommentarySeq}
                target={isChasing ? match.target : null}
                maxOvers={match.maxOvers}
                currentInnings={activeInningsNumber}
              />
              <OversBreakdown balls={overCommittedBalls} currentInnings={activeInningsNumber} />
            </>
          )}

          {activeTab === 'statistics' && (
            <div className="space-y-5">
              <Suspense fallback={<TabFallback label="statistics" />}>
                <LazyGraphsTab analytics={analytics} target={isChasing ? match.target : null} />
              </Suspense>
              <AskAiPanel
                question={question}
                onQuestionChange={setQuestion}
                onSubmitQuestion={handleSubmitQuestion}
                asking={asking}
                answer={answer}
                error={askError}
              />
              <TimelineInsightsCard events={timeline} />
              <Suspense fallback={<TabFallback label="highlights" />}>
                <LazyHighlightsTab summaries={summaries} balls={committedBalls} />
              </Suspense>
            </div>
          )}

          {activeTab === 'predictions' && (
            <div className="space-y-5">
              <section className="kb-card">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[20px] font-bold text-ink dark:text-white">
                    Predict the Next Over
                  </h2>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-[13px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    10 pts exact · 3 pts adjacent
                  </span>
                </div>

                <form onSubmit={(e) => void submitPrediction(e)} className="space-y-4">
                  <div className="flex flex-wrap items-center gap-4 text-[14px]">
                    <label className="flex items-center gap-2 text-muted">
                      Innings
                      <input
                        type="number"
                        min={1}
                        value={activeInningsNumber}
                        readOnly
                        className="w-16 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1.5 font-semibold text-ink dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </label>
                    <label className="flex items-center gap-2 text-muted">
                      Over
                      <input
                        type="number"
                        min={Math.min(match.maxOvers, nextPredictableOver)}
                        max={match.maxOvers}
                        disabled={predictionsClosedForInnings}
                        value={predictionOver}
                        onChange={(e) => {
                          const minOv = Math.min(match.maxOvers, nextPredictableOver);
                          const parsed = Number(e.target.value);
                          if (!Number.isFinite(parsed)) {
                            setPredictionOver(minOv);
                            return;
                          }
                          setPredictionOver(Math.min(match.maxOvers, Math.max(minOv, parsed)));
                        }}
                        className="w-16 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-ink disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                    </label>
                    {predictionsClosedForInnings && (
                      <span className="text-[13px] font-medium text-amber-700 dark:text-amber-400">
                        {lifecycleState === 'FINISHED'
                          ? 'Match completed — predictions closed.'
                          : lifecycleState === 'INNINGS_BREAK'
                            ? 'Innings break — predictions reopen for 2nd innings.'
                            : `Final over in progress — predictions reopen next innings.`}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    {BUCKETS.map((option) => (
                      <button
                        type="button"
                        key={option}
                        onClick={() => setBucket(option)}
                        className={`rounded-xl border px-4 py-2.5 text-[14px] font-semibold transition-colors ${
                          bucket === option
                            ? 'border-ink bg-ink text-white dark:border-brand dark:bg-brand'
                            : 'border-slate-200 bg-slate-50 text-ink hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {option} runs
                      </button>
                    ))}
                  </div>

                  <button
                    type="submit"
                    disabled={submittingPrediction || (Boolean(user) && predictionsClosedForInnings)}
                    className="rounded-xl bg-brand px-5 py-2.5 text-[14px] font-bold text-white hover:opacity-90 disabled:opacity-60"
                  >
                    {user
                      ? submittingPrediction
                        ? 'Submitting...'
                        : 'Submit prediction'
                      : 'Log in to predict'}
                  </button>

                  {myPrediction && (
                    <motion.p
                      key={myPrediction}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.24, ease: 'easeOut' }}
                      className="text-[14px] font-semibold text-brand"
                    >
                      Your prediction: {myPrediction}
                    </motion.p>
                  )}
                  {predictionMessage && (
                    <p className="text-[14px] text-emerald-700 dark:text-emerald-400">
                      {predictionMessage}
                    </p>
                  )}
                  {predictionError && (
                    <p className="text-[14px] text-red-600 dark:text-red-400">{predictionError}</p>
                  )}
                </form>
              </section>

              <section className="kb-card">
                <h2 className="mb-4 text-[20px] font-bold text-ink dark:text-white">
                  Leaderboard
                </h2>
                {leaderboard.length === 0 ? (
                  <p className="py-8 text-center text-[15px] text-muted">
                    No scored predictions yet.
                  </p>
                ) : (
                  <ol className="divide-y divide-slate-100 dark:divide-slate-800">
                    {leaderboard.map((entry, index) => (
                      <li
                        key={entry.userId}
                        className="flex items-center justify-between py-3 text-[15px]"
                      >
                        <span className="flex items-center gap-3">
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-[13px] font-bold text-ink dark:bg-slate-800 dark:text-white">
                            {index + 1}
                          </span>
                          <span className="font-semibold text-ink dark:text-white">
                            {entry.username}
                          </span>
                        </span>
                        <span className="font-bold tabular-nums text-brand">
                          {entry.score} pts
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>
          )}

          {activeTab === 'chat' && (
            <section className="kb-card">
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                <h2 className="text-[20px] font-bold text-ink dark:text-white">Fan Chat</h2>
                <span className="text-[13px] text-muted">Max 5 messages / 10s</span>
              </div>

              <div aria-live="polite" className="kb-scroll mb-4 max-h-96 space-y-2.5 overflow-y-auto pr-1">
                {chat.length === 0 ? (
                  <p className="py-10 text-center text-[15px] text-muted">
                    No messages yet. Start the conversation!
                  </p>
                ) : (
                  chat.map((message) => (
                    <div
                      key={message.id}
                      className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/50"
                    >
                      <div className="flex items-center justify-between gap-2 text-[13px]">
                        <span className="font-bold text-ink dark:text-white">
                          {message.userName}
                        </span>
                        <span className="text-muted">{formatClock(message.createdAt)}</span>
                      </div>
                      <p className="mt-1 break-words text-[15px] text-slate-700 dark:text-slate-200">
                        {message.text}
                      </p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={(e) => void submitChat(e)} className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  maxLength={500}
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder={user ? 'Share your thoughts on the match...' : 'Log in to join fan chat'}
                  className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white px-3.5 text-[15px] text-ink outline-none focus:border-brand dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={sendingChat}
                  className="min-h-[44px] rounded-xl bg-brand px-5 text-[14px] font-bold text-white hover:opacity-90 disabled:opacity-60"
                >
                  {sendingChat ? 'Sending...' : 'Send'}
                </button>
              </form>
              {chatError && (
                <p className="mt-2 text-[13px] font-medium text-red-600 dark:text-red-400">
                  {chatError}
                </p>
              )}
            </section>
          )}

          {activeTab === 'info' && (
            <MatchInfoPanel
              match={heroMatch}
              batters={stableBatters}
              bowlers={stableBowlers}
              onSelectPlayer={setSelectedPlayer}
            />
          )}
        </div>

        {/* 30% Sticky Right Sidebar (stacks below on tablet & mobile) */}
        <div className="min-w-0 lg:col-span-3">
          <RightSidebar
            currentMatchId={id}
            winProbability={livePlay.displayedWinProbability}
            analytics={analytics}
            leaderboard={leaderboard}
            balls={committedBalls}
            onOpenStatistics={openStatisticsTab}
            onSelectPlayer={setSelectedPlayer}
          />
        </div>
      </div>

      <PlayerAnalyticsModal
        playerName={selectedPlayer}
        batter={selectedBatter}
        bowler={selectedBowler}
        onClose={handleClosePlayerModal}
      />
    </div>
  );
}
