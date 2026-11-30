import mongoose from 'mongoose';

const liveJobSchema = new mongoose.Schema(
  {
    externalId: {
      type: String,
      required: [true, 'External ID is required'],
      trim: true,
    },
    source: {
      type: String,
      required: [true, 'Source provider is required'],
      enum: ['greenhouse', 'lever', 'adzuna'],
      lowercase: true,
      trim: true,
    },
    company: {
      type: String,
      required: [true, 'Company is required'],
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
    },
    location: {
      type: String,
      default: '',
      trim: true,
    },
    url: {
      type: String,
      required: [true, 'URL is required'],
      trim: true,
    },
    postedAt: {
      type: Date,
      default: null,
    },
    domain: {
      type: String,
      required: [true, 'Domain is required'],
      enum: ['mern', 'data_analyst'],
      index: true,
    },
    domains: {
      type: [String],
      default: [],
      index: true,
    },
    fetchedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Unique per provider + externalId
liveJobSchema.index({ source: 1, externalId: 1 }, { unique: true });

// Expire cached live jobs automatically after 48 hours
liveJobSchema.index({ fetchedAt: 1 }, { expireAfterSeconds: 48 * 60 * 60 });

// Fast lookup of newest cached items per domain
liveJobSchema.index({ domain: 1, fetchedAt: -1 });

const LiveJob = mongoose.model('LiveJob', liveJobSchema);
export default LiveJob;

