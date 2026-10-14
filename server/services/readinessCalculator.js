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
  let overallReadiness = 0;
  const breakdown = {
    DSA: dsaScore,
    Projects: projectScore,
    Applications: applicationScore,
  };

  // Add individual skills to breakdown
  Object.keys(roleConfig.skills).forEach((skillKey) => {
    const calcObj = calculatedSkills[skillKey];
    breakdown[skillKey] = calcObj ? calcObj.calculatedLevel : 0;
  });

  if (!hasSufficientData) {
    overallReadiness = 0;
  } else {
    // Weighted sum based on targetRole config
    let weightedSum = 0;
    let totalWeight = 0;

    const weights = roleConfig.weights;
    if (weights.dsa) { weightedSum += dsaScore * weights.dsa; totalWeight += weights.dsa; }
    if (weights.projects) { weightedSum += projectScore * weights.projects; totalWeight += weights.projects; }
    if (weights.applications) { weightedSum += applicationScore * weights.applications; totalWeight += weights.applications; }

    Object.keys(roleConfig.skills).forEach((skillKey) => {
      const keyLower = skillKey.toLowerCase().replace(/[^a-z]/g, '');
      const weightKey = Object.keys(weights).find((w) => w.toLowerCase() === keyLower);
      if (weightKey && weights[weightKey]) {
        const score = breakdown[skillKey] || 0;
        weightedSum += score * weights[weightKey];
        totalWeight += weights[weightKey];
      }
    });

    overallReadiness = Math.min(100, Math.round(weightedSum / (totalWeight || 1)));
  }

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
    skillGaps,
    summary: {
      strongSkills,
      moderateSkills,
      highPriorityGaps,
    },
  };
};
