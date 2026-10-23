import mongoose from 'mongoose';

const interviewRoundSchema = new mongoose.Schema(
  {
    roundName: {
      type: String,
      required: [true, 'Round name is required'],
      trim: true,
    },
    date: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['Upcoming', 'Completed', 'Cancelled', 'Passed', 'Failed'],
      default: 'Upcoming',
    },
    notes: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

const applicationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    company: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
    },
    role: {
      type: String,
      required: [true, 'Job role is required'],
      trim: true,
    },
    jobUrl: {
      type: String,
      default: '',
      trim: true,
    },
    location: {
      type: String,
      default: '',
      trim: true,
    },
    dateApplied: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      required: [true, 'Application status is required'],
      enum: ['Saved', 'Applied', 'Online Assessment', 'Interview', 'Selected', 'Rejected', 'Withdrawn'],
      default: 'Applied',
    },
    notes: {
      type: String,
      default: '',
    },
    interviewRounds: {
      type: [interviewRoundSchema],
      alias: 'rounds',
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

applicationSchema.virtual('rounds').get(function () {
  return this.interviewRounds || [];
}).set(function (val) {
  this.interviewRounds = val;
});

const Application = mongoose.model('Application', applicationSchema);
export default Application;
