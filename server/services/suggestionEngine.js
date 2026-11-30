import { DOMAINS, getDomain } from '../config/domains.js';
import { normalizeSkillName } from '../config/skillAliases.js';

const PRIORITY_RANK = { High: 0, Medium: 1, Low: 2 };

const toUtcDayTimestamp = (dateInput) => {
  if (!dateInput) return null;
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};

const getTodayUtcTimestamp = (nowInput = new Date()) => {
  const now = new Date(nowInput);
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
};

const formatShortDate = (dateInput) => {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
};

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
      const skillName = normalizeSkillName(parts[1]);
      const skillLower = skillName.toLowerCase();
      const threshold = Number(parts[2] || 50);
      const skillEntry =
        context.skills?.[skillName] ||
        Object.values(context.skills || {}).find(
          (s) => s?.name && normalizeSkillName(s.name).toLowerCase() === skillLower
        );
      const skillScore =
        skillEntry?.calculatedLevel ??
        context.user?.skills?.find(
          (s) => s?.name && normalizeSkillName(s.name).toLowerCase() === skillLower
        )?.level ??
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
 * Generate domain-driven actionable suggestions for the user,
 * ordered by priority and capped at 4 items.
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
  const todayTs = getTodayUtcTimestamp();
  const calculatedSkills = readinessResult.calculatedSkills || {};

  const context = {
    user,
    dsaProblems,
    projects,
    applications,
    weeklyGoals,
    skills: calculatedSkills,
  };

  const suggestions = [];
  const coveredSkillKeys = new Set();
  const coveredTopicKeys = new Set();

  // 1. Upcoming Interview Round rule (date >= today, status Upcoming/Scheduled)
  const upcomingRounds = [];
  (applications || []).forEach((app) => {
    const rounds = app.rounds || app.interviewRounds || [];
    rounds.forEach((round) => {
      const statusLower = (round.status || '').toLowerCase();
      if (statusLower === 'upcoming' || statusLower === 'scheduled') {
        const roundTs = toUtcDayTimestamp(round.date);
        if (roundTs !== null && roundTs >= todayTs) {
          upcomingRounds.push({
            company: app.company || 'Target Company',
            role: app.role || domain.name,
            roundName: round.roundName || round.type || 'Interview',
            date: round.date,
            roundTs,
          });
        }
      }
    });
  });
  upcomingRounds.sort((a, b) => a.roundTs - b.roundTs);

  if (upcomingRounds.length > 0) {
    const nextRound = upcomingRounds[0];
    suggestions.push({
      id: `upcoming-round-${nextRound.company.toLowerCase().replace(/\s+/g, '-')}`,
      type: 'Upcoming Round',
      priority: 'High',
      message: `Prepare for your ${nextRound.company} (${nextRound.roundName}) round on ${formatShortDate(nextRound.date)}.`,
      actionUrl: '/applications',
      actionLabel: 'Review Round',
    });
  }

  // 2. Expired Goal rule (endDate < today and not completed)
  const expiredGoals = (weeklyGoals || []).filter((g) => {
    const completed = g.status === 'Completed' || (g.currentProgress || 0) >= (g.target || 1);
    if (completed) return false;
    const endTs = toUtcDayTimestamp(g.endDate || g.weekEnd);
    return g.status === 'Expired' || (endTs !== null && endTs < todayTs);
  });

  if (expiredGoals.length > 0) {
    const expired = expiredGoals[0];
    suggestions.push({
      id: `expired-goal-${expired._id || expired.title}`,
      type: 'Expired Goal',
      priority: 'High',
      message: `Goal "${expired.title}" expired at ${expired.currentProgress || 0}/${expired.target} — repeat it for next week to stay on track.`,
      actionUrl: '/goals',
      actionLabel: 'Repeat Goal',
    });
  }

  // 3. Domain-configured suggestion rules
  const rules = domain.suggestionRules || [];
  for (const rule of rules) {
    if (evaluateRuleCondition(rule.when, context)) {
      let actionUrl = '/dsa';
      let actionLabel = `Practice ${domain.practice.label}`;

      if (rule.when.startsWith('skillBelow:')) {
        actionUrl = '/skills';
        actionLabel = 'View Skill Evidence';
        const targetSkill = normalizeSkillName(rule.when.split(':')[1] || '').toLowerCase();
        if (targetSkill) coveredSkillKeys.add(targetSkill);
      } else if (rule.when.startsWith('topicBelow:')) {
        const targetTopic = (rule.when.split(':')[1] || '').toLowerCase();
        if (targetTopic) coveredTopicKeys.add(targetTopic);
      } else if (rule.when === 'noDeployedProject' || rule.when.startsWith('project')) {
        actionUrl = '/projects';
        actionLabel = 'Update Projects';
      } else if (rule.when === 'noApplications') {
        actionUrl = '/applications';
        actionLabel = 'Track Applications';
      }

      const rawPriority = (rule.priority || 'medium').toLowerCase();
      const priority =
        rawPriority === 'high' ? 'High' : rawPriority === 'low' ? 'Low' : 'Medium';

      suggestions.push({
        id: rule.id,
        type: priority === 'High' ? 'High Priority' : 'Recommendation',
        priority,
        message: rule.message,
        actionUrl,
        actionLabel,
      });
    }
  }

  // 4. Skill below domain target rule (if largest gap skill wasn't already flagged by domain rules)
  const skillGaps = (domain.skills || [])
    .map((skill) => {
      const normName = normalizeSkillName(skill.name);
      const currentLevel = calculatedSkills?.[normName]?.calculatedLevel ?? calculatedSkills?.[skill.name]?.calculatedLevel ?? 0;
      const target = skill.target || 70;
      const gap = Math.max(0, target - currentLevel);
      return {
        name: normName,
        core: Boolean(skill.core),
        currentLevel,
        target,
        gap,
      };
    })
    .filter((s) => s.gap > 0 && !coveredSkillKeys.has(s.name.toLowerCase()))
    .sort((a, b) => {
      if (a.core !== b.core) return a.core ? -1 : 1;
      return b.gap - a.gap;
    });

  if (skillGaps.length > 0) {
    const topGap = skillGaps[0];
    suggestions.push({
      id: `skill-below-target-${topGap.name.toLowerCase().replace(/\s+/g, '-')}`,
      type: 'Skill Gap',
      priority: topGap.core ? 'High' : 'Medium',
      message: `${topGap.name} is at ${topGap.currentLevel}% (target ${topGap.target}% for ${domain.name}) — build proof in a project to close the ${topGap.gap}% gap.`,
      actionUrl: '/skills',
      actionLabel: 'View Skill Evidence',
    });
  }

  // 5. Weakest topic rule from domain practice topics
  const topics = domain.practice?.topics || [];
  if (topics.length > 0) {
    const solvedByTopic = {};
    topics.forEach((t) => {
      solvedByTopic[t] = 0;
    });
    (dsaProblems || []).forEach((p) => {
      if (p.status === 'Solved' && p.topic) {
        const matchedTopic = topics.find((t) => t.toLowerCase() === p.topic.toLowerCase());
        if (matchedTopic) {
          solvedByTopic[matchedTopic] = (solvedByTopic[matchedTopic] || 0) + 1;
        }
      }
    });

    const sortedTopics = Object.entries(solvedByTopic).sort((a, b) => a[1] - b[1]);
    const [weakestTopic, weakestCount] = sortedTopics[0];
    if (!coveredTopicKeys.has(weakestTopic.toLowerCase()) && weakestCount < 5) {
      suggestions.push({
        id: `weakest-topic-${weakestTopic.toLowerCase().replace(/\s+/g, '-')}`,
        type: 'Weakest Topic',
        priority: 'Medium',
        message: `${weakestTopic} is your weakest ${domain.practice.label} topic (${weakestCount} solved) — solve 2 targeted ${weakestTopic} problems this week.`,
        actionUrl: '/dsa',
        actionLabel: `Practice ${domain.practice.label}`,
      });
    }
  }

  // 6. Behind schedule active weekly goal rule
  const behindGoals = (weeklyGoals || []).filter(
    (g) => g.status === 'In Progress' && (g.currentProgress || 0) / (g.target || 1) < 0.5
  );
  if (behindGoals.length > 0) {
    const goal = behindGoals[0];
    suggestions.push({
      id: `goal-behind-${goal._id || goal.title}`,
      type: 'Weekly Goal',
      priority: 'High',
      message: `Your goal "${goal.title}" is behind schedule (${goal.currentProgress || 0}/${goal.target}).`,
      actionUrl: '/goals',
      actionLabel: 'Update Goal Progress',
    });
  }

  // 7. Profile link completeness
  if (!user.resumeUrl || !user.githubUrl) {
    suggestions.push({
      id: 'profile-incomplete',
      type: 'Profile',
      priority: 'Low',
      message: 'Complete your profile links (GitHub & Resume URL) to showcase a full placement profile.',
      actionUrl: '/account',
      actionLabel: 'Edit Profile',
    });
  }

  // Order strictly by priority (High -> Medium -> Low) and cap at 4 items
  suggestions.sort((a, b) => {
    const rankA = PRIORITY_RANK[a.priority] ?? 2;
    const rankB = PRIORITY_RANK[b.priority] ?? 2;
    return rankA - rankB;
  });

  return suggestions.slice(0, 4);
};
