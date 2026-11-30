import mongoose from 'mongoose';

const questionProgressSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    questionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Question',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['not_started', 'practiced', 'mastered', 'needs revision'],
      default: 'not_started',
    },
    bookmarked: {
      type: Boolean,
      default: false,
    },
    confidence: {
      type: Number,
      min: 1,
      max: 5,
      default: null,
    },
    lastAttemptAt: {
      type: Date,
      default: null,
    },
    nextReviewDate: {
      type: Date,
      default: null,
      index: true,
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    correctCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

questionProgressSchema.index({ userId: 1, questionId: 1 }, { unique: true });

const QuestionProgress = mongoose.model('QuestionProgress', questionProgressSchema);
export default QuestionProgress;

