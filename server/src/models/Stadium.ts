import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const stadiumSchema = new Schema(
  {
    stadiumId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true },
    city: { type: String, required: true },
    country: { type: String, required: true },
    capacity: { type: Number, required: true },
    avgFirstInningsScore: { type: Number, required: true },
    pitchType: { type: String, required: true },
  },
  { timestamps: true },
);

export type StadiumDocument = InferSchemaType<typeof stadiumSchema>;
export const StadiumModel = mongoose.model('Stadium', stadiumSchema);
