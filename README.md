# Krikbuzz Live

A real-time cricket match centre and broadcast analytics platform: live ball-by-ball scoring, cinematic TV-paced delivery playback, grounded AI commentary and Q&A, over predictions with a live leaderboard, moderated fan chat, and modular real-time analytics engines.

The always-live demo match (`demo`) generates one delivery every 3 seconds forever, so you can run the whole stack locally with no external cricket data feed.

## Architecture Diagram

```mermaid
flowchart LR
  subgraph Client["Web Client (React 19 + Vite + Tailwind + Framer Motion)"]
    UI["Pages: Home / Match / Login / Signup / Dev"]
    PLAY["MatchPlaybackEngine\n(FIFO Playback Queue)"]
    COMM["CommentaryEngine\n(176 Preloaded Templates)"]
    SIO["socket.io-client (useMatchSocket)"]
    UI --> PLAY
    UI --> COMM
    SIO --> PLAY
  end

  subgraph Server["Node.js + Express + TypeScript (port 4000)"]
    API["REST API\n/auth /matches /predictions /chat /ask /analytics"]
    HUB["BallHub\nraw /ws + Socket.IO /socket.io"]
    SIM["Ball Simulator\n1 ball / 3s (demo)"]
    ENG["Analytics Engines\nMomentum / Pressure / Prediction / Timeline / Summary"]
    AI["AI Layer\nGroq + Strict Number Grounding + Local Moderation"]
    API --> ENG
    API --> AI
    SIM --> DB
    SIM --> HUB
    SIM -.async.-> ENG
  end

  DB[(MongoDB\nusers, matches, balls,\npredictions, chatmessages)]
  GROQ[(Groq API\nOptional LLM)]

  Client -->|HTTP + Bearer JWT| API
  SIO <-->|Socket.IO| HUB
  SIO -.REST replay: balls?since=.-> API
  API --> DB
  HUB -->|replay: seq > since| DB
  AI -.optional.-> GROQ
```

## Tech Stack

| Layer | Choice |
| --- | --- |
| Web client | React 19 + TypeScript + Vite + Tailwind CSS + Framer Motion + React Router + TanStack Query |
| Realtime client | `socket.io-client` (with REST catch-up & deduplication) |
| API server | Node.js + Express + TypeScript + `express-validator` + `express-rate-limit` + `helmet` |
| Realtime hub | Raw WebSocket (`/ws`) and Socket.IO (`/socket.io`) on one HTTP server |
| Database | MongoDB + Mongoose (Atlas or local) |
| Auth | bcrypt password hashing + JWT Bearer tokens + server-enforced `fan` / `admin` roles |
| AI / LLM | Groq (`llama-3.1-8b-instant`, optional) — deterministic grounded engines run without a key |
| Tests | Vitest + Supertest + `ws` + `socket.io-client` |

## Features

