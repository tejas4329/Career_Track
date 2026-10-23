import mongoose from 'mongoose';
import WeeklyGoal from '../models/WeeklyGoal.js';
import DSAProblem from '../models/DSAProblem.js';
import Application from '../models/Application.js';
import Project from '../models/Project.js';
import { logActivity } from '../utils/createActivity.js';
import { calculateGoalProgress, getGoalDateRange } from '../services/goalProgressService.js';

// @desc    Get all weekly goals for authenticated user
// @route   GET /api/goals
// @access  Private
export const getGoals = async (req, res, next) => {
  try {
    const userId = req.user._id;

    // Fetch goals and real activity records in parallel for auto progress calculation
    const [goals, dsaProblems, applications, projects] = await Promise.all([
      WeeklyGoal.find({ userId }).sort({ createdAt: -1 }),
      DSAProblem.find({ userId }),
      Application.find({ userId }),
      Project.find({ userId }),
    ]);

    const now = new Date();
    const updatedGoals = [];

    for (const goal of goals) {
      const goalObj = goal.toObject({ virtuals: true });
      const { end } = getGoalDateRange(goal);

      if (goal.metric && goal.metric !== 'custom') {
        // Compute progress on read without persisting
        const computedProgress = calculateGoalProgress(goal, { dsaProblems, applications, projects });
        goalObj.currentProgress = computedProgress;

        if (computedProgress >= goal.target) {
          goalObj.status = 'Completed';
          // When an auto goal reaches its target, log an Activity entry once (use completedAt to avoid duplicates)
          if (!goal.completedAt) {
            goal.completedAt = new Date();
            goal.status = 'Completed';
            await goal.save();

            await logActivity(
              userId,
              'goal',
              'completed',
              `Completed goal: ${goal.title}`
            );
          }
        } else if (end < now) {
          goalObj.status = 'Expired';
          if (goal.status !== 'Expired') {
            goal.status = 'Expired';
            await goal.save();
          }
        } else {
          goalObj.status = 'In Progress';
        }
      } else {
        // Manual custom goal check for expiration
        if (goal.status !== 'Completed' && end < now && goal.status !== 'Expired') {
          goal.status = 'Expired';
          goalObj.status = 'Expired';
          await goal.save();
        }
      }

      updatedGoals.push(goalObj);
    }

    return res.json({
      success: true,
      count: updatedGoals.length,
      data: updatedGoals,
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
    const {
      title,
      category,
      target,
      currentProgress,
      weekStart,
      weekEnd,
      startDate,
      endDate,
      metric,
    } = req.body;

    const finalEnd = endDate || weekEnd;

    if (!title || !target || !finalEnd) {
      return res.status(400).json({
        success: false,
        message: 'Goal title, target quantity, and deadline are required',
      });
    }

    const finalStart = startDate || weekStart || new Date();
    const chosenMetric = metric || 'custom';

    const goal = await WeeklyGoal.create({
      userId: req.user._id,
      title,
      category: category || 'DSA',
      metric: chosenMetric,
      target: Number(target),
      currentProgress: chosenMetric === 'custom' ? Number(currentProgress) || 0 : 0,
      startDate: new Date(finalStart),
      endDate: new Date(finalEnd),
      weekStart: new Date(finalStart),
      weekEnd: new Date(finalEnd),
      status: Number(currentProgress) >= Number(target) ? 'Completed' : 'In Progress',
      completedAt: null,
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

    const {
      title,
      category,
      target,
      currentProgress,
      weekEnd,
      endDate,
      metric,
      status,
    } = req.body;

    if (title) goal.title = title;
    if (category) goal.category = category;
    if (metric) goal.metric = metric;
    if (target !== undefined) goal.target = Number(target);
    if (currentProgress !== undefined) {
      goal.currentProgress = Math.min(goal.target, Number(currentProgress));
    }
    const finalEnd = endDate || weekEnd;
    if (finalEnd) {
      goal.endDate = new Date(finalEnd);
      goal.weekEnd = new Date(finalEnd);
    }

    // Update status based on progress
    const prevStatus = goal.status;
    if (status) {
      goal.status = status;
    } else if (goal.currentProgress >= goal.target) {
      goal.status = 'Completed';
    } else if (new Date(goal.endDate || goal.weekEnd) < new Date()) {
      goal.status = 'Expired';
    } else {
      goal.status = 'In Progress';
    }

    const updatedGoal = await goal.save();

    if (updatedGoal.status === 'Completed' && prevStatus !== 'Completed') {
      if (!updatedGoal.completedAt) {
        updatedGoal.completedAt = new Date();
        await updatedGoal.save();
      }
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

// @desc    Repeat a finished goal for next week
// @route   POST /api/goals/:id/repeat
// @access  Private
export const repeatGoal = async (req, res, next) => {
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
        message: 'Goal not found or unauthorized',
      });
    }

    const prevEnd = new Date(goal.endDate || goal.weekEnd || Date.now());
    let nextStart = prevEnd;
    // If previous end is already in the past, start today
    if (prevEnd < new Date()) {
      nextStart = new Date();
    }
    const nextEnd = new Date(nextStart.getTime() + 7 * 86400000);

    const newGoal = await WeeklyGoal.create({
      userId: req.user._id,
      title: goal.title,
      category: goal.category,
      metric: goal.metric || 'custom',
      target: goal.target,
      currentProgress: 0,
      startDate: nextStart,
      endDate: nextEnd,
      weekStart: nextStart,
      weekEnd: nextEnd,
      status: 'In Progress',
      completedAt: null,
    });

    await logActivity(
      req.user._id,
      'goal',
      'created',
      `Repeated goal for next week: ${newGoal.title}`
    );

    return res.status(201).json({
      success: true,
      message: 'Goal repeated for next week sprint',
      data: newGoal,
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
