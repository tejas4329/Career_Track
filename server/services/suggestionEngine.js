export const generateSuggestions = (user, dsaProblems = [], projects = [], applications = [], weeklyGoals = [], readinessResult = {}) => {
  const suggestions = [];

  const solvedDSA = dsaProblems.filter((p) => p.status === 'Solved').length;
  const inProgressProjects = projects.filter((p) => p.status === 'In Progress').length;
  const completedProjects = projects.filter((p) => p.status === 'Completed').length;
  const activeApplications = applications.filter((a) => a.status !== 'Rejected' && a.status !== 'Withdrawn').length;

  // Rule 1: High Priority Skill Gap Recommendation
  if (readinessResult.summary && readinessResult.summary.highPriorityGaps.length > 0) {
    const topGap = readinessResult.summary.highPriorityGaps[0];
    suggestions.push({
      id: 'skill-gap-high',
      type: 'Skill Gap',
      priority: 'High',
      message: `Focus on ${topGap} — it represents your largest skill gap for your target role (${user.targetRole}).`,
      actionUrl: '/skills',
      actionLabel: 'View Skill Evidence',
    });
  }

  // Rule 2: Low DSA Solved Count Recommendation
  if (solvedDSA < 5) {
    suggestions.push({
      id: 'dsa-low',
      type: 'DSA Practice',
      priority: 'High',
      message: `Solve at least 5 DSA problems. You currently have ${solvedDSA} solved.`,
      actionUrl: '/dsa',
      actionLabel: 'Go to DSA Tracker',
    });
  } else if (solvedDSA < 15) {
    suggestions.push({
      id: 'dsa-moderate',
      type: 'DSA Practice',
      priority: 'Medium',
      message: `Keep up your DSA momentum! Target 15+ solved problems to boost placement readiness.`,
      actionUrl: '/dsa',
      actionLabel: 'Solve Problems',
    });
  }

  // Rule 3: Zero or Weak Portfolio Projects
  if (completedProjects === 0 && inProgressProjects === 0) {
    suggestions.push({
      id: 'project-zero',
      type: 'Projects',
      priority: 'High',
      message: 'Create at least one full-stack project with a GitHub repository to build skill evidence.',
      actionUrl: '/projects',
      actionLabel: 'Add First Project',
    });
  } else if (projects.some((p) => !p.githubUrl && !p.liveUrl)) {
    suggestions.push({
      id: 'project-github',
      type: 'Projects',
      priority: 'Medium',
      message: 'Attach a GitHub repository link or live demo URL to your project records.',
      actionUrl: '/projects',
      actionLabel: 'Update Portfolio',
    });
  }

  // Rule 4: Inactive Applications Pipeline
  if (activeApplications === 0) {
    suggestions.push({
      id: 'apps-zero',
      type: 'Applications',
      priority: 'Medium',
      message: 'Track your placement applications! Add upcoming or ongoing job applications.',
      actionUrl: '/applications',
      actionLabel: 'Track Applications',
    });
  }

  // Rule 5: Behind Schedule Weekly Goal
  const behindGoals = weeklyGoals.filter((g) => g.status === 'In Progress' && g.currentProgress / (g.target || 1) < 0.5);
  if (behindGoals.length > 0) {
    const goal = behindGoals[0];
    suggestions.push({
      id: `goal-behind-${goal._id}`,
      type: 'Weekly Goal',
      priority: 'High',
      message: `Your goal "${goal.title}" is behind schedule (${goal.currentProgress}/${goal.target}).`,
      actionUrl: '/goals',
      actionLabel: 'Update Goal Progress',
    });
  }

  // Rule 6: Incomplete Profile Links / Resume
  if (!user.resumeUrl || !user.githubUrl) {
    suggestions.push({
      id: 'profile-incomplete',
      type: 'Profile',
      priority: 'Low',
      message: 'Complete your profile links (GitHub & Resume URL) to showcase a full placement profile.',
      actionUrl: '/profile',
      actionLabel: 'Edit Profile',
    });
  }

  return suggestions;
};
