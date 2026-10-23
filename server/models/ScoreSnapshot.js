import mongoose from 'mongoose';

/**
 * Truncate a Date to midnight UTC (day precision)
 * @param {Date|string|number} inputDate
 * @returns {Date}
 */
export const normalizeDateToDay = (inputDate = new Date()) => {
  const d = new Date(inputDate);
  d.setUTCHours(0, 0, 0, 0);
  return d;
};

const scoreSnapshotSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    date: {
      type: Date,
      required: true,
    },
    score: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    breakdown: {
      dsa: {
        type: Number,
        default: 0,
      },
      projects: {
        type: Number,
        default: 0,
      },
      applications: {
        type: Number,
        default: 0,
      },
      skills: {
        type: Number,
        default: 0,
      },
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: false }
);

// Compound unique index ensuring at most one snapshot per user per day
scoreSnapshotSchema.index({ userId: 1, date: 1 }, { unique: true });

// Ensure date is always normalized to midnight UTC before save
scoreSnapshotSchema.pre('save', function (next) {
  if (this.date) {
    this.date = normalizeDateToDay(this.date);
  }
  next();
});

const ScoreSnapshot = mongoose.model('ScoreSnapshot', scoreSnapshotSchema);
export default ScoreSnapshot;
