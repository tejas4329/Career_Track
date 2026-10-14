import Activity from '../models/Activity.js';

/**
 * Log a user activity. Never throws — errors are swallowed so the main
 * request is never disrupted by a logging failure.
 *
 * @param {string} userId  - The authenticated user's ObjectId
 * @param {string} type    - 'problem' | 'project' | 'application' | 'goal' | 'skill' | 'profile' | 'round'
 * @param {string} action  - 'created' | 'updated' | 'completed' | 'deleted'
 * @param {string} message - Human-readable description, e.g. "Solved Two Sum"
 */
export const logActivity = async (userId, type, action, message) => {
  try {
    await Activity.create({ userId, type, action, message });
  } catch (error) {
    console.error(`[Activity Log Error]: ${error.message}`);
    // Non-blocking: main operations are never disrupted by logging failures
  }
};
