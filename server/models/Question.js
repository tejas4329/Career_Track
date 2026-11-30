import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: [true, 'Question key is required'],
      unique: true,
      trim: true,
      lowercase: true,
    },
    domain: {
      type: String,
      required: [true, 'Domain is required'],
      enum: ['mern', 'data_analyst'],
      index: true,
    },
    topic: {
      type: String,
      required: [true, 'Topic is required'],
      trim: true,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium',
      lowercase: true,
      trim: true,
    },
    type: {
      type: String,
      required: [true, 'Question type is required'],
      enum: ['mcq', 'explain'],
      lowercase: true,
    },
    prompt: {
      type: String,
      required: [true, 'Prompt is required'],
      trim: true,
    },
    options: {
      type: [String],
      default: [],
    },
    correctIndex: {
      type: Number,
      default: null,
    },
    modelAnswer: {
      type: String,
      default: '',
      trim: true,
    },
    explanation: {
      type: String,
      default: '',
      trim: true,
    },
    tags: {
      type: [String],
      default: [],
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

questionSchema.index({ domain: 1, topic: 1, difficulty: 1 });

const Question = mongoose.model('Question', questionSchema);
export default Question;

