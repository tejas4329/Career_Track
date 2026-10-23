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
    metric: {
      type: String,
      enum: [
        'problems_solved',
        'applications_added',
        'projects_completed',
        'rounds_completed',
        'custom',
      ],
      default: 'custom',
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
    startDate: {
      type: Date,
      default: Date.now,
    },
    endDate: {
      type: Date,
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
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

// Keep startDate/weekStart and endDate/weekEnd in sync
weeklyGoalSchema.pre('save', function (next) {
  if (!this.startDate && this.weekStart) this.startDate = this.weekStart;
  if (!this.weekStart && this.startDate) this.weekStart = this.startDate;
  if (!this.endDate && this.weekEnd) this.endDate = this.weekEnd;
  if (!this.weekEnd && this.endDate) this.weekEnd = this.endDate;
  next();
});

const WeeklyGoal = mongoose.model('WeeklyGoal', weeklyGoalSchema);
export default WeeklyGoal;
