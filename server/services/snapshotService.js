import cron from 'node-cron';
import ScoreSnapshot, { normalizeDateToDay } from '../models/ScoreSnapshot.js';
import User from '../models/User.js';
import DSAProblem from '../models/DSAProblem.js';
import Project from '../models/Project.js';
import Application from '../models/Application.js';
import { calculateReadiness } from './readinessCalculator.js';
import { getCatalogReadinessContext } from './catalogService.js';

/**
 * Capture or ensure today's readiness score snapshot for a user (upsert if not exists).
 * @param {string|mongoose.Types.ObjectId} userId
 * @param {Object} [providedData] - Optional pre-fetched records or calculated readiness
 * @returns {Promise<{ snapshot: Object, created: boolean }>}
 */
export const takeSnapshotForUser = async (userId, providedData = {}) => {
  const today = normalizeDateToDay();

  // Check if today's snapshot already exists to avoid redundant computation
  const existing = await ScoreSnapshot.findOne({ userId, date: today });
  if (existing) {
    return { snapshot: existing, created: false };
  }

  let readiness = providedData.readiness;
  if (!readiness) {
    let { user, projects, dsaProblems, applications } = providedData;

    if (!user || !projects || !dsaProblems || !applications) {
      const [u, p, d, a] = await Promise.all([
        user || User.findById(userId).select('-password'),
        projects || Project.find({ userId }),
        dsaProblems || DSAProblem.find({ userId }),
        applications || Application.find({ userId }),
      ]);
      user = u;
      projects = p;
      dsaProblems = d;
      applications = a;
    }

    if (!user) {
      throw new Error(`User not found for snapshot: ${userId}`);
    }

    const domainKey = user.domain || (user.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern');
    const catalogContext = await getCatalogReadinessContext(domainKey);
    readiness = calculateReadiness(user, projects, dsaProblems, applications, catalogContext);
  }

  const score = Math.min(100, Math.max(0, Math.round(readiness.overallReadiness || 0)));
  const breakdown = {
    dsa: Math.min(100, Math.max(0, Math.round(readiness.breakdown?.practice ?? readiness.breakdown?.DSA ?? 0))),
    projects: Math.min(100, Math.max(0, Math.round(readiness.breakdown?.projects ?? readiness.breakdown?.Projects ?? 0))),
    applications: Math.min(100, Math.max(0, Math.round(readiness.breakdown?.applications ?? readiness.breakdown?.Applications ?? 0))),
    skills: Math.min(100, Math.max(0, Math.round(readiness.skillsScore ?? readiness.breakdown?.skills ?? 0))),
  };

  try {
    // Atomically upsert only if today's snapshot does not exist yet
    const snapshot = await ScoreSnapshot.findOneAndUpdate(
      { userId, date: today },
      {
        $setOnInsert: {
          userId,
          date: today,
          score,
          breakdown,
        },
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );

    return { snapshot, created: true };
  } catch (error) {
    // Handle concurrent insert duplicate key error gracefully
    if (error.code === 11000) {
      const existingAfterRace = await ScoreSnapshot.findOne({ userId, date: today });
      return { snapshot: existingAfterRace, created: false };
    }
    throw error;
  }
};

/**
 * Retrieve chronological score snapshot history for a user.
 * @param {string|mongoose.Types.ObjectId} userId
 * @param {number} [days=30]
 * @returns {Promise<Array>} Sorted snapshots by date ascending
 */
export const getScoreHistory = async (userId, days = 30) => {
  const numDays = Math.max(1, parseInt(days, 10) || 30);
  const startDate = normalizeDateToDay();
  startDate.setDate(startDate.getDate() - (numDays - 1));

  const snapshots = await ScoreSnapshot.find({
    userId,
    date: { $gte: startDate },
  }).sort({ date: 1 });

  return snapshots;
};

/**
 * Helper to compute the change in score compared to ~7 days ago.
 * @param {Array} snapshots
 * @returns {number|null} Difference in score or null if insufficient history
 */
export const calculateWeeklyChange = (snapshots = []) => {
  if (!snapshots || snapshots.length === 0) return null;
  const latest = snapshots[snapshots.length - 1];
  if (!latest) return null;

  const today = normalizeDateToDay(latest.date);
  const targetDate = new Date(today);
  targetDate.setDate(targetDate.getDate() - 7);

  // Look for a snapshot exactly 7 days ago, or the closest one within 5-9 days, or the earliest if >= 2 snapshots
  let baseline = null;
  let minDiffMs = Infinity;

  for (const s of snapshots) {
    if (s._id.toString() === latest._id.toString()) continue;
    const sDate = normalizeDateToDay(s.date);
    const diffMs = Math.abs(sDate.getTime() - targetDate.getTime());
    if (diffMs < minDiffMs) {
      minDiffMs = diffMs;
      baseline = s;
    }
  }

  if (!baseline) {
    return 0;
  }

  return Math.round(latest.score - baseline.score);
};

/**
 * Snapshot all active users (used by daily cron job).
 */
export const snapshotAllUsers = async () => {
  try {
    const users = await User.find({}).select('_id');
    let captured = 0;
    for (const u of users) {
      try {
        const { created } = await takeSnapshotForUser(u._id);
        if (created) captured++;
      } catch (err) {
        console.error(`[Cron Snapshot Error] User ${u._id}:`, err.message);
      }
    }
    console.log(`[Cron]: Daily snapshot completed. Users checked: ${users.length}, New snapshots: ${captured}`);
  } catch (err) {
    console.error('[Cron]: Failed to run snapshotAllUsers:', err);
  }
};

/**
 * Initialize daily cron job scheduled at 00:05 (every day).
 */
export const initSnapshotCron = () => {
  // '5 0 * * *' = at 00:05 every day
  const task = cron.schedule('5 0 * * *', async () => {
    console.log('[Cron]: Triggering daily user readiness snapshot at 00:05...');
    await snapshotAllUsers();
  });
  return task;
};
