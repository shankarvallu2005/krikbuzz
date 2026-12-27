import { api } from './api';

export interface CatalogTeam {
  shortName: string;
  name: string;
  isNational: boolean;
  countryCode: string;
  primaryColor: string;
  secondaryColor: string;
  stadium: string;
  captain: string;
  coach: string;
  iccRanking: { t20i: number; odi: number; test: number };
  winPct: number;
  form: Array<'W' | 'L' | 'N'>;
}

export interface CatalogPlayer {
  id: string;
  name: string;
  teamShort: string;
  teamName: string;
  role: 'Batter' | 'All-Rounder' | 'Wicketkeeper' | 'Bowler';
  battingStyle: string;
  bowlingStyle: string;
  age: number;
  jerseyNumber: number;
  iccRanking: number;
  careerRuns: number;
  strikeRate: number;
  average: number;
  highestScore: number;
  fifties: number;
  hundreds: number;
  wickets: number;
  economy: number;
  bestBowling: string;
  recentForm: number[];
}

export interface TournamentStanding {
  teamShort: string;
  teamName: string;
  played: number;
  won: number;
  lost: number;
  nr: number;
  points: number;
  nrr: string;
  form: Array<'W' | 'L' | 'N'>;
}

export interface CatalogTournament {
  id: string;
  name: string;
  shortName: string;
  season: string;
  status?: 'Live' | 'Upcoming' | 'Completed';
  format: string;
  category: string;
  teams: string[];
  groups?: Array<{ name: string; standings: TournamentStanding[] }>;
  standings: TournamentStanding[];
  playoffs?: Array<{ stage: string; teamA: string; teamB: string; status: string }>;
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
  striker?: string;
  nonStriker?: string;
  strikerRuns?: number;
  strikerBalls?: number;
  nonStrikerRuns?: number;
  nonStrikerBalls?: number;
  bowler?: string;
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
  projectedScore?: number;
  highestPartnership?: string;
  flowEvents?: string[];
  daySession?: string;
}

export interface CatalogMatchSummary {
  id: string;
  tournamentId: string;
  tournamentName: string;
  format: string;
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
  target?: number | null;
  winner: string | null;
  winnerShort: string | null;
  result: string | null;
  statusLine?: string;
  summary: string;
  playerOfTheMatch: { name: string; teamShort: string; stats: string } | null;
  winProbability?: { teamA: number; teamB: number; reason: string };
  liveDetail?: LiveMatchDetail;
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
  batting: Array<{
    name: string;
    status: string;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    strikeRate: number;
  }>;
  bowling: Array<{
    name: string;
    overs: string;
    maidens?: number;
    runs: number;
    wickets: number;
    economy: number;
    dots: number;
  }>;
  fallOfWickets: Array<{ wicket: number; score: string; batter: string; over: string }>;
  partnerships: Array<{ batters: string; runs: number; balls: number }>;
  manhattan: Array<{ over: number; runs: number; wickets: number }>;
}

export interface CatalogMatchDetail extends CatalogMatchSummary {
  innings: CatalogInnings[];
  commentary: Array<{ overLabel: string; event: string; text: string; score: string }>;
}

export interface CatalogNews {
  id: string;
  title: string;
  summary: string;
  category: string;
  tag: string;
  publishedAt: string;
  readTime: string;
}

export interface RankingsFormat {
  teams: Array<{ rank: number; shortName: string; name: string; rating: number; winPct: number }>;
  batters: Array<{ rank: number; id: string; name: string; teamShort: string; teamName: string; rating: number; careerRuns: number }>;
  bowlers: Array<{ rank: number; id: string; name: string; teamShort: string; teamName: string; rating: number; wickets: number }>;
}

export async function getCatalogOverview() {
  const { data } = await api.get<{
    counts: Record<string, number>;
    trendingSeries: CatalogTournament[];
    rankings: RankingsFormat;
    featuredPlayers: CatalogPlayer[];
    news: CatalogNews[];
  }>('/catalog/overview');
  return data;
}

export async function getCatalogMatches(params?: { status?: string; tournament?: string; q?: string; limit?: number }) {
  const { data } = await api.get<{ total: number; matches: CatalogMatchSummary[] }>('/matches/catalog', { params });
  return data;
}

export async function getCatalogMatchDetail(id: string) {
  const { data } = await api.get<CatalogMatchDetail>(`/matches/catalog/${id}`);
  return data;
}

export async function getTeams() {
  const { data } = await api.get<{ teams: CatalogTeam[] }>('/teams');
  return data.teams;
}

export async function getTeamProfile(shortName: string) {
  const { data } = await api.get<{ team: CatalogTeam; squad: CatalogPlayer[]; recentMatches: CatalogMatchSummary[] }>(`/teams/${shortName}`);
  return data;
}

export async function getPlayers(params?: { team?: string; role?: string; q?: string }) {
  const { data } = await api.get<{ total: number; players: CatalogPlayer[] }>('/players', { params });
  return data;
}

export async function getPlayerProfile(id: string) {
  const { data } = await api.get<{ player: CatalogPlayer; team: CatalogTeam | null }>(`/players/${id}`);
  return data;
}

export async function getTournaments() {
  const { data } = await api.get<{ tournaments: CatalogTournament[] }>('/tournaments');
  return data.tournaments;
}

export async function getTournamentDetail(id: string) {
  const { data } = await api.get<{ tournament: CatalogTournament; matches: CatalogMatchSummary[] }>(`/tournaments/${id}`);
  return data;
}

export async function getRankings() {
  const { data } = await api.get<{ t20i: RankingsFormat; odi: RankingsFormat; test: RankingsFormat }>('/rankings');
  return data;
}

export async function getNews() {
  const { data } = await api.get<{ articles: CatalogNews[] }>('/news');
  return data.articles;
}
