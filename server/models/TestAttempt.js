import mongoose from 'mongoose';

const quizAnswerSchema = new mongoose.Schema(
  {
    questionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Question',
      required: true,
    },
    topic: {
      type: String,
      default: '',
    },
    selectedIndex: {
      type: Number,
      default: null,
    },
    textAnswer: {
      type: String,
      default: '',
    },
    selfRatedConfidence: {
      type: Number,
      min: 1,
      max: 5,
      default: null,
    },
    isCorrect: {
      type: Boolean,
      default: false,
    },
    flagged: {
      type: Boolean,
      default: false,
    },
    timeSpentSeconds: {
      type: Number,
      default: 0,
      min: 0,
    },
    answeredAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const topicBreakdownSchema = new mongoose.Schema(
  {
    topic: { type: String, required: true },
    total: { type: Number, required: true },
    correct: { type: Number, required: true },
    accuracy: { type: Number, required: true },
  },
  { _id: false }
);

const testAttemptSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['topic_quiz', 'mock_test', 'daily_five'],
      default: 'topic_quiz',
    },
    status: {
      type: String,
      enum: ['in_progress', 'submitted', 'expired'],
      default: 'in_progress',
      index: true,
    },
    config: {
      preset: { type: String, default: '' },
      questionCount: { type: Number, default: 0 },
      durationMinutes: { type: Number, default: 0 },
      topics: { type: [String], default: [] },
      difficultyMix: {
        easy: { type: Number, default: 0.3 },
        medium: { type: Number, default: 0.5 },
        hard: { type: Number, default: 0.2 },
      },
      negativeMarking: { type: Boolean, default: false },
      negativePenalty: { type: Number, default: 0.25 },
      sourceLabel: { type: String, default: '' },
    },
    deadline: {
      type: Date,
      default: null,
    },
    domain: {
      type: String,
      required: true,
      enum: ['mern', 'data_analyst'],
      index: true,
    },
    topic: {
      type: String,
      default: 'All',
      trim: true,
    },
    difficulty: {
      type: String,
      default: 'all',
      trim: true,
    },
    questionIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
      default: [],
    },
    startedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    answers: {
      type: [quizAnswerSchema],
      default: [],
    },
    score: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },
    rawScore: {
      type: Number,
      default: null,
    },
    maxScore: {
      type: Number,
      default: null,
    },
    accuracy: {
      type: Number,
      default: null,
      min: 0,
      max: 100,
    },
    timeUsedSeconds: {
      type: Number,
      default: 0,
      min: 0,
    },
    correctCount: {
      type: Number,
      default: 0,
    },
    totalQuestions: {
      type: Number,
      default: 0,
    },
    topicBreakdown: {
      type: [topicBreakdownSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

testAttemptSchema.index({ userId: 1, domain: 1, submittedAt: -1 });
testAttemptSchema.index({ userId: 1, type: 1, status: 1 });

const TestAttempt = mongoose.model('TestAttempt', testAttemptSchema);
export default TestAttempt;

