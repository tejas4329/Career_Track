import mongoose from 'mongoose';

const dsaProblemSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    catalogId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CatalogProblem',
      default: null,
      index: true,
    },
    problemName: {
      type: String,
      required: [true, 'Problem name is required'],
      trim: true,
    },
    platform: {
      type: String,
      default: 'LeetCode',
      trim: true,
    },
    problemUrl: {
      type: String,
      default: '',
      trim: true,
    },
    type: {
      type: String,
      enum: ['dsa', 'sql', 'python'],
      default: 'dsa',
    },
    topic: {
      type: String,
      required: [true, 'Topic is required'],
      trim: true,
    },
    difficulty: {
      type: String,
      required: [true, 'Difficulty level is required'],
      enum: ['Easy', 'Medium', 'Hard'],
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      enum: [
        'Solved',
        'Attempted',
        'Revisit',
        'Todo',
        'In Progress',
        'Not Started',
        'not started',
        'solved',
        'attempted',
        'revisit',
        'todo',
      ],
      default: 'Solved',
    },
    solvedDate: {
      type: Date,
      default: Date.now,
    },
    notes: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

dsaProblemSchema.index({ userId: 1, createdAt: -1 });

dsaProblemSchema.index(
  { userId: 1, catalogId: 1 },
  { unique: true, partialFilterExpression: { catalogId: { $type: 'objectId' } } }
);

const DSAProblem = mongoose.model('DSAProblem', dsaProblemSchema);
export default DSAProblem;
