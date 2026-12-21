import User from '../models/User.js';
import DSAProblem from '../models/DSAProblem.js';
import Project from '../models/Project.js';
import Application from '../models/Application.js';
import WeeklyGoal from '../models/WeeklyGoal.js';
import Activity from '../models/Activity.js';
import ScoreSnapshot from '../models/ScoreSnapshot.js';
import QuestionProgress from '../models/QuestionProgress.js';
import TestAttempt from '../models/TestAttempt.js';
import Resume from '../models/Resume.js';
import ResumeAnalysis from '../models/ResumeAnalysis.js';
import { isDemoEmail } from '../config/limits.js';
import asyncHandler from '../utils/asyncHandler.js';

// @desc    Export all authenticated user's data as JSON
// @route   GET /api/me/export
// @access  Private
export const exportMyData = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const [
    user,
    dsaProblems,
    projects,
    applications,
    weeklyGoals,
    activities,
    scoreSnapshots,
    questionProgress,
    testAttempts,
    resumes,
    resumeAnalyses,
  ] = await Promise.all([
    User.findById(userId).select('-password').lean(),
    DSAProblem.find({ userId }).sort({ createdAt: -1 }).lean(),
    Project.find({ userId }).sort({ createdAt: -1 }).lean(),
    Application.find({ userId }).sort({ createdAt: -1 }).lean(),
    WeeklyGoal.find({ userId }).sort({ createdAt: -1 }).lean(),
    Activity.find({ userId }).sort({ createdAt: -1 }).lean(),
    ScoreSnapshot.find({ userId }).sort({ date: 1 }).lean(),
    QuestionProgress.find({ userId }).lean(),
    TestAttempt.find({ userId }).sort({ startedAt: -1 }).lean(),
    Resume.find({ userId }).select('-fileData').sort({ isDefault: -1, updatedAt: -1 }).lean(),
    ResumeAnalysis.find({ userId }).sort({ analyzedAt: -1 }).lean(),
  ]);

  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }

  res.setHeader('Content-Disposition', 'attachment; filename="careertrack-export.json"');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  return res.json({
    success: true,
    exportedAt: new Date().toISOString(),
    data: {
      user,
      dsaProblems,
      projects,
      applications,
      weeklyGoals,
      activities,
      scoreSnapshots,
      questionProgress,
      testAttempts,
      resumes,
      resumeAnalyses,
    },
  });
});

// @desc    Permanently delete authenticated user's account and all associated data
// @route   DELETE /api/me
// @access  Private
export const deleteMyAccount = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { password } = req.body;

  const user = await User.findById(userId);
  if (!user) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }

  if (isDemoEmail(user.email)) {
    return res.status(403).json({
      success: false,
      message: 'Demo accounts cannot be deleted.',
    });
  }

  const isMatch = await user.matchPassword(password);
  if (!isMatch) {
    return res.status(401).json({
      success: false,
      message: 'Incorrect password confirmation.',
    });
  }

  await Promise.all([
    DSAProblem.deleteMany({ userId }),
    Project.deleteMany({ userId }),
    Application.deleteMany({ userId }),
    WeeklyGoal.deleteMany({ userId }),
    Activity.deleteMany({ userId }),
    ScoreSnapshot.deleteMany({ userId }),
    QuestionProgress.deleteMany({ userId }),
    TestAttempt.deleteMany({ userId }),
    Resume.deleteMany({ userId }),
    ResumeAnalysis.deleteMany({ userId }),
  ]);

  await User.deleteOne({ _id: userId });

  const isProd = process.env.NODE_ENV === 'production';
  res.cookie('token', '', {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    expires: new Date(0),
  });

  return res.json({
    success: true,
    message: 'Your account and all associated data have been permanently deleted.',
  });
});

