import mongoose from 'mongoose';

const weeklyGoalSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Goal title is required'],
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: ['DSA', 'Applications', 'Skills', 'Projects', 'Learning', 'Other'],
      default: 'DSA',
    },
    target: {
      type: Number,
      required: [true, 'Target quantity is required'],
      min: [1, 'Target must be at least 1'],
    },
    currentProgress: {
      type: Number,
      default: 0,
      min: 0,
    },
    weekStart: {
      type: Date,
      default: Date.now,
    },
    weekEnd: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: ['Not Started', 'In Progress', 'Completed', 'Expired'],
      default: 'In Progress',
    },
  },
  { timestamps: true }
);

const WeeklyGoal = mongoose.model('WeeklyGoal', weeklyGoalSchema);
export default WeeklyGoal;
