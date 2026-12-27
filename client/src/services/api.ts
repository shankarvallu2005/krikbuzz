import axios from 'axios';
import { TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../constants';
import type {
  AuthResponse,
  Ball,
  ChatMessage,
  DevArchitectureSnapshot,
  InningsSummary,
  LeaderboardEntry,
  Match,
  MatchAnalyticsSnapshot,
  MatchHistoryResponse,
  Prediction,
  RunBucket,
  TimelineEvent,
  User,
  WinProbability,
} from '../types';

function resolveApiBaseUrl(raw?: string): string {
  const trimmed = raw?.trim().replace(/\/+$/, '');
  if (!trimmed) return '/api';
  return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
}

const baseURL = resolveApiBaseUrl(import.meta.env.VITE_API_URL);

export const api = axios.create({ baseURL, timeout: 10_000 });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export async function getHealth(): Promise<{ status: string }> {
  const { data } = await api.get<{ status: string }>('/health');
  return data;
}

export async function signup(input: {
  email: string;
  password: string;
  name: string;
}): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/auth/signup', input);
  return data;
}

export async function login(input: { email: string; password: string }): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/auth/login', input);
  return data;
}

export async function getMatches(): Promise<Match[]> {
  const { data } = await api.get<Match[] | { matches: Match[] }>('/matches');
  return Array.isArray(data) ? data : data.matches;
}

export async function getMatch(matchId: string): Promise<Match> {
  const { data } = await api.get<Match>(`/matches/${matchId}`);
  return data;
}

export async function getBallsSince(matchId: string, since = 0): Promise<Ball[]> {
  const { data } = await api.get<{ balls: Ball[] }>(`/matches/${matchId}/balls`, {
    params: { since },
  });
  return data.balls;
}

export async function postPrediction(
  matchId: string,
  input: { innings: number; over: number; bucket: RunBucket },
): Promise<Prediction> {
  const { data } = await api.post<Prediction>(`/matches/${matchId}/predictions`, input);
  return data;
}

export async function getLeaderboard(matchId: string): Promise<LeaderboardEntry[]> {
  const { data } = await api.get<{ leaderboard: LeaderboardEntry[] }>(
    `/matches/${matchId}/leaderboard`,
  );
  return data.leaderboard;
}

export async function postChat(matchId: string, text: string): Promise<ChatMessage> {
  const { data } = await api.post<ChatMessage>(`/matches/${matchId}/chat`, { text });
  return data;
}

export async function getChat(matchId: string): Promise<ChatMessage[]> {
  const { data } = await api.get<{ messages: ChatMessage[] }>(`/matches/${matchId}/chat`);
  return data.messages;
}

export async function askMatch(matchId: string, question: string): Promise<{ answer: string }> {
  const { data } = await api.post<{ answer: string }>(`/matches/${matchId}/ask`, { question });
  return data;
}

export async function simulateBall(matchId: string): Promise<void> {
  await api.post(`/matches/${matchId}/simulate`);
}

export async function startMatch(matchId: string): Promise<Match> {
  const { data } = await api.post<{ match: Match }>(`/matches/${matchId}/start`);
  return data.match;
}

export async function getMatchHistory(matchId: string): Promise<MatchHistoryResponse> {
  const { data } = await api.get<MatchHistoryResponse>(`/matches/${matchId}/history`);
  return data;
}

export async function getWinProbability(matchId: string): Promise<WinProbability> {
  const { data } = await api.get<WinProbability>(`/matches/${matchId}/win-probability`);
  return data;
}

export async function getMatchAnalytics(matchId: string): Promise<MatchAnalyticsSnapshot> {
  const { data } = await api.get<MatchAnalyticsSnapshot>(`/matches/${matchId}/analytics`);
  return data;
}

export async function getMatchTimeline(matchId: string): Promise<TimelineEvent[]> {
  const { data } = await api.get<{ events: TimelineEvent[] }>(`/matches/${matchId}/timeline`);
  return data.events;
}

export async function getMatchSummaries(matchId: string): Promise<InningsSummary[]> {
  const { data } = await api.get<{ summaries: InningsSummary[] }>(`/matches/${matchId}/summary`);
  return data.summaries;
}

export async function getDevArchitecture(matchId = 'demo'): Promise<DevArchitectureSnapshot> {
  const { data } = await api.get<DevArchitectureSnapshot>('/dev/architecture', {
    params: { matchId },
  });
  return data;
}

export function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}
