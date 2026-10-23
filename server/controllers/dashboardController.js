import User from '../models/User.js';
import DSAProblem from '../models/DSAProblem.js';
import Project from '../models/Project.js';
import Application from '../models/Application.js';
import WeeklyGoal from '../models/WeeklyGoal.js';

import { calculateReadiness } from '../services/readinessCalculator.js';
import { generateSuggestions } from '../services/suggestionEngine.js';
import { calculateGoalProgress, getGoalDateRange } from '../services/goalProgressService.js';
import { takeSnapshotForUser, getScoreHistory, calculateWeeklyChange } from '../services/snapshotService.js';

// @desc    Get aggregated dashboard data for authenticated user
// @route   GET /api/dashboard
// @access  Private
export const getDashboardData = async (req, res, next) => {
  try {
    const userId = req.user._id;

    // Fetch user records in parallel
    const [user, dsaProblems, projects, applications, weeklyGoals] = await Promise.all([
      User.findById(userId).select('-password'),
      DSAProblem.find({ userId }).sort({ createdAt: -1 }),
      Project.find({ userId }).sort({ createdAt: -1 }),
      Application.find({ userId }).sort({ dateApplied: -1 }),
      WeeklyGoal.find({ userId }).sort({ createdAt: -1 }),
    ]);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Process weekly goals with computed progress on read
    const now = new Date();
    const processedWeeklyGoals = weeklyGoals.map((g) => {
      const gObj = g.toObject({ virtuals: true });
      if (g.metric && g.metric !== 'custom') {
        const prog = calculateGoalProgress(g, { dsaProblems, applications, projects });
        gObj.currentProgress = prog;
        const { end } = getGoalDateRange(g);
        if (prog >= g.target) {
          gObj.status = 'Completed';
        } else if (end < now) {
          gObj.status = 'Expired';
        } else {
          gObj.status = 'In Progress';
        }
      }
      return gObj;
    });

    // 1. Calculate Readiness & Skill Gaps
    const readiness = calculateReadiness(user, projects, dsaProblems, applications);

    // Save snapshot if today's snapshot does not exist yet (upsert)
    await takeSnapshotForUser(userId, { user, projects, dsaProblems, applications, readiness });
    const recentSnapshots = await getScoreHistory(userId, 8);
    const weeklyChange = calculateWeeklyChange(recentSnapshots);

    // 2. Generate Suggestions
    const suggestions = generateSuggestions(user, dsaProblems, projects, applications, processedWeeklyGoals, readiness);

    // 3. Aggregate Upcoming Interview Rounds from Applications
    const upcomingInterviews = [];
    applications.forEach((appItem) => {
      const rounds = appItem.rounds || appItem.interviewRounds || [];
      if (rounds.length > 0) {
        rounds.forEach((round) => {
          if (round.status === 'Upcoming') {
            upcomingInterviews.push({
              applicationId: appItem._id,
              company: appItem.company,
              role: appItem.role,
              roundId: round._id,
              roundName: round.roundName,
              date: round.date,
              notes: round.notes,
            });
          }
        });
      }
    });

    // Sort upcoming interviews by date ascending
    upcomingInterviews.sort((a, b) => new Date(a.date) - new Date(b.date));

    // 4. DSA Stats & Weak Topics
    const dsaSolvedCount = dsaProblems.filter((p) => p.status === 'Solved').length;
    const topicCounts = {};
    dsaProblems.forEach((p) => {
      if (p.topic) {
        topicCounts[p.topic] = (topicCounts[p.topic] || 0) + (p.status === 'Solved' ? 1 : 0);
      }
    });

    // Identify weak topics (topics with < 2 solved problems)
    const weakDsaTopics = Object.entries(topicCounts)
      .filter(([topic, count]) => count < 2)
      .map(([topic, count]) => ({ topic, count }));

    // 5. Project Summary
    const projectSummary = {
      total: projects.length,
      completed: projects.filter((p) => p.status === 'Completed').length,
      inProgress: projects.filter((p) => p.status === 'In Progress').length,
      planning: projects.filter((p) => p.status === 'Planning').length,
    };

    // 6. Application Summary
    const applicationSummary = {
      total: applications.length,
      applied: applications.filter((a) => a.status === 'Applied').length,
      onlineAssessment: applications.filter((a) => a.status === 'Online Assessment').length,
      interview: applications.filter((a) => a.status === 'Interview').length,
      selected: applications.filter((a) => a.status === 'Selected').length,
      rejected: applications.filter((a) => a.status === 'Rejected').length,
    };

    return res.json({
      success: true,
      data: {
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          targetRole: user.targetRole,
          bio: user.bio,
          githubUrl: user.githubUrl,
          linkedinUrl: user.linkedinUrl,
          resumeUrl: user.resumeUrl,
          targets: user.targets,
        },
        readiness,
        suggestions,
        upcomingInterviews: upcomingInterviews.slice(0, 5), // top 5
        dsaSummary: {
          total: dsaProblems.length,
          solved: dsaSolvedCount,
          target: user.targets?.dsaProblems || 150,
          easy: dsaProblems.filter((p) => p.status === 'Solved' && p.difficulty === 'Easy').length,
          medium: dsaProblems.filter((p) => p.status === 'Solved' && p.difficulty === 'Medium').length,
          hard: dsaProblems.filter((p) => p.status === 'Solved' && p.difficulty === 'Hard').length,
          weakTopics: weakDsaTopics.slice(0, 5),
        },
        projectSummary,
        applicationSummary,
        weeklyGoals: processedWeeklyGoals,
        readinessHistory: recentSnapshots,
        readinessWeeklyChange: weeklyChange,
      },
    });
  } catch (error) {
    next(error);
  }
};
