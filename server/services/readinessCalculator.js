import { ROLE_REQUIREMENTS } from '../config/roleRequirements.js';
import { calculateSkillLevels } from './skillCalculator.js';

export const calculateReadiness = (user, projects = [], dsaProblems = [], applications = []) => {
  const targetRole = user.targetRole || 'MERN Developer';
  const roleConfig = ROLE_REQUIREMENTS[targetRole] || ROLE_REQUIREMENTS['MERN Developer'];

  // Calculate dynamic skills
  const calculatedSkills = calculateSkillLevels(user, projects, dsaProblems, user.certifications || []);

  // 1. Data Sufficiency Check
  const totalSolvedDSA = dsaProblems.filter((p) => p.status === 'Solved').length;
  const totalProjects = projects.length;
  const totalApplications = applications.length;
  const hasCertifications = (user.certifications || []).length > 0;

  const hasSufficientData = totalSolvedDSA > 0 || totalProjects > 0 || totalApplications > 0 || hasCertifications;

  // 2. Component Scores (0 - 100)
  // DSA Score
  let dsaScore = 0;
  if (totalSolvedDSA > 0) {
    const easyCount = dsaProblems.filter((p) => p.status === 'Solved' && p.difficulty === 'Easy').length;
    const mediumCount = dsaProblems.filter((p) => p.status === 'Solved' && p.difficulty === 'Medium').length;
    const hardCount = dsaProblems.filter((p) => p.status === 'Solved' && p.difficulty === 'Hard').length;
    dsaScore = Math.min(100, Math.round(easyCount * 3 + mediumCount * 6 + hardCount * 10));
  }

  // Projects Score
  let projectScore = 0;
  if (totalProjects > 0) {
    const completedProjects = projects.filter((p) => p.status === 'Completed').length;
    const inProgressProjects = projects.filter((p) => p.status === 'In Progress').length;
    const repoLinks = projects.filter((p) => p.githubUrl || p.liveUrl).length;

    projectScore = Math.min(100, Math.round(completedProjects * 35 + inProgressProjects * 20 + repoLinks * 10));
  }

  // Application Score
  let applicationScore = 0;
  if (totalApplications > 0) {
    const interviewCount = applications.filter((a) => a.status === 'Interview' || a.status === 'Selected').length;
    const oaCount = applications.filter((a) => a.status === 'Online Assessment').length;
    applicationScore = Math.min(100, Math.round(totalApplications * 10 + oaCount * 15 + interviewCount * 25));
  }

  // 3. Weighted Overall Readiness Calculation
  const WEIGHT_KEY_TO_SKILL = {
    javascript: 'JavaScript',
    react: 'React',
    nodejs: 'Node.js',
    express: 'Express.js',
    mongodb: 'MongoDB',
    restapis: 'REST APIs',
    python: 'Python',
    sql: 'SQL',
    html: 'HTML',
    css: 'CSS',
    git: 'Git',
  };

  const AREA_LABELS = {
    dsa: 'DSA Practice',
    projects: 'Projects & Portfolio',
    applications: 'Job Applications',
    javascript: 'JavaScript',
    react: 'React',
    nodejs: 'Node.js',
    express: 'Express.js',
    mongodb: 'MongoDB',
    restapis: 'REST APIs',
    python: 'Python',
    sql: 'SQL',
    html: 'HTML',
    css: 'CSS',
    git: 'Git',
  };

  const AREA_EXPLANATIONS = {
    dsa: 'DSA: scored on solved problems weighted by difficulty (Easy 3pts, Medium 6pts, Hard 10pts up to 100)',
    projects: 'Projects: completed projects (35pts), in-progress (20pts), and live/repo links (10pts up to 100)',
    applications: 'Applications: total applications (10pts), online assessments (15pts), and interviews (25pts up to 100)',
    javascript: 'JavaScript: practical evidence in projects, certifications, and self-assessed proficiency',
    react: 'React: component and state development evidence across project repositories and ratings',
    nodejs: 'Node.js: backend API implementation in projects, certifications, and self-rating',
    express: 'Express.js: server routing, middleware evidence in projects, and self-rating',
    mongodb: 'MongoDB: database schema design and queries in projects, verified certs, and self-rating',
    restapis: 'REST APIs: API design, HTTP methods, and client-server integration evidence in projects',
    python: 'Python: scripting, algorithmic problem-solving, and project evidence',
    sql: 'SQL: relational querying, schema definitions, and database evidence in projects',
    html: 'HTML: semantic markup and frontend structure evidenced in projects',
    css: 'CSS: responsive styling, layout structure, and UI implementation in projects',
    git: 'Git: version control usage evidenced in projects and repositories',
  };

  const getAreaScore = (weightKey) => {
    if (weightKey === 'dsa') return dsaScore;
    if (weightKey === 'projects') return projectScore;
    if (weightKey === 'applications') return applicationScore;
    const skillName = WEIGHT_KEY_TO_SKILL[weightKey];
    if (skillName && calculatedSkills[skillName]) {
      return calculatedSkills[skillName].calculatedLevel || 0;
    }
    return 0;
  };

  const weights = roleConfig.weights || {};
  const areaBreakdown = [];
  let weightedSum = 0;
  let totalWeight = 0;

  Object.entries(weights).forEach(([weightKey, weight]) => {
    const score = getAreaScore(weightKey);
    const contribution = Number((score * weight).toFixed(2));
    weightedSum += contribution;
    totalWeight += weight;

    areaBreakdown.push({
      key: weightKey,
      area: AREA_LABELS[weightKey] || weightKey,
      score,
      weight,
      weightPercentage: `${Math.round(weight * 100)}%`,
      contribution,
      explanation: AREA_EXPLANATIONS[weightKey] || `${AREA_LABELS[weightKey] || weightKey}: evidence from projects, practice, and certifications`,
    });
  });

  const overallReadiness = !hasSufficientData
    ? 0
    : Math.min(100, Math.round(weightedSum / (totalWeight || 1)));

  // Legacy breakdown dictionary for existing widgets (ensuring DSA uses true dsaScore)
  const breakdown = {
    DSA: dsaScore,
    Projects: projectScore,
    Applications: applicationScore,
  };

  Object.keys(roleConfig.skills).forEach((skillKey) => {
    if (skillKey !== 'DSA') {
      const calcObj = calculatedSkills[skillKey];
      breakdown[skillKey] = calcObj ? calcObj.calculatedLevel : 0;
    }
  });

  // 4. Skill Gap Analysis
  const skillGaps = [];
  const strongSkills = [];
  const moderateSkills = [];
  const highPriorityGaps = [];

  Object.entries(roleConfig.skills).forEach(([skillName, requiredLevel]) => {
    const currentLevel = breakdown[skillName] !== undefined ? breakdown[skillName] : (calculatedSkills[skillName]?.calculatedLevel || 0);
    const gap = Math.max(0, requiredLevel - currentLevel);

    let priority = 'Strong';
    if (gap > 20) {
      priority = 'High Priority';
      highPriorityGaps.push(skillName);
    } else if (gap > 0) {
      priority = 'Moderate Gap';
      moderateSkills.push(skillName);
    } else {
      strongSkills.push(skillName);
    }

    skillGaps.push({
      skillName,
      currentLevel,
      requiredLevel,
      gap,
      priority,
    });
  });

  return {
    hasSufficientData,
    overallReadiness,
    targetRole,
    breakdown,
    calculatedSkills,
    calculationDetails: {
      targetRole,
      totalWeight: Number(totalWeight.toFixed(2)),
      weightedSum: Number(weightedSum.toFixed(2)),
      finalTotal: overallReadiness,
      areas: areaBreakdown,
    },
    skillGaps,
    summary: {
      strongSkills,
      moderateSkills,
      highPriorityGaps,
    },
  };
};
