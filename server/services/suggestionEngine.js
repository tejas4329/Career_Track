import { DOMAINS, getDomain } from '../config/domains.js';

/**
 * Evaluates a single rule condition against the user's current context.
 * Supported condition formats:
 * - "skillBelow:<skillName>:<threshold>"
 * - "noDeployedProject"
 * - "topicBelow:<topicName>:<threshold>"
 * - "practiceBelow:<threshold>"
 * - "noApplications"
 * - "projectBelow:<threshold>"
 *
 * @param {string} whenStr
 * @param {Object} context
 * @returns {boolean}
 */
export const evaluateRuleCondition = (whenStr, context = {}) => {
  if (!whenStr || typeof whenStr !== 'string') return false;

  const parts = whenStr.split(':');
  const conditionType = parts[0];

  switch (conditionType) {
    case 'skillBelow': {
      const skillName = parts[1];
      const threshold = Number(parts[2] || 50);
      const skillScore =
        context.skills?.[skillName]?.calculatedLevel ??
        context.user?.skills?.find((s) => s.name?.toLowerCase() === skillName?.toLowerCase())?.level ??
        0;
      return skillScore < threshold;
    }

    case 'topicBelow': {
      const topicName = parts[1];
      const threshold = Number(parts[2] || 2);
      const solvedCount = (context.dsaProblems || []).filter(
        (p) =>
          p.status === 'Solved' &&
          p.topic &&
          p.topic.toLowerCase() === topicName?.toLowerCase()
      ).length;
      return solvedCount < threshold;
    }

    case 'noDeployedProject': {
      const hasDeployed = (context.projects || []).some(
        (p) =>
          Boolean(p.liveUrl && p.liveUrl.trim()) ||
          p.status === 'Completed' ||
          (Array.isArray(p.checklist) &&
            (p.checklist.includes('deployed') || p.checklist.includes('published link')))
      );
      return !hasDeployed;
    }

    case 'practiceBelow': {
      const threshold = Number(parts[1] || 15);
      const solvedCount = (context.dsaProblems || []).filter((p) => p.status === 'Solved').length;
      return solvedCount < threshold;
    }

    case 'noApplications': {
      return (context.applications || []).length === 0;
    }

    case 'projectBelow': {
      const threshold = Number(parts[1] || 1);
      return (context.projects || []).length < threshold;
    }

    default:
      return false;
  }
};

/**
 * Generate domain-driven actionable suggestions for the user.
 *
 * @param {Object} user
 * @param {Array} dsaProblems
 * @param {Array} projects
 * @param {Array} applications
 * @param {Array} weeklyGoals
 * @param {Object} readinessResult
 * @returns {Array<Object>}
 */
export const generateSuggestions = (
  user = {},
  dsaProblems = [],
  projects = [],
  applications = [],
  weeklyGoals = [],
  readinessResult = {}
) => {
  const domainKey = user?.domain || (user?.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern');
  const domain = getDomain(domainKey);

  const context = {
    user,
    dsaProblems,
    projects,
    applications,
    weeklyGoals,
    skills: readinessResult.calculatedSkills || {},
  };

  const suggestions = [];

  // Evaluate domain-configured suggestion rules
  const rules = domain.suggestionRules || [];
  for (const rule of rules) {
    if (evaluateRuleCondition(rule.when, context)) {
      let actionUrl = '/dsa';
      let actionLabel = `Practice ${domain.practice.label}`;

      if (rule.when.startsWith('skillBelow')) {
        actionUrl = '/skills';
        actionLabel = 'View Skill Evidence';
      } else if (rule.when === 'noDeployedProject' || rule.when.startsWith('project')) {
        actionUrl = '/projects';
        actionLabel = 'Update Projects';
      } else if (rule.when === 'noApplications') {
        actionUrl = '/applications';
        actionLabel = 'Track Applications';
      }

      suggestions.push({
        id: rule.id,
        type: rule.priority === 'high' ? 'High Priority' : 'Recommendation',
        priority: rule.priority ? rule.priority.charAt(0).toUpperCase() + rule.priority.slice(1) : 'Medium',
        message: rule.message,
        actionUrl,
        actionLabel,
      });
    }
  }

  // Behind schedule weekly goal rule
  const behindGoals = weeklyGoals.filter(
    (g) => g.status === 'In Progress' && g.currentProgress / (g.target || 1) < 0.5
  );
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

  // Profile link completeness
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
