import mongoose, { Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

const teamSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    shortName: { type: String, required: true, trim: true, maxlength: 4 },
  },
  { _id: false },
);

const inningsSchema = new Schema(
  {
    innings: { type: Number, required: true, min: 1, max: 2 },
    battingTeam: { type: String, required: true },
    bowlingTeam: { type: String, required: true },
    runs: { type: Number, required: true, default: 0, min: 0 },
    wickets: { type: Number, required: true, default: 0, min: 0, max: 10 },
    legalBalls: { type: Number, required: true, default: 0, min: 0 },
    overs: { type: Number, required: true, default: 0, min: 0 },
    ballsInCurrentOver: { type: Number, required: true, default: 0, min: 0, max: 5 },
    isComplete: { type: Boolean, required: true, default: false },
  },
  { _id: false },
);

const potmSchema = new Schema(
  {
    name: { type: String, required: true },
    reason: { type: String, required: true },
    runs: { type: Number, required: true, default: 0 },
    wickets: { type: Number, required: true, default: 0 },
  },
  { _id: false },
);

const matchSchema = new Schema(
  {
    matchId: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    format: { type: String, required: true, default: 'T20' },
    status: {
      type: String,
      enum: ['live', 'upcoming', 'innings_break', 'completed'],
      required: true,
      default: 'live',
    },
    lifecycleState: {
      type: String,
      enum: ['UPCOMING', 'LIVE', 'INNINGS_BREAK', 'SECOND_INNINGS', 'FINISHED'],
      required: true,
      default: 'LIVE',
    },
    venue: { type: String, required: true, trim: true },
    teamA: { type: teamSchema, required: true },
    teamB: { type: teamSchema, required: true },
    currentInnings: { type: Number, required: true, default: 1, min: 1, max: 2 },
    innings: { type: [inningsSchema], default: [] },
    currentBatsman: { type: String, required: true, trim: true },
    nonStriker: { type: String, trim: true, default: null },
    currentBowler: { type: String, required: true, trim: true },
    target: { type: Number, min: 1 },
    freeHit: { type: Boolean, default: false },
    inningsBreakEndsAt: { type: Date, default: null },
    winner: { type: String, default: null },
    result: { type: String, default: null },
    playerOfTheMatch: { type: potmSchema, default: null },
    completedAt: { type: Date, default: null },
    loopStartSeq: { type: Number, default: 0, min: 0 },
    maxOvers: { type: Number, required: true, default: 20, min: 1 },
  },
  { timestamps: true },
);

matchSchema.index({ status: 1, matchId: 1 });
matchSchema.index({ lifecycleState: 1, createdAt: -1 });

export type MatchDocument = HydratedDocument<InferSchemaType<typeof matchSchema>>;

export const MatchModel = mongoose.model('Match', matchSchema);
