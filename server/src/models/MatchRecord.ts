import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const matchRecordSchema = new Schema(
  {
    matchRecordId: { type: String, required: true, unique: true, trim: true },
    tournamentId: { type: String, required: true, index: true },
    tournamentName: { type: String, required: true },
    format: { type: String, enum: ['T20', 'ODI', 'Test', 'The Hundred'], required: true },
    status: { type: String, enum: ['live', 'upcoming', 'completed'], required: true, index: true },
    date: { type: Date, required: true },
    venue: { type: String, required: true },
    city: { type: String, required: true },
    toss: { type: String, required: true },
    teamAShort: { type: String, required: true },
    teamAName: { type: String, required: true },
    teamBShort: { type: String, required: true },
    teamBName: { type: String, required: true },
    teamAScore: { type: String, required: true },
    teamBScore: { type: String, required: true },
    target: { type: Number, default: null },
    winner: { type: String, default: null },
    winnerShort: { type: String, default: null },
    result: { type: String, default: null },
    statusLine: { type: String, default: '' },
    summary: { type: String, default: '' },
    playerOfTheMatch: { type: Schema.Types.Mixed, default: null },
    winProbability: { type: Schema.Types.Mixed, default: null },
    liveDetail: { type: Schema.Types.Mixed, default: null },
    innings: { type: Schema.Types.Mixed, default: [] },
    commentary: { type: Schema.Types.Mixed, default: [] },
  },
  { timestamps: true },
);

export type MatchRecordDocument = InferSchemaType<typeof matchRecordSchema>;
export const MatchRecordModel = mongoose.model('MatchRecord', matchRecordSchema);
