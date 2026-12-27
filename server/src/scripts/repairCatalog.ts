import { connectDatabase, disconnectDatabase } from '../database/connection';
import { MatchRecordModel } from '../models/MatchRecord';
import { PlayerModel } from '../models/Player';
import { buildSeedBundle } from './seedData';

/**
 * Safely updates seeded `players` and `matchrecords` in place using validated data.
 * Never touches `users`, `matches`, `balls`, `predictions`, or `chatmessages`.
 */
async function repairCatalog(): Promise<void> {
  await connectDatabase();
  const bundle = buildSeedBundle();

  let playersUpdated = 0;
  for (const player of bundle.players) {
    const { id, ...rest } = player;
    await PlayerModel.updateOne(
      { playerId: id },
      { $set: { playerId: id, ...rest } },
      { upsert: true },
    );
    playersUpdated += 1;
  }

  let matchesUpdated = 0;
  for (const match of bundle.matches) {
    const { id, date, ...rest } = match;
    await MatchRecordModel.updateOne(
      { matchRecordId: id },
      { $set: { matchRecordId: id, date: new Date(date), ...rest } },
      { upsert: true },
    );
    matchesUpdated += 1;
  }

  console.log(
    `[REPAIR] Validated sync complete — players: ${playersUpdated}, matchrecords: ${matchesUpdated} (users/matches/balls/chat untouched).`,
  );
  await disconnectDatabase();
}

repairCatalog().catch(async (error) => {
  console.error('[REPAIR] Failed:', error instanceof Error ? error.message : error);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
