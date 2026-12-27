import mongoose, { Schema, type InferSchemaType } from 'mongoose';

export type ExtraType = 'none' | 'wide' | 'noball' | 'bye' | 'legbye';

const scoreAfterSchema = new Schema(
  {
    runs: { type: Number, required: true, min: 0 },
    wickets: { type: Number, required: true, min: 0, max: 10 },
    overs: { type: String, required: true }, // "overs.balls", e.g. "3.2"
    runRate: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const ballSchema = new Schema(
  {
    matchId: { type: String, required: true, index: true },
    seq: { type: Number, required: true, min: 1 }, // monotonic per match
    innings: { type: Number, required: true, min: 1 },
    over: { type: Number, required: true, min: 0 }, // 0-based over index
    ballInOver: { type: Number, required: true, min: 1 },
    legalBall: { type: Boolean, required: true, default: true },
    runsOffBat: { type: Number, required: true, default: 0, min: 0 },
    extraRuns: { type: Number, required: true, default: 0, min: 0 },
    extraType: {
      type: String,
      enum: ['none', 'wide', 'noball', 'bye', 'legbye'],
      required: true,
      default: 'none',
    },
    totalRuns: { type: Number, required: true, default: 0, min: 0 },
    wicket: { type: Boolean, required: true, default: false },
    wicketType: { type: String, default: '' },
    batsman: { type: String, required: true, trim: true },
    nonStriker: { type: String, default: '', trim: true },
    bowler: { type: String, required: true, trim: true },
    commentary: { type: String, default: '' },
    freeHit: { type: Boolean, default: false },
    wagonAngle: { type: Number, min: 0, max: 360 },
    wagonDistance: { type: Number, min: 0, max: 1 },
    scoreAfter: { type: scoreAfterSchema, required: true },
    timestamp: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true },
);

// Replay query: balls with seq > since, in order.
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
// Over-scoring and prediction resolution.
ballSchema.index({ matchId: 1, innings: 1, over: 1 });

export type BallDocument = InferSchemaType<typeof ballSchema> & { _id: mongoose.Types.ObjectId };

export const BallModel = mongoose.model('Ball', ballSchema);