- **Live scoreboard & broadcast stage** — monotonic per-match `seq`; legal-ball overs, runs, wickets, CRR, RRR, target progress, animated `LivePlayStage`, and smooth number interpolation.
- **Gap-free reconnect & replay** — both `/ws` and `/socket.io` accept `since=<seq>`, return missed balls strictly ascending, buffer live deliveries during replay, and flush with zero duplicates.
- **Always-live looping `demo` match** — `demo` completes its 2 innings, briefly displays the result, and automatically restarts with monotonic `seq` (using `loopStartSeq`, never deleting historical balls). All other matches stop cleanly at `FINISHED`.
- **Optional Redis pub/sub horizontal scaling (G1)** — set `REDIS_URL` to fan out balls across multiple Node.js instances via `ioredis` pub/sub (`krikbuzz:balls` channel), with graceful fallback to in-memory fan-out when unset.
- **Bonus PWA, Wicket Alerts & Voice Ask Match** — installable `manifest.json` + offline scorecard caching `sw.js`, opt-in browser Push Notifications for live wickets (hydration-safe, no spam on reload), and Web Speech API microphone input in `AskAiPanel` with unsupported-browser fallback.
- **Match Playback Queue** — frontend-only `MatchPlaybackEngine` paces Socket.IO deliveries into a smooth TV broadcast sequence (prepare → travel → impact → result → replay → score → over → player stats → win probability → commentary → audience pause → over break) without slowing down the backend.
- **Predictions & leaderboard** — predict upcoming over runs buckets (`0-5`, `6-10`, `11+`), locked when the over starts, one prediction per user per over, 10 points exact / 3 points adjacent, live leaderboard updates.
- **Fan chat with security & moderation** — realtime chat per match, server-side sliding-window limiter (**5 messages / 10 seconds per user per match**, HTTP 429 with `Retry-After`), and AI + local abuse moderation rejecting abusive messages with **HTTP 422**.
- **Grounded AI commentary & Ask the Match** — 176 preloaded commentary templates + optional Groq enrichment; `POST /api/matches/:id/ask` answers exclusively from stored match facts and refuses unsupported questions with `"I don't have enough match data."`.
- **Premium analytics engines** — `MomentumEngine`, `PressureEngine`, `PredictionEngine` (Win % summing to 100%, Confidence, Stability), `AnalyticsEngine` (10 KPIs, Partnership, Worm Graph with replay scrubber, Player ratings), `TimelineService`, `SummaryService`, and `/dev/architecture` telemetry dashboard.
- **Accessibility & UX** — responsive desktop/tablet/mobile layouts, dark/light theme toggle, keyboard navigation (`Escape` closes modals), focus-visible outlines, skip link, ARIA tab/tabpanel wiring, `aria-live` score/commentary/chat regions, and lazy-loaded heavy panels.

## Setup Instructions

Requires Node.js 20+ and MongoDB (local or Atlas).

```bash
# 1. Install dependencies
cd server && npm install
cd ../client && npm install

# 2. Configure environment
cp server/.env.example server/.env
cp client/.env.example client/.env

# 3. Seed database (explicit, non-destructive — inserts only into empty collections)
cd server && npm run seed

# 4. Start API + simulator (port 4000)
cd server && npm run dev

# 5. In another terminal, start web client (port 5173)
cd client && npm run dev
```

Open http://localhost:5173. Vite proxies `/api`, `/ws`, and `/socket.io` to `http://localhost:4000`.

Default seeded admin account: `admin@krikbuzz.test` / `Admin@12345` (override via `ADMIN_EMAIL` / `ADMIN_PASSWORD`).

> **Windows + MongoDB Atlas note:** `server/src/database/connection.ts` automatically falls back to `8.8.8.8` / `1.1.1.1` for `mongodb+srv://` lookups if Node only detects loopback DNS (`127.0.0.1`), preventing `querySrv ECONNREFUSED`.

## API Documentation

All endpoints are prefixed with `/api`. Errors return `{ "error": "..." }` (`details` included for validation failures). Authenticated routes expect `Authorization: Bearer <token>`.

| Method | Path | Auth | Response |
| --- | --- | --- | --- |
| `GET` | `/api/health` | — | `{ "status": "ok" }` |
| `POST` | `/api/auth/signup` | — | `{ "token", "user" }` from `{ email, password, name }` |
| `POST` | `/api/auth/login` | — | `{ "token", "user" }` from `{ email, password }` |
| `GET` | `/api/matches` | — | `{ "matches": [...] }` |
| `GET` | `/api/matches/:id` | — | Match document in client shape |
| `GET` | `/api/matches/:id/balls?since=<seq>` | — | `{ "balls": [...] }` with `seq > since`, ascending (negative `since` clamped to `0`) |
| `POST` | `/api/matches/:id/predictions` | fan/admin | Created prediction from `{ innings, over, bucket }` |
| `GET` | `/api/matches/:id/leaderboard` | — | `{ "leaderboard": [{ userId, username, score, predictions }] }` |
| `GET` | `/api/matches/:id/chat` | — | `{ "messages": [...] }` (newest first, up to 50) |
| `POST` | `/api/matches/:id/chat` | fan/admin | Created message from `{ text }`; `429` on rate limit, `422` on abuse |
| `POST` | `/api/matches/:id/ask` | — | `{ "answer": "..." }` from `{ question }` |
| `GET` | `/api/matches/:id/win-probability` | — | `{ "teamA", "teamB", "confidence", "reason", "confidenceScore", "stability", "stabilityScore", ... }` |
| `GET` | `/api/matches/:id/analytics` | — | Full `MatchAnalyticsSnapshot` (KPIs, partnership, momentum, pressure, worm, players) |
| `GET` | `/api/matches/:id/timeline` | — | `{ "events": [...] }` key moments & AI insights |
| `GET` | `/api/matches/:id/summary` | — | `{ "summaries": [...] }` post-innings summary with 3 highlights |
| `GET` | `/api/dev/architecture` | — | Read-only live telemetry snapshot |
| `POST` | `/api/matches/:id/simulate` | **admin** | `{ "ball" }` — manually generate one delivery |

