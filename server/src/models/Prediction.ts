import mongoose, { Schema, type HydratedDocument, type InferSchemaType } from 'mongoose';

export type RunBucket = '0-5' | '6-10' | '11+';

const predictionSchema = new Schema(
  {
    matchId: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    userName: { type: String, required: true, trim: true },
    innings: { type: Number, required: true, min: 1 },
    over: { type: Number, required: true, min: 0 },
    bucket: { type: String, enum: ['0-5', '6-10', '11+'], required: true },
    status: { type: String, enum: ['pending', 'scored'], default: 'pending', required: true },
    points: { type: Number, default: 0, min: 0 },
    actualRuns: { type: Number, default: null, min: 0 },
  },
  { timestamps: true },
);

// One prediction per fan per over.
predictionSchema.index({ matchId: 1, userId: 1, innings: 1, over: 1 }, { unique: true });
// Resolve all pending predictions when an over completes.
predictionSchema.index({ matchId: 1, status: 1, innings: 1, over: 1 });

export type PredictionDocument = HydratedDocument<InferSchemaType<typeof predictionSchema>>;

export const PredictionModel = mongoose.model('Prediction', predictionSchema);
