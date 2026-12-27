import { connectDatabase, disconnectDatabase, ensureIndexes } from '../database/connection';
import { seedDemoMatch } from '../database/seed';
import { MatchModel } from '../models/Match';
import { MatchRecordModel } from '../models/MatchRecord';
import { PlayerModel } from '../models/Player';
import { StadiumModel } from '../models/Stadium';
import { TeamModel } from '../models/Team';
import { TournamentModel } from '../models/Tournament';
import { seedAdmin } from '../services/authService';
import { buildSeedBundle } from './seedData';

/**
 * Explicit, non-destructive seed command: `npm run seed`.
 * Inserts data ONLY when each collection is empty.
 * Never duplicates records and never deletes existing data.
 */
async function runSeed(): Promise<void> {
  await connectDatabase();
  await ensureIndexes();

  const bundle = buildSeedBundle();

  console.log('[SEED] Validated seed bundle ready:');
  console.log(
    `  Teams: ${bundle.internationalTeams.length} intl + ${bundle.franchiseTeams.length} franchise = ${bundle.teams.length}`,
  );
  console.log(`  Players: ${bundle.players.length}`);
  console.log(`  Stadiums: ${bundle.stadiums.length}`);
  console.log(`  Tournaments: ${bundle.tournaments.length}`);
  console.log(
    `  Matches: ${bundle.completedMatches.length} completed + ${bundle.upcomingMatches.length} upcoming + ${bundle.liveMatches.length} live = ${bundle.matches.length}`,
  );

  // Admin & demo live simulator match (idempotent $setOnInsert; only inserts if missing)
  await seedAdmin();
  if ((await MatchModel.countDocuments()) === 0) {
    await seedDemoMatch();
  }

  let teamsInserted = 0;
  const existingTeams = await TeamModel.countDocuments();
  if (existingTeams === 0) {
    const res = await TeamModel.insertMany(bundle.teams, { ordered: false });
    teamsInserted = res.length;
  }

  let playersInserted = 0;
  const existingPlayers = await PlayerModel.countDocuments();
  if (existingPlayers === 0) {
    const docs = bundle.players.map(({ id, ...rest }) => ({ playerId: id, ...rest }));
    const res = await PlayerModel.insertMany(docs, { ordered: false });
    playersInserted = res.length;
  }

  let stadiumsInserted = 0;
  const existingStadiums = await StadiumModel.countDocuments();
  if (existingStadiums === 0) {
    const docs = bundle.stadiums.map(({ id, ...rest }) => ({ stadiumId: id, ...rest }));
    const res = await StadiumModel.insertMany(docs, { ordered: false });
    stadiumsInserted = res.length;
  }

  let tournamentsInserted = 0;
  const existingTournaments = await TournamentModel.countDocuments();
  if (existingTournaments === 0) {
    const docs = bundle.tournaments.map(({ id, ...rest }) => ({ tournamentId: id, ...rest }));
    const res = await TournamentModel.insertMany(docs, { ordered: false });
    tournamentsInserted = res.length;
  }

  let matchesInserted = 0;
  const existingMatches = await MatchRecordModel.countDocuments();
  if (existingMatches === 0) {
    const docs = bundle.matches.map(({ id, date, ...rest }) => ({
      matchRecordId: id,
      date: new Date(date),
      ...rest,
    }));
    const res = await MatchRecordModel.insertMany(docs, { ordered: false });
    matchesInserted = res.length;
  }

  console.log('[SEED] Done (existing non-empty collections were left untouched):');
  console.log(`  Teams inserted:       ${teamsInserted} (total: ${await TeamModel.countDocuments()})`);
  console.log(`  Players inserted:     ${playersInserted} (total: ${await PlayerModel.countDocuments()})`);
  console.log(`  Stadiums inserted:    ${stadiumsInserted} (total: ${await StadiumModel.countDocuments()})`);
  console.log(`  Tournaments inserted: ${tournamentsInserted} (total: ${await TournamentModel.countDocuments()})`);
  console.log(`  Matches inserted:     ${matchesInserted} (total: ${await MatchRecordModel.countDocuments()})`);

  await disconnectDatabase();
}

runSeed().catch(async (error) => {
  console.error('[SEED] Failed:', error instanceof Error ? error.message : error);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