### How Socket.IO & Raw WebSocket Work

- **Raw WebSocket:** `ws://<host>/ws?matchId=<id>&since=<seq>` — contract endpoint emitting JSON frames containing `"type": "ball"` and monotonically increasing integer `seq`.
- **Socket.IO:** `/socket.io?matchId=<id>&since=<seq>` — joins room `match:<matchId>` and emits `ball`, `commentary`, `winProbability`, `analytics`, `timeline`, `summary`, `chat`, `prediction`, and `leaderboard`. Clients can emit `sync` with `{ matchId, since }`.

### How Replay Works (Zero Gaps, Zero Duplicates)

1. Client disconnects at e.g. `seq = 250` and reconnects passing `since=250` (via query string or `sync` event).
2. `BallHub` sets `state.replaying = true` and fetches `getBallsSince(matchId, 250)` (`{ seq: { $gt: 250 } }` sorted ascending using the unique `{ matchId, seq }` index).
3. Any live deliveries arriving during the async DB query are appended to `state.buffered` instead of sent immediately.
4. Missed balls pass through `deliver()`, which drops any `seq <= state.lastSentSeq` and updates `state.lastSentSeq`.
5. Once replay completes (and only if the client is still connected and not superseded by a newer `sync`), `state.buffered` is sorted ascending and flushed through the same `deliver()` gate before switching back to live delivery.
6. `BallHub` increments a per-client `syncVersion` so overlapping `sync` calls never race.

### How AI Avoids Hallucination

- **Deterministic math & facts first:** All scorecards, Ask the Match statistics, win probabilities, momentum scores, pressure scores, and fallback commentary are computed strictly from persisted `balls`.
- **Strict number-grounding validator:** Before returning any Groq response for commentary, Ask the Match, Win Predictor insights, Timeline insights, or Match Summaries, every numeric token (`\d+(?:\.\d+)?`) in the LLM output is checked against the serialized JSON facts. Any invented number causes immediate rejection and deterministic fallback (or `"I don't have enough match data."`).
- **Non-blocking timeouts:** Every Groq call uses `AbortController` timeouts (1.2–2.0s) and runs asynchronously after ball broadcast.

## Folder Structure

```text
.
├── requirements.txt                # Official problem statement & contract
├── ARCHITECTURE.md                 # System design, data flow & scaling analysis
├── client/src/
│   ├── engine/                     # MatchPlaybackEngine, MatchPacingEngine, CommentaryEngine
│   ├── hooks/                      # useMatchSocket, useLivePlay
│   ├── contexts/                   # AuthProvider, ThemeProvider, HeaderProvider
│   ├── components/
│   │   ├── live/                   # LivePlayStage, AnimatedNumber
│   │   └── match/                  # HeroMatchCard, CreaseStrip, CurrentOverStrip,
│   │                               # CommentaryFeed, SidebarAnalytics, MatchBottomTabs,
│   │                               # PlayerScorecard, AskAiPanel
│   ├── pages/                      # HomePage, MatchPage, LoginPage, SignupPage, DevArchitecturePage
│   └── services/api.ts             # Axios REST client
└── server/src/
    ├── ai/                         # groqClient, commentaryService, askEngine, moderationService
    ├── config/env.ts               # Environment parsing
    ├── controllers/                # HTTP handlers
    ├── database/                   # MongoDB connection (with SRV DNS fallback), demo seed
    ├── jobs/simulatorJob.ts        # 3-second demo ball loop
    ├── middleware/                 # JWT auth, roles, ChatRateLimiter, errorHandler
    ├── models/                     # User, Match, Ball, Prediction, ChatMessage
    ├── repositories/               # Mongoose queries & mappers
    ├── routes/                     # Express routers
    ├── services/                   # auth, prediction, chat, winProbability, momentum,
    │                               # pressure, analytics, timeline, summary, orchestrator
    ├── simulator/                  # ballGenerator, serialized simulator
    └── socket/                     # BallHub (raw /ws + Socket.IO), telemetry
```

