import mongoose from 'mongoose';

const goalTemplateSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: [true, 'Template key is required'],
      unique: true,
      trim: true,
      lowercase: true,
    },
    domain: {
      type: String,
      required: [true, 'Domain is required'],
      trim: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Template title is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    kind: {
      type: String,
      required: [true, 'Template kind is required'],
      enum: ['auto', 'task'],
    },
    metric: {
      type: String,
      enum: [
        'problems_solved',
        'applications_added',
        'rounds_completed',
        'sheet_topic_solved',
        'projects_completed',
        'mock_tests_completed',
        'questions_answered',
        null,
      ],
      default: null,
    },
    target: {
      type: Number,
      default: 1,
      min: 1,
    },
    minTarget: {
      type: Number,
      default: 1,
      min: 1,
    },
    maxTarget: {
      type: Number,
      default: 50,
      min: 1,
    },
    topic: {
      type: String,
      default: '',
      trim: true,
    },
    level: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced', 'all'],
      default: 'beginner',
      lowercase: true,
    },
    focusSkills: {
      type: [String],
      default: [],
    },
    priority: {
      type: String,
      enum: ['high', 'medium', 'low'],
      default: 'medium',
      lowercase: true,
    },
    estimatedMinutes: {
      type: Number,
      default: 30,
      min: 0,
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

goalTemplateSchema.index({ domain: 1, active: 1 });

const GoalTemplate = mongoose.model('GoalTemplate', goalTemplateSchema);
export default GoalTemplate;

