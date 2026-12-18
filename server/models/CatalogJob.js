import mongoose from 'mongoose';

const catalogJobSchema = new mongoose.Schema(
  {
    company: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
    },
    slug: {
      type: String,
      required: [true, 'Slug is required'],
      unique: true,
      trim: true,
      lowercase: true,
    },
    title: {
      type: String,
      required: [true, 'Job title is required'],
      trim: true,
    },
    domain: {
      type: String,
      required: [true, 'Domain is required'],
      enum: ['mern', 'data_analyst'],
      index: true,
    },
    location: {
      type: String,
      default: 'Remote / India',
      trim: true,
    },
    level: {
      type: String,
      enum: ['Intern', 'New Grad', 'Junior', 'Associate', 'Entry Level'],
      default: 'Entry Level',
      trim: true,
    },
    skills: {
      type: [String],
      default: [],
    },
    url: {
      type: String,
      default: '',
      trim: true,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
    brokenReports: {
      type: Number,
      default: 0,
      min: 0,
    },
    reportedBy: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: 'User',
      default: [],
    },
    isBroken: {
      type: Boolean,
      default: false,
    },
    lastReportedAt: {
      type: Date,
      default: null,
    },
    active: {
      type: Boolean,
      default: true,
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

catalogJobSchema.index({ domain: 1, active: 1, order: 1 });

const CatalogJob = mongoose.model('CatalogJob', catalogJobSchema);
export default CatalogJob;

