import { MatchModel } from '../models/Match';

export async function listMatches() {
  return MatchModel.find().sort({ createdAt: -1 }).lean().exec();
}

export async function findMatchByMatchId(matchId: string) {
  return MatchModel.findOne({ matchId }).lean().exec();
}
