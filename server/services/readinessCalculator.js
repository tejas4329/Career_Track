import { DOMAINS, getDomain } from '../config/domains.js';
import { ROLE_REQUIREMENTS, SKILL_WEIGHTS } from '../config/roleRequirements.js';
import { calculateSkillLevels } from './skillCalculator.js';

export const calculateSkillsScore = (calculatedSkills = {}, roleOrConfig = 'Backend Developer') => {
  // 1. If passed a domain key ('mern' or 'data_analyst')
  if (roleOrConfig === 'mern' || roleOrConfig === 'data_analyst') {
    const domain = DOMAINS[roleOrConfig];
    let weightedSum = 0;
    let totalWeight = 0;
    domain.skills.forEach((skill) => {
      const weight = skill.core ? 1.0 : 0.25;
      const score = calculatedSkills[skill.name]?.calculatedLevel ?? 0;
      weightedSum += score * weight;
      totalWeight += weight;
    });
    return totalWeight > 0 ? Number((weightedSum / totalWeight).toFixed(2)) : 0;
  }

  // 2. If passed a domain object with array of skills
  if (roleOrConfig && typeof roleOrConfig === 'object' && Array.isArray(roleOrConfig.skills)) {
    let weightedSum = 0;
    let totalWeight = 0;
    roleOrConfig.skills.forEach((skill) => {
      const weight = skill.core ? 1.0 : 0.25;
      const score = calculatedSkills[skill.name]?.calculatedLevel ?? 0;
      weightedSum += score * weight;
      totalWeight += weight;
    });
    return totalWeight > 0 ? Number((weightedSum / totalWeight).toFixed(2)) : 0;
  }

  // 3. Fallback / legacy role config from ROLE_REQUIREMENTS
  let roleConfig = roleOrConfig;
  if (!roleConfig || typeof roleConfig === 'string') {
    roleConfig = ROLE_REQUIREMENTS[roleOrConfig] || ROLE_REQUIREMENTS['Backend Developer'];
  }

  const skillsConfig = roleConfig?.skills || {};
  let weightedSum = 0;
  let totalWeight = 0;

  Object.entries(skillsConfig).forEach(([skillName, config]) => {
    const isCore = typeof config === 'object' ? Boolean(config.core) : true;
    const weight = isCore ? (SKILL_WEIGHTS?.core ?? 1.0) : (SKILL_WEIGHTS?.optional ?? 0.25);
    const score = calculatedSkills[skillName]?.calculatedLevel ?? 0;

    weightedSum += score * weight;
    totalWeight += weight;
  });

  if (totalWeight === 0) return 0;
  return Number((weightedSum / totalWeight).toFixed(2));
};

export const calculatePracticeScore = (
  user = {},
  domain = {},
  dsaProblems = [],
  catalogContext = null
) => {
  const solvedProblems = dsaProblems.filter((p) => p.status === 'Solved');
  const totalSolvedPractice = solvedProblems.length;

  const hasCatalog =
    catalogContext &&
    typeof catalogContext.totalProblems === 'number' &&
    catalogContext.totalProblems > 0;

  if (hasCatalog) {
    const activeCatalogIds = new Set(
      (catalogContext.catalogIds || []).map((id) => String(id))
    );
    const solvedCatalogIds = new Set();
    let customSolvedCount = 0;

    for (const p of solvedProblems) {
      if (p.catalogId) {
        const cid = String(p.catalogId);
        if (activeCatalogIds.size === 0 || activeCatalogIds.has(cid)) {
          solvedCatalogIds.add(cid);
        }
      } else {
        customSolvedCount++;
      }
    }

    const completedCatalogCount = solvedCatalogIds.size;
    const totalCatalog = catalogContext.totalProblems;
    const rawTotal = completedCatalogCount + customSolvedCount;
    const score =
      rawTotal > 0
        ? Math.min(100, Math.round(Math.min(1, rawTotal / totalCatalog) * 100))
        : 0;

    return {
      score,
      mode: 'catalog',
      sheet: catalogContext.sheet || domain?.practice?.catalogSheet || null,
      totalCatalog,
      completedCatalogCount,
      customSolvedCount,
      explanation: `${domain?.practice?.label || 'DSA'}: ${completedCatalogCount}/${totalCatalog} catalog problems solved${
        customSolvedCount > 0 ? ` (+${customSolvedCount} custom)` : ''
      }, capped at 100%`,
    };
  }

  const practiceTarget =
    user?.targets?.dsaProblems &&
    typeof user.targets.dsaProblems === 'number' &&
    user.targets.dsaProblems > 0
      ? user.targets.dsaProblems
      : domain?.practice?.targetCount || 150;

  const score =
    totalSolvedPractice > 0
      ? Math.min(100, Math.round(Math.min(1, totalSolvedPractice / practiceTarget) * 100))
      : 0;

  return {
    score,
    mode: 'target',
    sheet: null,
    target: practiceTarget,
    totalSolvedPractice,
    explanation: `${domain?.practice?.label || 'DSA'}: scored on solved exercises vs target (${practiceTarget})`,
  };
};

