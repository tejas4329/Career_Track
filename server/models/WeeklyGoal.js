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
        'sheet_topic_solved',
        'mock_tests_completed',
        'questions_answered',
        'custom',
      ],
      default: 'custom',
    },
    templateKey: {
      type: String,
      default: null,
      trim: true,
      index: true,
    },
    kind: {
      type: String,
      enum: ['auto', 'task', 'custom'],
      default: 'custom',
    },
    topic: {
      type: String,
      default: '',
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    proofUrl: {
      type: String,
      default: '',
      trim: true,
    },
    carriedOver: {
      type: Boolean,
      default: false,
    },
    estimatedMinutes: {
      type: Number,
      default: 0,
      min: 0,
    },
    focusSkills: {
      type: [String],
      default: [],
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

weeklyGoalSchema.index(
  { userId: 1, templateKey: 1, weekStart: 1 },
  { unique: true, partialFilterExpression: { templateKey: { $type: 'string' } } }
);
weeklyGoalSchema.index({ userId: 1, createdAt: -1 });

const WeeklyGoal = mongoose.model('WeeklyGoal', weeklyGoalSchema);
export default WeeklyGoal;
