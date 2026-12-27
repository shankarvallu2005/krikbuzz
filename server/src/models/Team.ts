import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const teamSchema = new Schema(
  {
    shortName: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    isNational: { type: Boolean, required: true, default: true },
    countryCode: { type: String, required: true, trim: true },
    primaryColor: { type: String, required: true },
    secondaryColor: { type: String, required: true },
    stadium: { type: String, required: true },
    captain: { type: String, required: true },
    coach: { type: String, required: true },
    iccRanking: {
      t20i: { type: Number, required: true, default: 1 },
      odi: { type: Number, required: true, default: 1 },
      test: { type: Number, required: true, default: 1 },
    },
    winPct: { type: Number, required: true, default: 50 },
    form: { type: [String], default: [] },
  },
  { timestamps: true },
);

export type TeamDocument = InferSchemaType<typeof teamSchema>;
export const TeamModel = mongoose.model('Team', teamSchema);
