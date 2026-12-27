import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const chatSchema = new Schema(
  {
    matchId: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    userName: { type: String, required: true, trim: true },
    text: { type: String, required: true, trim: true, minlength: 1, maxlength: 500 },
  },
  { timestamps: true },
);

// Recent chat history per match.
chatSchema.index({ matchId: 1, createdAt: -1 });

export type ChatMessageDocument = InferSchemaType<typeof chatSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ChatMessageModel = mongoose.model('ChatMessage', chatSchema);
