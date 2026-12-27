# Architecture

## Architecture Diagram

```mermaid
flowchart LR
  subgraph Client["Web client (React + Vite, mobile-first)"]
    UI["Pages: Home / Match / Login / Signup"]
    Q["TanStack Query (REST state)"]
    SIO["socket.io-client (useMatchSocket)"]
    UI --> Q --> API
    UI --> SIO
  end

  subgraph Server["Node.js / Express (port 4000)"]
    API["REST API\n/auth /matches /predictions /chat /ask"]
    HUB["BallHub\nraw /ws + Socket.IO /socket.io"]
    SIM["Simulator job\n1 ball / 3s (demo)"]
    AI["AI services\ncommentary / ask / moderation (Groq + grounded rules)"]
    SVC["Services\nauth / prediction / chat"]
    API --> SVC
    SVC --> AI
    SIM --> DB
    SIM --> HUB
    SVC --> HUB
  end

  DB[(MongoDB\nusers, matches, balls,\npredictions, chatmessages)]

  Q -->|HTTP + Bearer JWT| API
  SIO <-->|Socket.IO| HUB
  SIO -.->|REST replay: balls?since=| API
  API --> DB
  HUB -->|replay: getBallsSince| DB
  SVC --> DB
  AI -->|optional LLM| GROQ[(Groq API)]
```

## Data Flow

### Ball production (write path)

1. `startSimulatorJob('demo')` calls `simulateNextBall('demo')` every 3 seconds (`server/src/jobs/simulatorJob.ts`).
2. `simulateNextBall` serializes production through an in-process promise queue so sequence numbers and match state cannot race.
3. `produceBallOnce` reads the match, derives `over` and `ballInOver` from `legalBalls`, generates a delivery, computes `scoreAfter` from **legal balls only** (`scoreAtLegalBalls` in `server/src/utils/score.ts`), and writes a grounded fallback commentary immediately.
4. The ball is persisted in `balls` with a unique `{ matchId, seq }` index. Duplicate-key collisions trigger up to three retries.
5. The payload is fanned out immediately via `socketRegistry.hub?.broadcastBall(payload)` — before any LLM call — so commentary latency never delays the live feed.
6. Match state is updated, and if an over or innings completed, `scorePredictionsForOver` resolves pending predictions and emits a fresh leaderboard.
7. Asynchronously, `generateAiCommentary` asks Groq for one short line using only the delivery's fields. The result is accepted only if every number in it appears in those fields; otherwise the grounded fallback stands. Updated commentary is persisted and sent as a `commentary` event.

### Request path (REST)

- `auth`: bcrypt hashes (10 rounds) + JWT signed with `JWT_SECRET`; `authenticate` verifies the Bearer token and attaches `req.user`; `requireRole('admin')` enforces roles on the server. The signed-up role is assigned server-side (`admin` only for `ADMIN_EMAIL`, otherwise `fan`).
- `predictions`: validates `innings`, `over`, `bucket` (`0-5`, `6-10`, `11+`), rejects mismatched innings, locked overs (`over <= floor(legalBalls / 6)` or any stored ball in that over) and duplicate predictions via a unique index. When an over finishes, actual runs determine the bucket: 10 exact, 3 adjacent, 0 otherwise.
- `chat`: validates text (1–500 chars), enforces 5 messages / 10 seconds per user per match with `Retry-After`, runs local abuse regexes plus optional Groq moderation (HTTP 422 on block), persists and emits `chat`.
- `ask`: builds `MatchFacts` purely from stored `balls` and `match`, tries deterministic grounded answers first, and falls back to Groq with a strict number-grounding check. Unknown or speculative questions return `I don't have enough match data.`

## Socket Flow

`BallHub` (`server/src/socket/hub.ts`) attaches both transports to the same HTTP server:

- **Raw WebSocket** `/ws?matchId=<id>&since=<seq>` — the contract endpoint. Each ball is sent as a JSON text frame containing `"type": "ball"` and an increasing integer `seq`.
- **Socket.IO** `/socket.io?matchId=<id>&since=<seq>` — used by the web client. Joins room `match:<matchId>`; emits `ball`, `commentary`, `chat`, `prediction`, `leaderboard`. Clients may emit `sync` with `{ matchId, since }` to change match or catch up after reconnect.

**Reconnect replay (no gaps, no duplicates):**

