import mongoose from 'mongoose';
import WeeklyGoal from '../models/WeeklyGoal.js';
import { logActivity } from '../utils/createActivity.js';

// @desc    Get all weekly goals for authenticated user
// @route   GET /api/goals
// @access  Private
export const getGoals = async (req, res, next) => {
  try {
    const goals = await WeeklyGoal.find({ userId: req.user._id }).sort({ createdAt: -1 });

    // Check for expired goals dynamically
    const now = new Date();
    goals.forEach(async (goal) => {
      if (goal.status !== 'Completed' && goal.weekEnd && new Date(goal.weekEnd) < now && goal.status !== 'Expired') {
        goal.status = 'Expired';
        await goal.save();
      }
    });

    return res.json({
      success: true,
      count: goals.length,
      data: goals,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new weekly goal
// @route   POST /api/goals
// @access  Private
export const createGoal = async (req, res, next) => {
  try {
    const { title, category, target, currentProgress, weekEnd } = req.body;

    if (!title || !target || !weekEnd) {
      return res.status(400).json({
        success: false,
        message: 'Goal title, target quantity, and week end date are required',
      });
    }

    const goal = await WeeklyGoal.create({
      userId: req.user._id,
      title,
      category: category || 'DSA',
      target: Number(target),
      currentProgress: Number(currentProgress) || 0,
      weekStart: new Date(),
      weekEnd: new Date(weekEnd),
      status: Number(currentProgress) >= Number(target) ? 'Completed' : 'In Progress',
    });

    await logActivity(
      req.user._id,
      'goal',
      'created',
      `Created goal: ${title}`
    );

    return res.status(201).json({
      success: true,
      message: 'Weekly goal set successfully',
      data: goal,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a weekly goal
// @route   PUT /api/goals/:id
// @access  Private
export const updateGoal = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid goal ID format',
      });
    }

    const goal = await WeeklyGoal.findOne({ _id: id, userId: req.user._id });

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: 'Weekly goal not found',
      });
    }

    const { title, category, target, currentProgress, weekEnd, status } = req.body;

    if (title) goal.title = title;
    if (category) goal.category = category;
    if (target !== undefined) goal.target = Number(target);
    if (currentProgress !== undefined) {
      goal.currentProgress = Math.min(goal.target, Number(currentProgress));
    }
    if (weekEnd) goal.weekEnd = new Date(weekEnd);

    // Update status based on progress
    const prevStatus = goal.status;
    if (status) {
      goal.status = status;
    } else if (goal.currentProgress >= goal.target) {
      goal.status = 'Completed';
    } else if (new Date(goal.weekEnd) < new Date()) {
      goal.status = 'Expired';
    } else {
      goal.status = 'In Progress';
    }

    const updatedGoal = await goal.save();

    if (updatedGoal.status === 'Completed' && prevStatus !== 'Completed') {
      await logActivity(
        req.user._id,
        'goal',
        'completed',
        `Completed goal: ${updatedGoal.title}`
      );
    }

    return res.json({
      success: true,
      message: 'Goal updated successfully',
      data: updatedGoal,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a weekly goal
// @route   DELETE /api/goals/:id
// @access  Private
export const deleteGoal = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid goal ID format',
      });
    }

    const goal = await WeeklyGoal.findOneAndDelete({ _id: id, userId: req.user._id });

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: 'Goal not found or unauthorized',
      });
    }

    return res.json({
      success: true,
      message: 'Goal deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};
