import User from '../models/User.js';
import DSAProblem from '../models/DSAProblem.js';
import Project from '../models/Project.js';
import Application from '../models/Application.js';
import { calculateReadiness } from '../services/readinessCalculator.js';
import { getCatalogReadinessContext } from '../services/catalogService.js';
import { takeSnapshotForUser, getScoreHistory } from '../services/snapshotService.js';

// @desc    Get current placement readiness and ensure today's snapshot exists
// @route   GET /api/readiness
// @access  Private
export const getReadiness = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const [user, dsaProblems, projects, applications] = await Promise.all([
      User.findById(userId).select('-password'),
      DSAProblem.find({ userId }),
      Project.find({ userId }),
      Application.find({ userId }),
    ]);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const domainKey = user.domain || (user.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern');
    const catalogContext = await getCatalogReadinessContext(domainKey);
    const readiness = calculateReadiness(user, projects, dsaProblems, applications, catalogContext);

    // Save/upsert snapshot if today's does not exist yet
    await takeSnapshotForUser(userId, { user, projects, dsaProblems, applications, readiness });

    return res.json({
      success: true,
      data: readiness,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get readiness score snapshot history
// @route   GET /api/readiness/history?days=30
// @access  Private
export const getReadinessHistory = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const days = parseInt(req.query.days, 10) || 30;

    const snapshots = await getScoreHistory(userId, days);

    return res.json({
      success: true,
      count: snapshots.length,
      data: snapshots,
    });
  } catch (error) {
    next(error);
  }
};
