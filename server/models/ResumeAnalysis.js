import mongoose from 'mongoose';

const qualityCheckSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    passed: { type: Boolean, required: true },
    detail: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const resumeAnalysisSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    resumeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resume',
      required: true,
      index: true,
    },
    resumeTitle: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    domain: {
      type: String,
      enum: ['mern', 'data_analyst', 'general'],
      default: 'mern',
      required: true,
    },
    jobTitle: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120,
    },
    jobDescriptionSnippet: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    extractionMode: {
      type: String,
      enum: ['pdf_text', 'metadata_only'],
      default: 'metadata_only',
    },
    keywordSource: {
      type: String,
      enum: ['job_description', 'domain_benchmark'],
      default: 'domain_benchmark',
    },
    overallScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    keywordScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    qualityScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    impactScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    matchedKeywords: {
      type: [String],
      default: [],
    },
    missingKeywords: {
      type: [String],
      default: [],
    },
    qualityChecks: {
      type: [qualityCheckSchema],
      default: [],
    },
    suggestions: {
      type: [String],
      default: [],
    },
    analyzedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

resumeAnalysisSchema.index({ userId: 1, analyzedAt: -1 });
resumeAnalysisSchema.index({ userId: 1, resumeId: 1, analyzedAt: -1 });

const ResumeAnalysis = mongoose.model('ResumeAnalysis', resumeAnalysisSchema);

export default ResumeAnalysis;