export const calculateReadiness = (
  user = {},
  projects = [],
  dsaProblems = [],
  applications = [],
  catalogContext = null
) => {
  // If user has an explicit domain ('mern' or 'data_analyst'), use domain-driven engine
  const hasExplicitDomain = Boolean(user?.domain && DOMAINS[user.domain]);

  if (hasExplicitDomain || user?.targetRole === 'Data Analyst') {
    const domainKey = user?.domain || (user?.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern');
    const domain = getDomain(domainKey);
    const targetRole = domain.name;

    const calculatedSkills = calculateSkillLevels(user, projects, dsaProblems, user?.certifications || [], domain);
    const skillsScore = calculateSkillsScore(calculatedSkills, domain);

    const totalSolvedPractice = dsaProblems.filter((p) => p.status === 'Solved').length;
    const totalProjects = projects.length;
    const totalApplications = applications.length;
    const hasCertifications = (user?.certifications || []).length > 0;

    const hasSufficientData =
      totalSolvedPractice > 0 || totalProjects > 0 || totalApplications > 0 || hasCertifications;

    const practiceDetails = calculatePracticeScore(user, domain, dsaProblems, catalogContext);
    const practiceScore = practiceDetails.score;

    let projectScore = 0;
    if (totalProjects > 0) {
      const completedProjects = projects.filter((p) => p.status === 'Completed').length;
      const inProgressProjects = projects.filter((p) => p.status === 'In Progress').length;
      const repoLinks = projects.filter((p) => p.githubUrl || p.liveUrl).length;
      projectScore = Math.min(100, Math.round(completedProjects * 35 + inProgressProjects * 20 + repoLinks * 10));
    }

    let applicationScore = 0;
    if (totalApplications > 0) {
      const interviewCount = applications.filter((a) => a.status === 'Interview' || a.status === 'Selected').length;
      const oaCount = applications.filter((a) => a.status === 'Online Assessment').length;
      applicationScore = Math.min(100, Math.round(totalApplications * 10 + oaCount * 15 + interviewCount * 25));
    }

    const weights = domain.weights || { practice: 0.3, skills: 0.25, projects: 0.35, applications: 0.1 };
    const practiceWeight = weights.practice ?? 0.30;
    const skillsWeight = weights.skills ?? 0.25;
    const projectsWeight = weights.projects ?? 0.35;
    const applicationsWeight = weights.applications ?? 0.10;

    const totalWeight = practiceWeight + skillsWeight + projectsWeight + applicationsWeight;
    const weightedSum =
      practiceScore * practiceWeight +
      skillsScore * skillsWeight +
      projectScore * projectsWeight +
      applicationScore * applicationsWeight;

    const overallReadiness = !hasSufficientData
      ? 0
      : Math.min(100, Math.round(weightedSum / (totalWeight || 1)));

    const areaBreakdown = [
      {
        key: 'practice',
        area: domain.practice.label,
        score: practiceScore,
        weight: practiceWeight,
        weightPercentage: `${Math.round(practiceWeight * 100)}%`,
        contribution: Number((practiceScore * practiceWeight).toFixed(2)),
        explanation: practiceDetails.explanation,
      },
      {
        key: 'skills',
        area: 'Core & Domain Skills',
        score: Math.round(skillsScore),
        weight: skillsWeight,
        weightPercentage: `${Math.round(skillsWeight * 100)}%`,
        contribution: Number((skillsScore * skillsWeight).toFixed(2)),
        explanation: `Evaluated across ${domain.name} core skills (full weight) and optional skills (25% weight)`,
      },
      {
        key: 'projects',
        area: 'Projects & Portfolio',
        score: projectScore,
        weight: projectsWeight,
        weightPercentage: `${Math.round(projectsWeight * 100)}%`,
        contribution: Number((projectScore * projectsWeight).toFixed(2)),
        explanation: 'Completed projects, working demos, and repository links',
      },
      {
        key: 'applications',
        area: 'Job Applications',
        score: applicationScore,
        weight: applicationsWeight,
        weightPercentage: `${Math.round(applicationsWeight * 100)}%`,
        contribution: Number((applicationScore * applicationsWeight).toFixed(2)),
        explanation: 'Application pipeline volume, online assessments, and interviews',
      },
    ];

    const breakdown = {
      practice: practiceScore,
      skills: Math.round(skillsScore),
      projects: projectScore,
      applications: applicationScore,
    };

    const skillGaps = [];
    const strongSkills = [];
    const moderateSkills = [];
    const highPriorityGaps = [];

    domain.skills.forEach((skill) => {
      const requiredLevel = skill.target;
      const isCore = Boolean(skill.core);
      const currentLevel = calculatedSkills[skill.name]?.calculatedLevel || 0;
      const gap = Math.max(0, requiredLevel - currentLevel);

      let priority = 'Strong';
      if (gap > 20) {
        priority = 'High Priority';
        highPriorityGaps.push(skill.name);
      } else if (gap > 0) {
        priority = 'Moderate Gap';
        moderateSkills.push(skill.name);
      } else {
        strongSkills.push(skill.name);
      }

      skillGaps.push({
        skillName: skill.name,
        category: skill.category,
        currentLevel,
        requiredLevel,
        gap,
        priority,
        isCore,
        core: isCore,
      });
    });

    return {
      hasSufficientData,
      overallReadiness,
      overallScore: overallReadiness,
      skillsScore: Math.round(skillsScore),
      domain: domain.key,
      domainName: domain.name,
      practiceLabel: domain.practice.label,
      targetRole,
      breakdown,
      calculatedSkills,
      calculationDetails: {
        targetRole,
        domain: domain.name,
        skillsScore: Math.round(skillsScore),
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
  }

  // Legacy role-based calculation path (for ROLE_REQUIREMENTS backward compatibility)
  const targetRole = user?.targetRole || 'MERN Developer';
  const roleConfig = ROLE_REQUIREMENTS[targetRole] || ROLE_REQUIREMENTS['MERN Developer'];

  const calculatedSkills = calculateSkillLevels(user, projects, dsaProblems, user?.certifications || []);
  const skillsScore = calculateSkillsScore(calculatedSkills, roleConfig);

  const totalSolvedDSA = dsaProblems.filter((p) => p.status === 'Solved').length;
  const totalProjects = projects.length;
  const totalApplications = applications.length;
  const hasCertifications = (user?.certifications || []).length > 0;

  const hasSufficientData = totalSolvedDSA > 0 || totalProjects > 0 || totalApplications > 0 || hasCertifications;

  const dsaTarget =
    user?.targets?.dsaProblems && typeof user.targets.dsaProblems === 'number' && user.targets.dsaProblems > 0
      ? user.targets.dsaProblems
      : 150;
  let dsaScore = 0;
  if (totalSolvedDSA > 0) {
    dsaScore = Math.min(100, Math.round(Math.min(1, totalSolvedDSA / dsaTarget) * 100));
  }

  let projectScore = 0;
  if (totalProjects > 0) {
    const completedProjects = projects.filter((p) => p.status === 'Completed').length;
    const inProgressProjects = projects.filter((p) => p.status === 'In Progress').length;
    const repoLinks = projects.filter((p) => p.githubUrl || p.liveUrl).length;
    projectScore = Math.min(100, Math.round(completedProjects * 35 + inProgressProjects * 20 + repoLinks * 10));
  }

  let applicationScore = 0;
  if (totalApplications > 0) {
    const interviewCount = applications.filter((a) => a.status === 'Interview' || a.status === 'Selected').length;
    const oaCount = applications.filter((a) => a.status === 'Online Assessment').length;
    applicationScore = Math.min(100, Math.round(totalApplications * 10 + oaCount * 15 + interviewCount * 25));
  }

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
    dsa: 'DSA: scored on solved problems vs target goal (min(1, solved / target))',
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
    if (weightKey === 'skills') return skillsScore;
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

  const skillGaps = [];
  const strongSkills = [];
  const moderateSkills = [];
  const highPriorityGaps = [];

  Object.entries(roleConfig.skills).forEach(([skillName, skillConfig]) => {
    const requiredLevel = typeof skillConfig === 'object' ? skillConfig.requiredLevel : skillConfig;
    const isCore = typeof skillConfig === 'object' ? Boolean(skillConfig.core) : true;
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
      isCore,
      core: isCore,
    });
  });

  return {
    hasSufficientData,
    overallReadiness,
    overallScore: overallReadiness,
    skillsScore: Math.round(skillsScore),
    targetRole,
    breakdown,
    calculatedSkills,
    calculationDetails: {
      targetRole,
      skillsScore: Math.round(skillsScore),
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
