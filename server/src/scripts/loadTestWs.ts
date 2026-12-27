import WebSocket from 'ws';

/**
 * Repeatable 50-client WebSocket fan-out load test for Krikbuzz Live.
 * Usage (with server running):
 *   npx tsx src/scripts/loadTestWs.ts [wsBaseUrl] [matchId] [clientCount] [targetBalls]
 * Example:
 *   npx tsx src/scripts/loadTestWs.ts ws://localhost:4000 demo 50 2
 */
interface BallEvent {
  type?: string;
  seq?: number;
  timestamp?: string;
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

async function run(): Promise<void> {
  const baseUrl = process.argv[2] ?? process.env.LOADTEST_WS_URL ?? 'ws://localhost:4000';
  const matchId = process.argv[3] ?? 'demo';
  const clientCount = Number.parseInt(process.argv[4] ?? '50', 10);
  const targetBalls = Number.parseInt(process.argv[5] ?? '2', 10);

  // First connect one probe client with no `since` to learn the latest seq
  const latestSeq = await new Promise<number>((resolve, reject) => {
    const probe = new WebSocket(`${baseUrl}/ws?matchId=${encodeURIComponent(matchId)}&since=0`);
    let maxSeq = 0;
    const done = () => {
      probe.close();
      resolve(maxSeq);
    };
    const timer = setTimeout(done, 1500);
    probe.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as BallEvent;
        if (msg.type === 'ball' && typeof msg.seq === 'number' && msg.seq > maxSeq) {
          maxSeq = msg.seq;
        }
      } catch {
        // Ignore non-JSON frames.
      }
    });
    probe.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });

  console.log(
    `[LOADTEST] Opening ${clientCount} clients on ${baseUrl}/ws?matchId=${matchId}&since=${latestSeq} (waiting for ${targetBalls} live balls)...`,
  );

  const arrivalTimes = new Map<number, number[]>();
  const duplicates = { count: 0 };
  const gaps = { count: 0 };
  const seenPerClient = Array.from({ length: clientCount }, () => new Set<number>());
  const lastSeqPerClient = Array.from({ length: clientCount }, () => latestSeq);
  const receivedPerClient = Array.from({ length: clientCount }, () => 0);

  const sockets: WebSocket[] = [];
  let connected = 0;
  let errors = 0;

  await new Promise<void>((resolve) => {
    const timeout = setTimeout(() => {
      console.warn('[LOADTEST] Timed out waiting for all clients to receive target balls.');
      resolve();
    }, Math.max(20_000, targetBalls * 12_000));

    for (let i = 0; i < clientCount; i += 1) {
      const ws = new WebSocket(
        `${baseUrl}/ws?matchId=${encodeURIComponent(matchId)}&since=${latestSeq}`,
      );
      sockets.push(ws);

      ws.on('open', () => {
        connected += 1;
      });

      ws.on('error', () => {
        errors += 1;
      });

      ws.on('message', (raw) => {
        const receivedAt = Date.now();
        let msg: BallEvent;
        try {
          msg = JSON.parse(String(raw)) as BallEvent;
        } catch {
          return;
        }
        if (msg.type !== 'ball' || typeof msg.seq !== 'number') return;

        if (seenPerClient[i].has(msg.seq)) {
          duplicates.count += 1;
          return;
        }
        seenPerClient[i].add(msg.seq);

        if (msg.seq > lastSeqPerClient[i] + 1) {
          gaps.count += 1;
        }
        lastSeqPerClient[i] = Math.max(lastSeqPerClient[i], msg.seq);
        receivedPerClient[i] += 1;

        const bucket = arrivalTimes.get(msg.seq) ?? [];
        bucket.push(receivedAt);
        arrivalTimes.set(msg.seq, bucket);

        const doneClients = receivedPerClient.filter((c) => c >= targetBalls).length;
        if (doneClients === clientCount) {
          clearTimeout(timeout);
          resolve();
        }
      });
    }
  });

  for (const ws of sockets) {
    try {
      ws.close();
    } catch {
      // Ignore close errors.
    }
  }

  const fanoutSpreads: number[] = [];
  for (const [seq, times] of arrivalTimes.entries()) {
    if (times.length < clientCount) continue;
    const min = Math.min(...times);
    const max = Math.max(...times);
    fanoutSpreads.push(max - min);
    console.log(`[LOADTEST] seq=${seq}: ${times.length}/${clientCount} clients, fan-out spread=${max - min}ms`);
  }

  const avgSpread =
    fanoutSpreads.length > 0
      ? Math.round(fanoutSpreads.reduce((a, b) => a + b, 0) / fanoutSpreads.length)
      : 0;
  const maxSpread = fanoutSpreads.length > 0 ? Math.max(...fanoutSpreads) : 0;
  const p95Spread = percentile(fanoutSpreads, 95);

  console.log('\n=== LOAD TEST SUMMARY ===');
  console.log(`Connected: ${connected}/${clientCount} (errors: ${errors})`);
  console.log(`Balls with full delivery: ${fanoutSpreads.length}/${targetBalls}`);
  console.log(`Fan-out spread avg=${avgSpread}ms p95=${p95Spread}ms max=${maxSpread}ms`);
  console.log(`Duplicates: ${duplicates.count} | Sequence gaps: ${gaps.count}`);

  const ok =
    connected === clientCount &&
    errors === 0 &&
    duplicates.count === 0 &&
    gaps.count === 0 &&
    fanoutSpreads.length >= targetBalls &&
    maxSpread < 1000;

  if (!ok) {
    process.exitCode = 1;
    console.log('[FAIL] Load test did not meet all <1s / zero-gap / zero-dup criteria.');
  } else {
    console.log('[PASS] All clients received every ball in order with <1s fan-out spread.');
  }
}

run().catch((err) => {
  console.error('[ERROR] Load test crashed:', err);
  process.exit(1);
});
