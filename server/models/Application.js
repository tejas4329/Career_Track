import mongoose from 'mongoose';

const interviewRoundSchema = new mongoose.Schema(
  {
    roundName: {
      type: String,
      required: [true, 'Round name is required'],
      trim: true,
    },
    roundType: {
      type: String,
      enum: ['Technical', 'OA', 'System Design', 'HR', 'Behavioral', 'Other'],
      default: 'Technical',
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
    source: {
      type: String,
      enum: ['manual', 'catalog', 'live'],
      default: 'manual',
    },
    catalogJobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CatalogJob',
      default: null,
      index: true,
    },
    liveJobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LiveJob',
      default: null,
      index: true,
    },
    externalJobKey: {
      type: String,
      default: null,
      trim: true,
    },
    notes: {
      type: String,
      default: '',
    },
    resumeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resume',
      default: null,
      index: true,
    },
    resumeTitle: {
      type: String,
      default: '',
      trim: true,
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

applicationSchema.index({ userId: 1, createdAt: -1 });

applicationSchema.index(
  { userId: 1, catalogJobId: 1 },
  { unique: true, partialFilterExpression: { catalogJobId: { $type: 'objectId' } } }
);

applicationSchema.index(
  { userId: 1, externalJobKey: 1 },
  { unique: true, partialFilterExpression: { externalJobKey: { $type: 'string' } } }
);

const Application = mongoose.model('Application', applicationSchema);
export default Application;