## Environment Variables

| Variable | Where | Default | Purpose |
| --- | --- | --- | --- |
| `PORT` | server | `4000` | HTTP / WebSocket server port |
| `MONGODB_URI` | server | `mongodb://localhost:27017/krikbuzz` | MongoDB connection string |
| `JWT_SECRET` | server | `dev-secret-change-me` | JWT signing secret (use a strong value in prod) |
| `JWT_EXPIRES_IN` | server | `7d` | JWT lifetime |
| `CLIENT_ORIGIN` | server | `http://localhost:5173` | Comma-separated CORS origins |
| `GROQ_API_KEY` | server | empty | Enables optional Groq LLM features |
| `GROQ_MODEL` | server | `llama-3.1-8b-instant` | Groq model identifier |
| `REDIS_URL` | server | empty | Enables `ioredis` pub/sub fan-out across multiple `BallHub` instances |
| `AUTO_SEED_DEMO` | server | `false` | When `true`, safely inserts missing `demo` match + admin account on startup |
| `ADMIN_EMAIL` | server | `admin@krikbuzz.test` | Seeded admin email |
| `ADMIN_PASSWORD` | server | `Admin@12345` | Seeded admin password |
| `VITE_API_URL` | client | `/api` | API base URL (normalized to end in `/api`) |
| `VITE_SOCKET_URL` | client | derived from `VITE_API_URL` | Optional Socket.IO origin override |
| `VITE_WS_URL` | client | `ws://localhost:4000/ws` | Raw WebSocket URL |

## Scaling Strategy (100,000+ Concurrent Fans)

1. **Multi-instance WebSocket fan-out:** Wire Redis pub/sub (`ioredis` / Socket.IO Redis adapter) so each ball is published once and fanned out across multiple API/hub nodes.
2. **Shared replay cache:** Cache the last ~200 balls per match in Redis streams/lists to absorb reconnect storms without hammering MongoDB.
3. **Single simulator leader:** Elect a single producer per match (Redis lease or dedicated worker) while preserving the unique `{ matchId, seq }` MongoDB index.
4. **Distributed rate limiting:** Move `ChatRateLimiter` and `authRateLimit` counters from in-memory Maps to Redis.
5. **LLM resilience:** Add per-match caching and circuit breakers around Groq calls to avoid bursts during wickets/boundaries.

## Completed Bonus & Scale Features

- `ioredis` pub/sub fan-out in `BallHub` when `REDIS_URL` is configured (with automatic in-memory fallback).
- Service Worker (`client/public/sw.js`) + `manifest.json` for installable PWA & offline scorecard caching.
- Opt-in browser Push Notifications for live wickets (`useWicketAlerts`).
- Voice input for "Ask the match" via Web Speech API (`AskAiPanel`).
- Repeatable 50-client WebSocket load test (`server/src/scripts/loadTestWs.ts`).

## Future Improvements

- Distributed Redis rate limiting for `ChatRateLimiter` and `authRateLimit`.
- Redis stream replay cache for recent balls to absorb reconnect storms.
- Automated Playwright end-to-end tests covering full live playback and reconnect flows.

## Verification & Load Testing

```bash
cd server && npm test && npm run lint && npm run build
cd ../client && npm test && npm run lint && npm run build

# 50-client concurrent WebSocket fan-out load test (requires server running on :4000)
cd server && npm run loadtest:ws
```
