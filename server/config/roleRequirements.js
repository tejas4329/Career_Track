export const SKILL_WEIGHTS = {
  core: 1.0,
  optional: 0.25,
};

export const IMPLIED_SKILLS = {
  React: ['JavaScript', 'HTML', 'CSS'],
  'Next.js': ['React', 'JavaScript', 'HTML', 'CSS'],
  Express: ['Node.js', 'REST APIs'],
  'Express.js': ['Node.js', 'REST APIs'],
  Mongoose: ['MongoDB'],
  'Tailwind CSS': ['CSS'],
  Docker: ['DevOps'],
  'GitHub URL': ['Git', 'GitHub'],
};

export const ROLE_REQUIREMENTS = {
  'MERN Developer': {
    weights: {
      dsa: 0.25,
      javascript: 0.15,
      react: 0.15,
      nodejs: 0.15,
      mongodb: 0.10,
      projects: 0.15,
      applications: 0.05,
    },
    skills: {
      JavaScript: { requiredLevel: 80, core: true },
      React: { requiredLevel: 75, core: true },
      'Node.js': { requiredLevel: 75, core: true },
      MongoDB: { requiredLevel: 70, core: true },
      DSA: { requiredLevel: 70, core: true },
      Git: { requiredLevel: 70, core: true },
      HTML: { requiredLevel: 70, core: false },
      CSS: { requiredLevel: 70, core: false },
      'REST APIs': { requiredLevel: 70, core: false },
      'Express.js': { requiredLevel: 70, core: false },
      SQL: { requiredLevel: 60, core: false },
      Python: { requiredLevel: 60, core: false },
    },
  },
  'Frontend Developer': {
    weights: {
      dsa: 0.20,
      javascript: 0.25,
      react: 0.25,
      html: 0.10,
      css: 0.10,
      projects: 0.10,
    },
    skills: {
      JavaScript: { requiredLevel: 85, core: true },
      React: { requiredLevel: 80, core: true },
      HTML: { requiredLevel: 80, core: true },
      CSS: { requiredLevel: 80, core: true },
      Git: { requiredLevel: 75, core: true },
      DSA: { requiredLevel: 65, core: true },
      'Node.js': { requiredLevel: 60, core: false },
      'REST APIs': { requiredLevel: 60, core: false },
      SQL: { requiredLevel: 50, core: false },
      Python: { requiredLevel: 50, core: false },
    },
  },
  'Backend Developer': {
    weights: {
      dsa: 0.25,
      nodejs: 0.25,
      express: 0.15,
      mongodb: 0.15,
      restapis: 0.10,
      projects: 0.10,
    },
    skills: {
      'Node.js': { requiredLevel: 80, core: true },
      'Express.js': { requiredLevel: 80, core: true },
      MongoDB: { requiredLevel: 75, core: true },
      'REST APIs': { requiredLevel: 80, core: true },
      JavaScript: { requiredLevel: 75, core: true },
      DSA: { requiredLevel: 75, core: true },
      Git: { requiredLevel: 70, core: true },
      Python: { requiredLevel: 60, core: false },
      React: { requiredLevel: 60, core: false },
      HTML: { requiredLevel: 60, core: false },
      CSS: { requiredLevel: 60, core: false },
      SQL: { requiredLevel: 65, core: false },
    },
  },
  'Full Stack Developer': {
    weights: {
      dsa: 0.20,
      javascript: 0.20,
      react: 0.15,
      nodejs: 0.15,
      mongodb: 0.10,
      projects: 0.15,
      applications: 0.05,
    },
    skills: {
      JavaScript: { requiredLevel: 80, core: true },
      React: { requiredLevel: 75, core: true },
      'Node.js': { requiredLevel: 75, core: true },
      MongoDB: { requiredLevel: 70, core: true },
      Git: { requiredLevel: 75, core: true },
      DSA: { requiredLevel: 70, core: true },
      'REST APIs': { requiredLevel: 70, core: false },
      'Express.js': { requiredLevel: 70, core: false },
      HTML: { requiredLevel: 70, core: false },
      CSS: { requiredLevel: 70, core: false },
      SQL: { requiredLevel: 65, core: false },
      Python: { requiredLevel: 60, core: false },
    },
  },
  'Data Analyst': {
    weights: {
      python: 0.30,
      sql: 0.30,
      dsa: 0.20,
      projects: 0.15,
      applications: 0.05,
    },
    skills: {
      Python: { requiredLevel: 80, core: true },
      SQL: { requiredLevel: 80, core: true },
      DSA: { requiredLevel: 60, core: true },
      Git: { requiredLevel: 65, core: true },
      JavaScript: { requiredLevel: 60, core: false },
      MongoDB: { requiredLevel: 60, core: false },
    },
  },
  'Software Developer': {
    weights: {
      dsa: 0.35,
      javascript: 0.20,
      projects: 0.25,
      applications: 0.20,
    },
    skills: {
      DSA: { requiredLevel: 80, core: true },
      JavaScript: { requiredLevel: 75, core: true },
      Git: { requiredLevel: 70, core: true },
      Python: { requiredLevel: 65, core: false },
      SQL: { requiredLevel: 65, core: false },
      React: { requiredLevel: 60, core: false },
      'Node.js': { requiredLevel: 60, core: false },
    },
  },
};

export const SUPPORTED_SKILLS = [
  'JavaScript',
  'React',
  'Node.js',
  'Express.js',
  'MongoDB',
  'Python',
  'SQL',
  'HTML',
  'CSS',
  'Git',
  'GitHub',
  'DSA',
  'REST APIs',
  'DevOps',
];

export const getSkillRoleConfig = (targetRole, skillName) => {
  const roleConfig = ROLE_REQUIREMENTS[targetRole] || ROLE_REQUIREMENTS['Backend Developer'];
  const skillDef = roleConfig?.skills?.[skillName];
  if (!skillDef) {
    return { isCore: false, requiredLevel: 60 };
  }
  if (typeof skillDef === 'object') {
    return {
      isCore: Boolean(skillDef.core),
      requiredLevel: skillDef.requiredLevel || 60,
    };
  }
  return { isCore: true, requiredLevel: skillDef };
};
