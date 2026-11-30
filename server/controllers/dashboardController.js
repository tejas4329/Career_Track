import User from '../models/User.js';
import DSAProblem from '../models/DSAProblem.js';
import Project from '../models/Project.js';
import Application from '../models/Application.js';
import WeeklyGoal from '../models/WeeklyGoal.js';
import TestAttempt from '../models/TestAttempt.js';
import QuestionProgress from '../models/QuestionProgress.js';

import { calculateReadiness } from '../services/readinessCalculator.js';
import { getCatalogReadinessContext } from '../services/catalogService.js';
import { generateSuggestions } from '../services/suggestionEngine.js';
import { calculateGoalProgress, getGoalDateRange } from '../services/goalProgressService.js';
import { takeSnapshotForUser, getScoreHistory, calculateWeeklyChange } from '../services/snapshotService.js';
import { fetchUserInterviewSummary } from '../services/interviewService.js';
import { getDomain } from '../config/domains.js';

// @desc    Get aggregated dashboard data for authenticated user
// @route   GET /api/dashboard
// @access  Private
export const getDashboardData = async (req, res, next) => {
  try {
    const userId = req.user._id;

    // Fetch user records in parallel
    const [user, dsaProblems, projects, applications, weeklyGoals, testAttempts, questionProgress] = await Promise.all([
      User.findById(userId).select('-password'),
      DSAProblem.find({ userId }).sort({ createdAt: -1 }),
      Project.find({ userId }).sort({ createdAt: -1 }),
      Application.find({ userId }).sort({ dateApplied: -1 }),
      WeeklyGoal.find({ userId }).sort({ createdAt: -1 }),
      TestAttempt.find({ userId }).lean(),
      QuestionProgress.find({ userId }).lean(),
    ]);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const domainKey = user.domain || (user.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern');
    const domain = getDomain(domainKey);
    const [catalogContext, interviewSummary] = await Promise.all([
      getCatalogReadinessContext(domainKey),
      fetchUserInterviewSummary(userId, domainKey),
    ]);

    // Process weekly goals with computed progress on read
    const now = new Date();
    const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const processedWeeklyGoals = weeklyGoals.map((g) => {
      const gObj = g.toObject({ virtuals: true });
      if (!gObj.kind) {
        gObj.kind = gObj.metric && gObj.metric !== 'custom' ? 'auto' : 'custom';
      }
      const { end } = getGoalDateRange(g);
      const endTs = end ? Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()) : null;
      if (g.metric && g.metric !== 'custom') {
        gObj.currentProgress = calculateGoalProgress(g, {
          dsaProblems,
          applications,
          projects,
          testAttempts,
          questionProgress,
        });
      }
      const prog = gObj.currentProgress || 0;
      if (prog >= g.target || gObj.status === 'Completed') {
        gObj.status = 'Completed';
      } else if (endTs !== null && endTs < todayStart) {
        gObj.status = 'Expired';
      } else {
        gObj.status = 'In Progress';
      }
      return gObj;
    });

    // 1. Calculate Readiness & Skill Gaps
    const readiness = calculateReadiness(user, projects, dsaProblems, applications, catalogContext);

    // Save snapshot if today's snapshot does not exist yet (upsert)
    await takeSnapshotForUser(userId, { user, projects, dsaProblems, applications, readiness });
    const recentSnapshots = await getScoreHistory(userId, 8);
    const weeklyChange = calculateWeeklyChange(recentSnapshots);

    // 2. Generate Suggestions
    const suggestions = generateSuggestions(user, dsaProblems, projects, applications, processedWeeklyGoals, readiness);

    // 3. Aggregate Upcoming Interview Rounds from Applications (only date >= today)
    const upcomingInterviews = [];
    applications.forEach((appItem) => {
      const rounds = appItem.rounds || appItem.interviewRounds || [];
      if (rounds.length > 0) {
        rounds.forEach((round) => {
          const statusLower = (round.status || '').toLowerCase();
          const roundDate = round.date ? new Date(round.date) : null;
          const roundTs =
            roundDate && !Number.isNaN(roundDate.getTime())
              ? Date.UTC(roundDate.getUTCFullYear(), roundDate.getUTCMonth(), roundDate.getUTCDate())
              : null;

          if (
            (statusLower === 'upcoming' || statusLower === 'scheduled') &&
            roundTs !== null &&
            roundTs >= todayStart
          ) {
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
          domain: domain.key,
          targetRole: domain.name,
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
          target: catalogContext?.totalProblems || user.targets?.dsaProblems || domain.practice?.targetCount || 150,
          easy: dsaProblems.filter((p) => p.status === 'Solved' && p.difficulty === 'Easy').length,
          medium: dsaProblems.filter((p) => p.status === 'Solved' && p.difficulty === 'Medium').length,
          hard: dsaProblems.filter((p) => p.status === 'Solved' && p.difficulty === 'Hard').length,
          weakTopics: weakDsaTopics.slice(0, 5),
        },
        projectSummary,
        applicationSummary,
        weeklyGoals: processedWeeklyGoals,
        interviewSummary,
        readinessHistory: recentSnapshots,
        readinessWeeklyChange: weeklyChange,
      },
    });
  } catch (error) {
    next(error);
  }
};
