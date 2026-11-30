import mongoose from 'mongoose';

const catalogProblemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
    },
    slug: {
      type: String,
      required: [true, 'Slug is required'],
      trim: true,
      lowercase: true,
    },
    topic: {
      type: String,
      required: [true, 'Topic is required'],
      trim: true,
    },
    difficulty: {
      type: String,
      required: [true, 'Difficulty is required'],
      enum: ['easy', 'medium', 'hard'],
      lowercase: true,
      trim: true,
    },
    platform: {
      type: String,
      required: [true, 'Platform is required'],
      trim: true,
      default: 'LeetCode',
    },
    url: {
      type: String,
      default: '',
      trim: true,
    },
    sheet: {
      type: String,
      required: [true, 'Sheet is required'],
      trim: true,
      lowercase: true,
    },
    domain: {
      type: String,
      required: [true, 'Domain is required'],
      enum: ['mern', 'data_analyst'],
      trim: true,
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

catalogProblemSchema.index({ domain: 1, sheet: 1, topic: 1 });
catalogProblemSchema.index({ slug: 1 });
catalogProblemSchema.index({ sheet: 1, slug: 1 }, { unique: true });

const CatalogProblem = mongoose.model('CatalogProblem', catalogProblemSchema);
export default CatalogProblem;

