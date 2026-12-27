import { createApp } from './app';
import { env } from './config/env';
import { CATALOG_MATCHES } from './data/catalogGenerator';
import { resumeLiveCatalogMatches, startLiveCatalogSimulator, stopLiveCatalogSimulator } from './data/liveCatalogSimulator';
import { auditCatalogMatches } from './data/matchValidator';
import { connectDatabase, disconnectDatabase, ensureIndexes } from './database/connection';
import { seedDemoMatch } from './database/seed';
import { listMatches } from './repositories/matchRepository';
import { seedAdmin } from './services/authService';
import { DEMO_MATCH_ID } from './simulation/MatchEngine';
import { reconstructAndSaveMatchState } from './simulation/Persistence';
import { startMatchScheduler, stopMatchScheduler } from './simulation/Scheduler';
import { BallHub } from './socket/hub';
import { socketRegistry } from './socket/registry';

async function bootstrap(): Promise<void> {
  await connectDatabase();
  await ensureIndexes();
  // No automatic destructive seeding on startup — run `npm run seed` explicitly when needed.
  // Opt-in AUTO_SEED_DEMO=true allows safe idempotent creation of only missing demo/admin records.
  if (env.autoSeedDemo) {
    await seedAdmin();
    await seedDemoMatch();
  }
  await reconstructAndSaveMatchState(DEMO_MATCH_ID);
  auditCatalogMatches(CATALOG_MATCHES, true);

  const server = createApp().listen(env.port, () => {
    console.log(`[INFO] Krikbuzz Live server listening on port ${env.port}`);
  });
  socketRegistry.hub = new BallHub(server);
  socketRegistry.io = socketRegistry.hub.ioServer;

  // Schedule active matches (and always keep `demo` scheduled so it loops forever).
  const matches = await listMatches();
  const hasDemo = matches.some((m) => m.matchId === DEMO_MATCH_ID);
  if (!hasDemo) {
    console.warn(
      `[WARN] '${DEMO_MATCH_ID}' match not found in database. Run 'npm run seed' in server/ (or set AUTO_SEED_DEMO=true) to initialize demo data.`,
    );
  }
  for (const m of matches) {
    const lifecycle = m.lifecycleState;
    if (
      m.matchId === DEMO_MATCH_ID ||
      lifecycle === 'LIVE' ||
      lifecycle === 'INNINGS_BREAK' ||
      lifecycle === 'SECOND_INNINGS'
    ) {
      startMatchScheduler(m.matchId);
    }
  }

  // Resume persisted live showcase match states, then start independent 3-8s engines
  await resumeLiveCatalogMatches();
  startLiveCatalogSimulator();

  const shutdown = () => {
    stopLiveCatalogSimulator();
    for (const m of matches) stopMatchScheduler(m.matchId);
    socketRegistry.hub?.close();
    server.close(() => {
      void disconnectDatabase().finally(() => process.exit(0));
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

bootstrap().catch((error) => {
  console.error('[ERROR] Failed to start server', error);
  process.exit(1);
});
