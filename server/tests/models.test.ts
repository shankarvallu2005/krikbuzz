import { describe, expect, it, vi } from 'vitest';
import { BallModel } from '../src/models/Ball';
import { ChatMessageModel } from '../src/models/ChatMessage';
import { MatchModel } from '../src/models/Match';
import { PredictionModel } from '../src/models/Prediction';
import { UserModel } from '../src/models/User';
import { DEMO_MATCH, seedDemoMatch } from '../src/database/seed';

describe('Mongoose schemas', () => {
  it('validates the demo match document', () => {
    const doc = new MatchModel(DEMO_MATCH);
    expect(doc.validateSync()).toBeUndefined();
    expect(doc.currentInnings).toBe(1);
    expect(doc.innings[0].battingTeam).toBe('IND');
  });

  it('validates a ball with scoreAfter metadata', () => {
    const doc = new BallModel({
      matchId: 'demo',
      seq: 1,
      innings: 1,
      over: 0,
      ballInOver: 1,
      runsOffBat: 4,
      totalRuns: 4,
      batsman: 'A. Sharma',
      bowler: 'J. Patel',
      scoreAfter: { runs: 4, wickets: 0, overs: '0.1', runRate: 24 },
    });
    expect(doc.validateSync()).toBeUndefined();
  });

  it('requires scoreAfter on a ball', () => {
    const doc = new BallModel({
      matchId: 'demo',
      seq: 2,
      innings: 1,
      over: 0,
      ballInOver: 2,
      batsman: 'A. Sharma',
      bowler: 'J. Patel',
    });
    expect(doc.validateSync()?.errors.scoreAfter).toBeDefined();
  });

  it('validates prediction buckets and chat messages', () => {
    const prediction = new PredictionModel({
      matchId: 'demo',
      userId: '507f1f77bcf86cd799439011',
      userName: 'Fan',
      innings: 1,
      over: 1,
      bucket: '6-10',
    });
    const chat = new ChatMessageModel({
      matchId: 'demo',
      userId: '507f1f77bcf86cd799439011',
      userName: 'Fan',
      text: 'What a shot!',
    });
    expect(prediction.validateSync()).toBeUndefined();
    expect(prediction.status).toBe('pending');
    expect(chat.validateSync()).toBeUndefined();
  });

  it('rejects invalid prediction buckets', () => {
    const prediction = new PredictionModel({
      matchId: 'demo',
      userId: '507f1f77bcf86cd799439011',
      userName: 'Fan',
      innings: 1,
      over: 1,
      bucket: '12+',
    });
    expect(prediction.validateSync()?.errors.bucket).toBeDefined();
  });
});

describe('Database indexes', () => {
  type SchemaIndex = [Record<string, unknown>, Record<string, unknown>];
  const findIndex = (indexes: SchemaIndex[], key: string) =>
    indexes.find((index) => Object.keys(index[0]).join(',') === key);

  it('declares replay and uniqueness indexes on Ball', () => {
    const indexes = BallModel.schema.indexes() as SchemaIndex[];
    expect(findIndex(indexes, 'matchId,seq')?.[1].unique).toBe(true);
    expect(findIndex(indexes, 'matchId,innings,over')).toBeDefined();
  });

  it('declares one-prediction-per-over uniqueness on Prediction', () => {
    const indexes = PredictionModel.schema.indexes() as SchemaIndex[];
    expect(findIndex(indexes, 'matchId,userId,innings,over')?.[1].unique).toBe(true);
    expect(findIndex(indexes, 'matchId,status,innings,over')).toBeDefined();
  });

  it('declares recent-chat index on ChatMessage and unique email on User', () => {
    const chatIndexes = ChatMessageModel.schema.indexes() as SchemaIndex[];
    const userIndexes = UserModel.schema.indexes() as SchemaIndex[];
    expect(findIndex(chatIndexes, 'matchId,createdAt')).toBeDefined();
    expect(findIndex(userIndexes, 'email')?.[1].unique).toBe(true);
  });
});

describe('Demo match seed', () => {
  it('upserts demo without overwriting an existing match', async () => {
    const updateOne = vi.spyOn(MatchModel, 'updateOne').mockResolvedValue({ upsertedCount: 0 } as never);
    await seedDemoMatch();
    expect(updateOne).toHaveBeenCalledWith(
      { matchId: 'demo' },
      { $setOnInsert: DEMO_MATCH },
      { upsert: true },
    );
    updateOne.mockRestore();
  });
});
