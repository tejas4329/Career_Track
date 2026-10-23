/**
 * Goal Progress Calculation Service
 * Computes dynamic progress on read for non-custom goals based on activity records in date range.
 */

export const getGoalDateRange = (goal = {}) => {
  const rawStart = goal.startDate || goal.weekStart || goal.createdAt || new Date();
  const rawEnd = goal.endDate || goal.weekEnd || new Date(Date.now() + 7 * 86400000);

  const start = new Date(rawStart);
  const end = new Date(rawEnd);

  // Normalize start to beginning of day
  start.setHours(0, 0, 0, 0);

  // Normalize end to end of day
  end.setHours(23, 59, 59, 999);

  return { start, end };
};

/**
 * Calculates current progress for a given goal without mutating or storing in DB.
 *
 * @param {Object} goal - The weekly goal object
 * @param {Object} data - { dsaProblems, applications, projects }
 * @returns {number} The computed progress
 */
export const calculateGoalProgress = (
  goal = {},
  { dsaProblems = [], applications = [], projects = [] } = {}
) => {
  const metric = goal.metric || 'custom';

  if (metric === 'custom') {
    return Number(goal.currentProgress) || 0;
  }

  const { start, end } = getGoalDateRange(goal);

  switch (metric) {
    case 'problems_solved': {
      // Problems with status solved and solvedDate in range
      return dsaProblems.filter((p) => {
        const isSolved = (p.status || '').toLowerCase() === 'solved';
        if (!isSolved) return false;
        const date = new Date(p.solvedDate || p.createdAt || p.updatedAt);
        return date >= start && date <= end;
      }).length;
    }

    case 'applications_added': {
      // Applications created (or applied) in range
      return applications.filter((app) => {
        const date = new Date(app.createdAt || app.dateApplied || app.updatedAt);
        return date >= start && date <= end;
      }).length;
    }

    case 'projects_completed': {
      // Projects with status Completed and endDate (or updatedAt) in range
      return projects.filter((proj) => {
        const isCompleted = (proj.status || '').toLowerCase() === 'completed';
        if (!isCompleted) return false;
        const date = new Date(proj.endDate || proj.updatedAt || proj.createdAt);
        return date >= start && date <= end;
      }).length;
    }

    case 'rounds_completed': {
      // Interview rounds completed across all applications with round date in range
      let count = 0;
      applications.forEach((app) => {
        const rounds = app.rounds || app.interviewRounds || [];
        rounds.forEach((r) => {
          const isCompleted =
            r.status === 'Completed' || r.status === 'Passed' || (r.status || '').toLowerCase() === 'completed';
          if (!isCompleted) return false;
          const date = new Date(r.date || r.updatedAt || r.createdAt);
          if (date >= start && date <= end) {
            count++;
          }
        });
      });
      return count;
    }

    default:
      return Number(goal.currentProgress) || 0;
  }
};
