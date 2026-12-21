import mongoose from 'mongoose';

const resumeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Resume title is required'],
      trim: true,
      maxlength: 120,
    },
    domain: {
      type: String,
      enum: ['mern', 'data_analyst', 'general'],
      default: 'mern',
      required: true,
    },
    storageType: {
      type: String,
      enum: ['pdf', 'link'],
      required: true,
    },
    fileUrl: {
      type: String,
      default: '',
      trim: true,
    },
    fileName: {
      type: String,
      default: '',
      trim: true,
    },
    mimeType: {
      type: String,
      default: '',
      trim: true,
    },
    fileSize: {
      type: Number,
      default: 0,
      min: 0,
    },
    fileData: {
      type: Buffer,
      select: false,
      default: null,
    },
    versionLabel: {
      type: String,
      default: 'v1',
      trim: true,
      maxlength: 40,
    },
    targetRole: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120,
    },
    tags: {
      type: [String],
      default: [],
    },
    notes: {
      type: String,
      default: '',
      maxlength: 1500,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
    latestAtsScore: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },
    lastAnalyzedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

resumeSchema.index({ userId: 1, domain: 1, isDefault: -1, updatedAt: -1 });

const Resume = mongoose.model('Resume', resumeSchema);

export default Resume;