1. A client tracks its highest applied `seq` (in `localStorage` per match in `client/src/hooks/useMatchSocket.ts`) and passes it as `since` on connect and in `sync` on reconnect.
2. The hub marks the client `replaying = true` and loads `getBallsSince(matchId, since)` (MongoDB `{ seq: { $gt: since } }`, sorted ascending).
3. Any live `broadcastBall` deliveries arriving during replay are buffered instead of sent immediately.
4. Replay deliveries go through `deliver()`, which drops any `seq <= lastSentSeq`, so ordering is strictly ascending and duplicate-free.
5. Once replay finishes, the buffer is flushed through the same `deliver()` method, then subsequent live balls are delivered normally.
6. The client also performs a REST catch-up with `GET /api/matches/:id/balls?since=<seq>` and deduplicates by `seq`, covering brief disconnects before Socket.IO reconnects.

## Database Design

MongoDB collections (Mongoose schemas in `server/src/models/`):

| Collection | Key fields | Indexes |
| --- | --- | --- |
| `users` | `name`, `email` (unique), `passwordHash` (`select: false`), `role` (`fan` \| `admin`) | unique `email` |
| `matches` | `matchId` (unique), `title`, `format`, `status`, `venue`, `teamA`, `teamB`, `currentInnings`, `innings[]`, `currentBatsman`, `currentBowler`, `target`, `maxOvers` | unique `matchId`, `{ status, matchId }` |
| `balls` | `matchId`, `seq`, `innings`, `over`, `ballInOver`, `legalBall`, `runsOffBat`, `extraRuns`, `extraType`, `totalRuns`, `wicket`, `wicketType`, `batsman`, `bowler`, `commentary`, `scoreAfter`, `timestamp` | unique `{ matchId, seq }` (replay), `{ matchId, innings, over }` (over scoring) |
| `predictions` | `matchId`, `userId`, `userName`, `innings`, `over`, `bucket`, `status`, `points`, `actualRuns` | unique `{ matchId, userId, innings, over }`, `{ matchId, status, innings, over }` |
| `chatmessages` | `matchId`, `userId`, `userName`, `text`, `createdAt` | `{ matchId, createdAt: -1 }` |

`scoreAfter` and innings totals are derived from legal balls only. `balls` is the authoritative source for replay, scorecards, Ask the Match facts, prediction locking and over scoring; `matches` holds the fast current-state snapshot used by the simulator and the UI.

## Scaling Strategy

`BallHub` (`server/src/socket/hub.ts`) now supports **optional Redis pub/sub** via `ioredis` when `REDIS_URL` is configured: each instance publishes `{ origin, ball }` to channel `krikbuzz:balls` and delivers remote instances' balls to its local sockets while ignoring its own `instanceId`. When `REDIS_URL` is unset, it falls back seamlessly to in-memory single-instance fan-out.

To scale horizontally to 100,000+ fans (and answer "what breaks first at 100,000 fans"):

1. **Fan-out bottleneck (first failure):** a single Node process holding every WebSocket/Socket.IO socket and calling `send()` per ball hits memory/CPU limits first. Run multiple API/hub instances sharing `REDIS_URL` (pub/sub is already wired in `BallHub`) behind a sticky/WebSocket-aware load balancer.
2. **Reconnect storms:** thousands of clients reconnecting after a network blip all hit `getBallsSince`. The unique `{ matchId, seq }` index makes each replay efficient, but a shared cache of recent balls (Redis stream or capped list) removes MongoDB load; cap replay to a window and fall back to REST history for older gaps.
3. **Single simulator / write serialization:** the in-process promise queue only works for one producer. Elect a single simulator (lease in Redis or a dedicated worker) and keep per-match ball sequencing atomic with the unique index.
4. **In-memory state:** `ChatRateLimiter` and `authRateLimit` are per-process; move counters to Redis for correct limits across instances.
5. **LLM rate limits:** Groq calls are already asynchronous and optional; add a bounded queue/circuit breaker and cache commentary/answers by ball seq to avoid 100k LLM calls during a wicket burst.
6. **Edge delivery:** put WebSockets behind a sticky or WebSocket-aware load balancer, cache `/api/matches` and `/api/matches/:id/balls` at the CDN with short TTLs, and shard MongoDB by `matchId` if ball volume warrants it.

## Trade-offs

