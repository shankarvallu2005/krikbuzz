import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const tournamentSchema = new Schema(
  {
    tournamentId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true },
    shortName: { type: String, required: true },
    season: { type: String, required: true },
    status: { type: String, enum: ['Live', 'Upcoming', 'Completed'], required: true },
    format: { type: String, required: true },
    category: { type: String, required: true },
    teams: { type: [String], default: [] },
    groups: { type: Schema.Types.Mixed, default: [] },
    standings: { type: Schema.Types.Mixed, default: [] },
    playoffs: { type: Schema.Types.Mixed, default: [] },
  },
  { timestamps: true },
);

export type TournamentDocument = InferSchemaType<typeof tournamentSchema>;
export const TournamentModel = mongoose.model('Tournament', tournamentSchema);
