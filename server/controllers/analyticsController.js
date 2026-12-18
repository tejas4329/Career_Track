import Application from '../models/Application.js';
import DSAProblem from '../models/DSAProblem.js';
import Project from '../models/Project.js';
import User from '../models/User.js';
import { detectStaleData } from '../services/staleDetector.js';
import { normalizeSkillName } from '../config/skillAliases.js';

// @desc    Get detailed placement analytics & conversion metrics
// @route   GET /api/analytics
// @access  Private
export const getAnalytics = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const [user, applications, dsaProblems, projects] = await Promise.all([
      User.findById(userId, '-password', { lean: true }),
      Application.find({ userId }, null, { lean: true }),
      DSAProblem.find({ userId }, null, { lean: true }),
      Project.find({ userId }, null, { lean: true }),
    ]);

    // 1. Application Conversion Metrics
    const totalApps = applications.length;
    const appliedApps = applications.filter((a) => a.status === 'Applied').length;
    const oaApps = applications.filter((a) => a.status === 'Online Assessment').length;
    const interviewApps = applications.filter((a) => a.status === 'Interview').length;
    const selectedApps = applications.filter((a) => a.status === 'Selected').length;
    const rejectedApps = applications.filter((a) => a.status === 'Rejected').length;
    const savedApps = applications.filter((a) => a.status === 'Saved').length;
    const withdrawnApps = applications.filter((a) => a.status === 'Withdrawn').length;

    const nonWithdrawnSubmittedApps =
      appliedApps + oaApps + interviewApps + selectedApps + rejectedApps;
    const submittedApps = nonWithdrawnSubmittedApps + withdrawnApps;

    const denominator = Math.max(1, nonWithdrawnSubmittedApps);
    const conversionDenominator = Math.max(1, submittedApps);

    const interviewRate = Math.round(((interviewApps + selectedApps) / denominator) * 100);
    const selectionRate = Math.round((selectedApps / denominator) * 100);
    const conversionRate = Math.round((selectedApps / conversionDenominator) * 100);

    const applicationMetrics = {
      total: totalApps,
      saved: savedApps,
      applied: appliedApps,
      onlineAssessment: oaApps,
      interview: interviewApps,
      selected: selectedApps,
      rejected: rejectedApps,
      withdrawn: withdrawnApps,
      interviewRate,
      selectionRate,
      conversionRate,
    };

    // 2. DSA Difficulty & Topic Distribution
    const solvedProblems = dsaProblems.filter((p) => p.status === 'Solved');
    const easyCount = solvedProblems.filter((p) => p.difficulty === 'Easy').length;
    const mediumCount = solvedProblems.filter((p) => p.difficulty === 'Medium').length;
    const hardCount = solvedProblems.filter((p) => p.difficulty === 'Hard').length;

    const topicDistribution = {};
    solvedProblems.forEach((p) => {
      if (p.topic) {
        topicDistribution[p.topic] = (topicDistribution[p.topic] || 0) + 1;
      }
    });

    const dsaAnalytics = {
      totalSolved: solvedProblems.length,
      difficulty: {
        easy: easyCount,
        medium: mediumCount,
        hard: hardCount,
      },
      topicDistribution,
    };

    // 3. Project Technology Distribution (normalize aliases and deduplicate per project)
    const techDistribution = {};
    projects.forEach((proj) => {
      if (proj.technologies && Array.isArray(proj.technologies)) {
        const seenForProject = new Set();
        proj.technologies.forEach((tech) => {
          const normalized = normalizeSkillName(tech);
          if (normalized && !seenForProject.has(normalized.toLowerCase())) {
            seenForProject.add(normalized.toLowerCase());
            techDistribution[normalized] = (techDistribution[normalized] || 0) + 1;
          }
        });
      }
    });

    const projectAnalytics = {
      totalProjects: projects.length,
      status: {
        completed: projects.filter((p) => p.status === 'Completed').length,
        inProgress: projects.filter((p) => p.status === 'In Progress').length,
        planning: projects.filter((p) => p.status === 'Planning').length,
      },
      techDistribution,
    };

    // 4. Stale Data Notice Detection
    const staleNotices = detectStaleData(user, dsaProblems, projects, applications);

    return res.json({
      success: true,
      data: {
        applicationMetrics,
        dsaAnalytics,
        projectAnalytics,
        staleNotices,
      },
    });
  } catch (error) {
    next(error);
  }
};