- **MongoDB instead of Postgres/Redis streams:** flexible scorecard documents and unique-index sequencing are simple for this workload; replay uses the compound `{ matchId, seq }` index. Redis is left as the horizontal fan-out layer.
- **Grounded rules before LLM:** deterministic answers and commentary are fast, testable and cannot hallucinate; LLM phrasing is an optional enhancement gated by a number-grounding validator and a short timeout.
- **Immediate grounded commentary + async AI enrichment:** guarantees sub-second fan-out while still delivering one-line AI commentary per ball.
- **Socket.IO plus raw `/ws`:** the contract test uses `/ws`; the browser uses Socket.IO for rooms, reconnection and auxiliary events. Both share the same replay/buffer logic in `BallHub`.
- **Persistence of `scoreAfter` on every ball:** small storage overhead in exchange for trivial O(1) replay rendering and self-contained ball frames.
- **In-memory chat limiter:** adequate for one instance, must be moved to Redis before multi-instance deployment.
- **Demo-only simulator data:** scores and players are synthetic; no real cricket feed is integrated.

## Analytics Engines (Additive, Non-Blocking)

All analytics engines live in `server/src/services/` as pure, SOLID, unit-testable modules executed **asynchronously** after `BallHub.broadcastBall` so simulator latency and WebSocket fan-out remain unaffected:

| Engine / Service | File | Responsibility |
| --- | --- | --- |
| `MomentumEngine` | `server/src/services/momentumEngine.ts` | Computes batting momentum (0–100, `Low`/`Medium`/`High`/`Extreme`) from runs in last 3 overs, runs in last over, dot %, boundary %, wickets in last 3 overs, CRR/RRR trends, and pressure situations. |
| `PressureEngine` | `server/src/services/pressureEngine.ts` | Computes batting pressure (0–100, `Low`/`Medium`/`High`/`Extreme`) from RRR vs CRR gap, wickets remaining, balls remaining, dot %, and recent wickets. |
| `PredictionEngine` | `server/src/services/predictionEngine.ts` | Combines Momentum, Pressure, CRR, RRR, wickets, overs, target, and last-5-overs form into calibrated probabilities summing to 100%, plus `confidenceScore` (0–100) and rolling `stability`/`stabilityScore`. |
| `AnalyticsEngine` | `server/src/services/analyticsEngine.ts` | Single-pass derivation of all 10 live KPIs, Partnership Analyzer stats, Worm Graph cumulative series, and per-player batter/bowler ratings (0–10). |
| `TimelineService` | `server/src/services/timelineService.ts` | Detects `wicket`, `six`, `fifty`, `hundred`, `end_of_over`, and `innings_end` triggers and generates grounded AI insights (`turningPoint`, `momentumShift`, `keyPerformer`, `shortInsight`) only on those events. |
| `SummaryService` | `server/src/services/summaryService.ts` | Builds post-innings summaries containing Top Batter, Top Bowler, Turning Point, Momentum Graph Summary, and exactly 3 grounded highlights. |
| `analyticsOrchestrator` | `server/src/services/analyticsOrchestrator.ts` | Runs asynchronously post-broadcast, caches snapshots per `(matchId, seq)`, emits additive `analytics`/`timeline`/`summary` Socket.IO events, and feeds read-only telemetry for `/dev/architecture`. |

New additive endpoints:
- `GET /api/matches/:id/analytics`
- `GET /api/matches/:id/timeline`
- `GET /api/matches/:id/summary`
- `GET /api/dev/architecture` (exposed in UI at `/dev/architecture` for interview demos)

## Walkthrough Notes

- **How a reconnecting fan gets missed balls:** the client persists its last applied `seq` and sends `since=<seq>` (or `sync` with `since`). `BallHub` queries `balls` for `seq > since`, sends them in ascending order, buffers live balls arriving during replay, and flushes the buffer through the same dedupe/order gate. The client also calls `/api/matches/:id/balls?since=<seq>` and deduplicates by `seq`.
- **How the AI is stopped from inventing stats:** Ask the Match derives a `MatchFacts` object solely from stored balls and answers common questions deterministically. For anything else, Groq receives only that JSON and is instructed to reply `I don't have enough match data.` if facts are missing; any answer containing a number not present in the fact JSON is rejected and replaced with that refusal. Commentary similarly uses a deterministic grounded fallback first and rejects LLM lines with ungrounded numbers.
- **What breaks first at 100,000 fans:** single-process WebSocket fan-out and reconnect replay load, followed by in-memory rate limiting, single-writer ball sequencing, and Groq rate limits — addressed by Redis pub/sub, cached recent-ball replay, elected simulator, shared rate-limit counters, and LLM batching/caching.
