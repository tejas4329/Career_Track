import mongoose from 'mongoose';
import WeeklyGoal from '../models/WeeklyGoal.js';
import GoalTemplate from '../models/GoalTemplate.js';
import DSAProblem from '../models/DSAProblem.js';
import Application from '../models/Application.js';
import Project from '../models/Project.js';
import User from '../models/User.js';
import TestAttempt from '../models/TestAttempt.js';
import QuestionProgress from '../models/QuestionProgress.js';
import { logActivity } from '../utils/createActivity.js';
import { calculateGoalProgress, getGoalDateRange } from '../services/goalProgressService.js';
import {
  acceptWeeklyPlanForUser,
  computeWeeklySummary,
  generateWeeklyPlan,
} from '../services/goalPlanService.js';
import { USER_RESOURCE_LIMITS, checkUserResourceLimit } from '../config/limits.js';

// @desc    Get all weekly goals for authenticated user
// @route   GET /api/goals
// @access  Private
export const getGoals = async (req, res, next) => {
  try {
    const userId = req.user._id;

    // Fetch goals and real activity records in parallel for auto progress calculation
    const [goals, dsaProblems, applications, projects, testAttempts, questionProgress] = await Promise.all([
      WeeklyGoal.find({ userId }).sort({ createdAt: -1 }),
      DSAProblem.find({ userId }),
      Application.find({ userId }),
      Project.find({ userId }),
      TestAttempt.find({ userId }).lean(),
      QuestionProgress.find({ userId }).lean(),
    ]);

    const now = new Date();
    const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const updatedGoals = [];

    for (const goal of goals) {
      const goalObj = goal.toObject({ virtuals: true });
      if (!goalObj.kind) {
        goalObj.kind = goalObj.metric && goalObj.metric !== 'custom' ? 'auto' : 'custom';
      }
      const { end } = getGoalDateRange(goal);
      const endTs = end ? Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()) : null;

      if (goal.metric && goal.metric !== 'custom') {
        // Compute progress on read without persisting
        const computedProgress = calculateGoalProgress(goal, {
          dsaProblems,
          applications,
          projects,
          testAttempts,
          questionProgress,
        });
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
        } else if (endTs !== null && endTs < todayStart) {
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
        if (goal.status !== 'Completed' && endTs !== null && endTs < todayStart && goal.status !== 'Expired') {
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

    const limitErr = await checkUserResourceLimit(
      WeeklyGoal,
      req.user._id,
      USER_RESOURCE_LIMITS.goals,
      'weekly goals'
    );
    if (limitErr) {
      return res.status(limitErr.status).json({ success: false, message: limitErr.message });
    }

    const finalStart = startDate || weekStart || new Date();
    const chosenMetric = metric || 'custom';
    const chosenKind =
      req.body.kind && ['auto', 'task', 'custom'].includes(req.body.kind)
        ? req.body.kind
        : chosenMetric === 'custom'
        ? 'custom'
        : 'auto';

    const goal = await WeeklyGoal.create({
      userId: req.user._id,
      title,
      description: req.body.description || '',
      category: category || 'DSA',
      kind: chosenKind,
      metric: chosenMetric,
      topic: req.body.topic || '',
      templateKey: req.body.templateKey || null,
      estimatedMinutes: Number(req.body.estimatedMinutes) || 0,
      focusSkills: Array.isArray(req.body.focusSkills) ? req.body.focusSkills : [],
      target: Number(target),
      currentProgress: chosenMetric === 'custom' ? Number(currentProgress) || 0 : 0,
      startDate: new Date(finalStart),
      endDate: new Date(finalEnd),
      weekStart: new Date(finalStart),
      weekEnd: new Date(finalEnd),
      status: Number(currentProgress) >= Number(target) ? 'Completed' : 'In Progress',
      completedAt: Number(currentProgress) >= Number(target) ? new Date() : null,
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
      proofUrl,
      description,
      topic,
    } = req.body;

    if (title) goal.title = title;
    if (description !== undefined) goal.description = description;
    if (topic !== undefined) goal.topic = topic;
    if (proofUrl !== undefined) goal.proofUrl = String(proofUrl).trim();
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

    const limitErr = await checkUserResourceLimit(
      WeeklyGoal,
      req.user._id,
      USER_RESOURCE_LIMITS.goals,
      'weekly goals'
    );
    if (limitErr) {
      return res.status(limitErr.status).json({ success: false, message: limitErr.message });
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
      templateKey: goal.templateKey || null,
      kind: goal.kind || (goal.metric && goal.metric !== 'custom' ? 'auto' : 'custom'),
      title: goal.title,
      description: goal.description || '',
      category: goal.category,
      metric: goal.metric || 'custom',
      topic: goal.topic || '',
      target: goal.target,
      currentProgress: 0,
      startDate: nextStart,
      endDate: nextEnd,
      weekStart: nextStart,
      weekEnd: nextEnd,
      status: 'In Progress',
      completedAt: null,
      carriedOver: false,
      estimatedMinutes: goal.estimatedMinutes || 0,
      focusSkills: goal.focusSkills || [],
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

// @desc    Get suggested weekly plan for the authenticated user's domain
// @route   GET /api/goals/plan?week=current|next
// @access  Private
export const getGoalPlan = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const weekParam = typeof req.query.week === 'string' ? req.query.week : 'current';

    const [user, templates, existingGoals, dsaProblems, applications, projects] =
      await Promise.all([
        User.findById(userId).select('-password').lean(),
        GoalTemplate.find({ active: true }).lean(),
        WeeklyGoal.find({ userId }).lean(),
        DSAProblem.find({ userId }).lean(),
        Application.find({ userId }).lean(),
        Project.find({ userId }).lean(),
      ]);

    const plan = generateWeeklyPlan({
      user: user || req.user,
      templates,
      existingGoals,
      dsaProblems,
      applications,
      projects,
      week: weekParam,
    });

    return res.json({
      success: true,
      data: plan,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Accept selected plan items into weekly goals (idempotent)
// @route   POST /api/goals/plan/accept
// @access  Private
export const acceptGoalPlan = async (req, res, next) => {
  try {
    const limitErr = await checkUserResourceLimit(
      WeeklyGoal,
      req.user._id,
      USER_RESOURCE_LIMITS.goals,
      'weekly goals'
    );
    if (limitErr) {
      return res.status(limitErr.status).json({ success: false, message: limitErr.message });
    }

    const { items, templateKeys, targets, week } = req.body || {};
    const userDomain =
      req.user.domain ||
      (req.user.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern');

    const result = await acceptWeeklyPlanForUser(req.user._id, {
      items,
      templateKeys,
      targets,
      week: week || 'current',
      userDomain,
    });

    return res.status(result.createdCount > 0 ? 201 : 200).json({
      success: true,
      createdCount: result.createdCount,
      skippedCount: result.skippedCount,
      message:
        result.createdCount > 0
          ? `Added ${result.createdCount} goal(s) to your weekly plan`
          : 'Selected goals are already in this week',
      data: result.goals,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark a task goal complete (with optional proofUrl) and log activity
// @route   POST /api/goals/:id/complete
// @access  Private
export const completeTaskGoal = async (req, res, next) => {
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

    const { proofUrl, completed = true } = req.body || {};
    const wasCompleted = goal.status === 'Completed';

    if (proofUrl !== undefined) {
      goal.proofUrl = String(proofUrl).trim();
    }

    if (completed) {
      goal.status = 'Completed';
      goal.currentProgress = goal.target;
      goal.completedAt = goal.completedAt || new Date();
    } else {
      goal.status = 'In Progress';
      goal.currentProgress = 0;
      goal.completedAt = null;
    }

    const saved = await goal.save();

    if (completed && !wasCompleted) {
      await logActivity(
        req.user._id,
        'goal',
        'completed',
        `Completed task: ${saved.title}`
      );
    }

    return res.json({
      success: true,
      message: completed ? 'Task marked as completed' : 'Task reopened',
      data: saved,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Browse goal templates filtered by domain, level, skill, or kind
// @route   GET /api/goals/templates?domain=&level=&skill=&kind=
// @access  Private
export const getGoalTemplates = async (req, res, next) => {
  try {
    const requestedDomain =
      typeof req.query.domain === 'string' ? req.query.domain.trim() : '';
    const defaultDomain =
      req.user.domain ||
      (req.user.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern');

    const query = { active: true };
    if (requestedDomain !== 'all') {
      query.domain = requestedDomain || defaultDomain;
    }

    if (typeof req.query.level === 'string' && req.query.level.trim()) {
      query.level = req.query.level.trim().toLowerCase();
    }
    if (typeof req.query.kind === 'string' && req.query.kind.trim()) {
      query.kind = req.query.kind.trim().toLowerCase();
    }
    if (typeof req.query.skill === 'string' && req.query.skill.trim()) {
      query.focusSkills = req.query.skill.trim();
    }

    const templates = await GoalTemplate.find(query)
      .sort({ domain: 1, kind: 1, priority: 1, title: 1 })
      .lean();

    return res.json({
      success: true,
      domain: requestedDomain || defaultDomain,
      count: templates.length,
      data: templates,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get weekly completion summary (completed vs total)
// @route   GET /api/goals/summary?week=current|last|next|YYYY-MM-DD
// @access  Private
export const getGoalSummary = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const weekParam = typeof req.query.week === 'string' ? req.query.week : 'current';

    const [goals, dsaProblems, applications, projects, testAttempts, questionProgress] = await Promise.all([
      WeeklyGoal.find({ userId }).lean(),
      DSAProblem.find({ userId }).lean(),
      Application.find({ userId }).lean(),
      Project.find({ userId }).lean(),
      TestAttempt.find({ userId }).lean(),
      QuestionProgress.find({ userId }).lean(),
    ]);

    const summary = computeWeeklySummary(goals, {
      dsaProblems,
      applications,
      projects,
      testAttempts,
      questionProgress,
      week: weekParam,
    });

    return res.json({
      success: true,
      data: summary,
    });
  } catch (error) {
    next(error);
  }
};
