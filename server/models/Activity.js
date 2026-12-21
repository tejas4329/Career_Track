import mongoose from 'mongoose';

const activitySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      required: true,
      enum: ['problem', 'project', 'application', 'goal', 'skill', 'profile', 'round', 'quiz', 'resume'],
    },
    action: {
      type: String,
      required: true,
      enum: ['created', 'updated', 'completed', 'deleted'],
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: false }
);

// Fast lookup of recent activities per user
activitySchema.index({ userId: 1, createdAt: -1 });

// 90-day MongoDB TTL index (90 * 24 * 60 * 60 = 7776000 seconds)
activitySchema.index({ createdAt: 1 }, { expireAfterSeconds: 7776000 });

const Activity = mongoose.model('Activity', activitySchema);
export default Activity;
