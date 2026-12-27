import { connectDatabase, disconnectDatabase } from '../database/connection';
import { MatchRecordModel } from '../models/MatchRecord';
import { PlayerModel } from '../models/Player';
import { StadiumModel } from '../models/Stadium';
import { TeamModel } from '../models/Team';
import { TournamentModel } from '../models/Tournament';
import { buildSeedBundle } from './seedData';

const REMOVED_FRANCHISE_SHORTS = [
  'MI', 'CSK', 'RCB', 'KKR', 'SRH', 'RR', 'DC', 'PBKS', 'GT', 'LSG',
  'SIX', 'SCO_F', 'LAQ', 'OVI', 'TKR', 'PR',
];
const REMOVED_TOURNAMENT_IDS = ['ipl-2027', 'bbl', 'psl', 'the-hundred', 'sa20', 'cpl', 'ilt20', 'odi-series', 'test-series'];

/**
 * Removes ONLY IPL / franchise documents from catalog collections and syncs
 * the international-only dataset. Never touches `users`, `matches`, `balls`,
 * `predictions`, or `chatmessages`.
 */
async function migrate(): Promise<void> {
  await connectDatabase();
  const bundle = buildSeedBundle();

  const rmTeams = await TeamModel.deleteMany({ shortName: { $in: REMOVED_FRANCHISE_SHORTS } });
  const rmPlayers = await PlayerModel.deleteMany({ teamShort: { $in: REMOVED_FRANCHISE_SHORTS } });
  const rmTournaments = await TournamentModel.deleteMany({ tournamentId: { $in: REMOVED_TOURNAMENT_IDS } });
  const rmMatches = await MatchRecordModel.deleteMany({
    $or: [
      { tournamentId: { $in: REMOVED_TOURNAMENT_IDS } },
      { teamAShort: { $in: REMOVED_FRANCHISE_SHORTS } },
      { teamBShort: { $in: REMOVED_FRANCHISE_SHORTS } },
    ],
  });

  // Upsert fresh international-only collections
  for (const team of bundle.teams) {
    await TeamModel.updateOne({ shortName: team.shortName }, { $set: team }, { upsert: true });
  }
  for (const player of bundle.players) {
    const { id, ...rest } = player;
    await PlayerModel.updateOne({ playerId: id }, { $set: { playerId: id, ...rest } }, { upsert: true });
  }
  for (const stadium of bundle.stadiums) {
    const { id, ...rest } = stadium;
    await StadiumModel.updateOne({ stadiumId: id }, { $set: { stadiumId: id, ...rest } }, { upsert: true });
  }
  for (const t of bundle.tournaments) {
    const { id, ...rest } = t;
    await TournamentModel.updateOne({ tournamentId: id }, { $set: { tournamentId: id, ...rest } }, { upsert: true });
  }
  for (const m of bundle.matches) {
    const { id, date, ...rest } = m;
    await MatchRecordModel.updateOne({ matchRecordId: id }, { $set: { matchRecordId: id, date: new Date(date), ...rest } }, { upsert: true });
  }

  console.log('[MIGRATE] Removed franchise docs:', {
    teams: rmTeams.deletedCount,
    players: rmPlayers.deletedCount,
    tournaments: rmTournaments.deletedCount,
    matches: rmMatches.deletedCount,
  });
  console.log('[MIGRATE] International-only totals:', {
    teams: await TeamModel.countDocuments(),
    players: await PlayerModel.countDocuments(),
    stadiums: await StadiumModel.countDocuments(),
    tournaments: await TournamentModel.countDocuments(),
    matchrecords: await MatchRecordModel.countDocuments(),
  });

  await disconnectDatabase();
}

migrate().catch(async (error) => {
  console.error('[MIGRATE] Failed:', error instanceof Error ? error.message : error);
  await disconnectDatabase().catch(() => undefined);
  process.exit(1);
});
