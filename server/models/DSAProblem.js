import mongoose from 'mongoose';

const dsaProblemSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    problemName: {
      type: String,
      required: [true, 'Problem name is required'],
      trim: true,
    },
    platform: {
      type: String,
      enum: ['LeetCode', 'GeeksforGeeks', 'HackerRank', 'Codeforces', 'CodeChef', 'InterviewBit', 'Other'],
      default: 'LeetCode',
    },
    problemUrl: {
      type: String,
      default: '',
      trim: true,
    },
    topic: {
      type: String,
      required: [true, 'Topic is required'],
      enum: [
        'Arrays',
        'Strings',
        'Hashing',
        'Two Pointers',
        'Sliding Window',
        'Binary Search',
        'Linked List',
        'Stack',
        'Queue',
        'Trees',
        'Graphs',
        'DP',
        'Greedy',
        'Backtracking',
        'Other',
      ],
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

const DSAProblem = mongoose.model('DSAProblem', dsaProblemSchema);
export default DSAProblem;
