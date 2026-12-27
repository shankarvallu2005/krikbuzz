import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const playerSchema = new Schema(
  {
    playerId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    teamShort: { type: String, required: true, index: true },
    teamName: { type: String, required: true },
    country: { type: String, required: true },
    role: {
      type: String,
      enum: ['Batter', 'All-Rounder', 'Wicketkeeper', 'Bowler'],
      required: true,
    },
    battingStyle: { type: String, required: true },
    bowlingStyle: { type: String, required: true },
    age: { type: Number, required: true, min: 16, max: 50 },
    jerseyNumber: { type: Number, required: true, min: 0, max: 99 },
    iccRanking: { type: Number, required: true, default: 50 },
    avatarUrl: { type: String, default: null },
    careerRuns: { type: Number, required: true, default: 0 },
    strikeRate: { type: Number, required: true, default: 0 },
    average: { type: Number, required: true, default: 0 },
    highestScore: { type: Number, required: true, default: 0 },
    fifties: { type: Number, required: true, default: 0 },
    hundreds: { type: Number, required: true, default: 0 },
    wickets: { type: Number, required: true, default: 0 },
    economy: { type: Number, required: true, default: 0 },
    bestBowling: { type: String, default: '—' },
    recentForm: { type: [Number], default: [] },
  },
  { timestamps: true },
);

export type PlayerDocument = InferSchemaType<typeof playerSchema>;
export const PlayerModel = mongoose.model('Player', playerSchema);
