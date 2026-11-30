import { SKILL_ALIASES, normalizeSkillName, getSkillAliases } from './skillAliases.js';

export { SKILL_ALIASES, normalizeSkillName, getSkillAliases };

export const DOMAINS = {
  mern: {
    key: 'mern',
    name: 'MERN Developer',
    weights: {
      practice: 0.30,
      skills: 0.25,
      projects: 0.35,
      applications: 0.10,
    },
    practice: {
      label: 'DSA',
      targetCount: 150,
      catalogSheet: 'core75',
      catalogSheetLabel: 'Core 75',
      topics: [
        'Arrays',
        'Strings',
        'Linked Lists',
        'Trees',
        'Graphs',
        'Dynamic Programming',
        'Stacks & Queues',
        'Hash Maps',
        'Recursion',
        'Binary Search',
      ],
    },
    skills: [
      { name: 'JavaScript', category: 'Language', target: 80, core: true, keywords: ['javascript', 'js', 'es6'] },
      { name: 'React', category: 'Frontend', target: 75, core: true, keywords: ['react', 'jsx', 'frontend'] },
      { name: 'Node.js', category: 'Backend', target: 75, core: true, keywords: ['node', 'nodejs', 'server'] },
      { name: 'MongoDB', category: 'Database', target: 70, core: true, keywords: ['mongo', 'mongodb', 'database'] },
      { name: 'REST APIs', category: 'Backend', target: 70, core: true, keywords: ['rest', 'api', 'express'] },
      { name: 'Git', category: 'Tools', target: 70, core: true, keywords: ['git', 'github'] },
      { name: 'HTML', category: 'Frontend', target: 70, core: false, keywords: ['html'] },
      { name: 'CSS', category: 'Frontend', target: 70, core: false, keywords: ['css', 'tailwind'] },
      { name: 'Express.js', category: 'Backend', target: 70, core: true, keywords: ['express'] },
      { name: 'SQL', category: 'Database', target: 60, core: false, keywords: ['sql'] },
      { name: 'Python', category: 'Language', target: 60, core: false, keywords: ['python'] },
    ],
    projectChecklist: ['deployed', 'auth', 'database', 'tests'],
    interviewTopics: [
      'JavaScript Fundamentals & Event Loop',
      'React Lifecycle & Hooks',
      'Node.js & Express Middleware',
      'Database Modeling & Indexing',
      'DSA & Problem Solving',
    ],
    questionTopics: ['JavaScript', 'React', 'Node.js', 'Express', 'MongoDB', 'REST'],
    suggestionRules: [
      {
        id: 'mern-react-low',
        when: 'skillBelow:React:50',
        message: 'Improve your React skills by building component-driven projects and practicing state management.',
        priority: 'high',
      },
      {
        id: 'mern-node-low',
        when: 'skillBelow:Node.js:50',
        message: 'Strengthen Node.js backend development by designing robust REST APIs and middleware.',
        priority: 'high',
      },
      {
        id: 'mern-dsa-low',
        when: 'practiceBelow:50',
        message: 'Solve more DSA problems to improve placement readiness and pass technical coding rounds.',
        priority: 'medium',
      },
      {
        id: 'mern-no-deployed',
        when: 'noDeployedProject',
        message: 'Deploy at least one full-stack MERN project to Vercel/Render to showcase live working software.',
        priority: 'high',
      },
      {
        id: 'mern-dsa-dp-low',
        when: 'topicBelow:Dynamic Programming:2',
        message: 'Practice dynamic programming patterns (knapsack, memoization) to conquer hard interview rounds.',
        priority: 'medium',
      },
      {
        id: 'mern-no-apps',
        when: 'noApplications',
        message: 'Start applying to junior MERN or full-stack software engineer roles to build pipeline momentum.',
        priority: 'low',
      },
    ],
  },
  data_analyst: {
    key: 'data_analyst',
    name: 'Data Analyst',
    weights: {
      practice: 0.25,
      skills: 0.30,
      projects: 0.35,
      applications: 0.10,
    },
    practice: {
      label: 'SQL and Python practice',
      targetCount: 100,
      catalogSheet: 'sql30',
      catalogSheetLabel: 'SQL 30',
      topics: [
        'Joins',
        'Aggregation',
        'Window functions',
        'Subqueries',
        'Pandas',
        'Data cleaning',
      ],
    },
    skills: [
      { name: 'SQL', category: 'Querying', target: 80, core: true, keywords: ['sql', 'postgres', 'mysql', 'queries'] },
      { name: 'Excel', category: 'Spreadsheets', target: 75, core: true, keywords: ['excel', 'sheets', 'vlookup', 'pivot tables'] },
      { name: 'Python (pandas)', category: 'Programming', target: 80, core: true, keywords: ['python', 'pandas', 'numpy'] },
      { name: 'Power BI', category: 'BI & Visualization', target: 75, core: true, keywords: ['power bi', 'tableau', 'dashboard', 'bi'] },
      { name: 'Statistics', category: 'Mathematics', target: 70, core: true, keywords: ['stats', 'statistics', 'hypothesis testing', 'probability'] },
      { name: 'Data cleaning', category: 'Data Preparation', target: 75, core: true, keywords: ['data cleaning', 'etl', 'wrangling'] },
    ],
    projectChecklist: ['data cleaning', 'visualizations', 'insights summary', 'published link'],
    interviewTopics: [
      'SQL Queries & Window Functions',
      'Data Wrangling with Pandas',
      'Statistical Significance & A/B Testing',
      'Dashboard Design & Storytelling',
      'Business Metrics & KPIs',
    ],
    questionTopics: ['SQL', 'Statistics', 'Excel', 'Python-pandas', 'Metrics'],
    suggestionRules: [
      {
        id: 'da-sql-low',
        when: 'skillBelow:SQL:50',
        message: 'Sharpen SQL querying skills focusing on joins, window functions, and complex aggregations.',
        priority: 'high',
      },
      {
        id: 'da-pandas-low',
        when: 'skillBelow:Python (pandas):50',
        message: 'Practice pandas DataFrame transformations, handling missing data, and exploratory analysis.',
        priority: 'high',
      },
      {
        id: 'da-window-func-low',
        when: 'topicBelow:Window functions:2',
        message: 'Master SQL window functions (ROW_NUMBER, RANK, DENSE_RANK, LAG/LEAD) for advanced analytical queries.',
        priority: 'high',
      },
      {
        id: 'da-no-deployed',
        when: 'noDeployedProject',
        message: 'Publish your interactive Power BI or Tableau dashboard or notebook report with a public link.',
        priority: 'high',
      },
      {
        id: 'da-practice-low',
        when: 'practiceBelow:30',
        message: 'Solve more SQL and Python practice exercises to build confidence in technical assessments.',
        priority: 'medium',
      },
      {
        id: 'da-no-apps',
        when: 'noApplications',
        message: 'Begin applying to Data Analyst, BI Analyst, and Product Analytics internships and full-time roles.',
        priority: 'low',
      },
    ],
  },
};

export const domains = DOMAINS;

/**
 * Retrieve domain configuration by key with fallback to mern
 * @param {string} domainKey
 * @returns {Object}
 */
export const getDomain = (domainKey = 'mern') => {
  return DOMAINS[domainKey] || DOMAINS.mern;
};

/**
 * Return array of available domains for UI pickers
 * @returns {Array<{ key: string, name: string }>}
 */
export const getDomainList = () => {
  return Object.values(DOMAINS).map((d) => ({
    key: d.key,
    name: d.name,
    practiceLabel: d.practice.label,
  }));
};

/**
 * Seed missing domain skills into user skills array without overwriting existing data
 * @param {Array} currentSkills
 * @param {string} domainKey
 * @returns {Array}
 */
export const seedMissingDomainSkills = (currentSkills = [], domainKey = 'mern') => {
  const domain = getDomain(domainKey);
  const existingNames = new Set(
    (currentSkills || [])
      .map((s) => normalizeSkillName(typeof s === 'string' ? s : s?.name).toLowerCase())
      .filter(Boolean)
  );

  const merged = Array.isArray(currentSkills) ? [...currentSkills] : [];

  domain.skills.forEach((skill) => {
    const normalizedLower = normalizeSkillName(skill.name).toLowerCase();
    if (!existingNames.has(normalizedLower)) {
      merged.push({
        name: skill.name,
        rating: 'Beginner',
      });
      existingNames.add(normalizedLower);
    }
  });

  return merged;
};

export default DOMAINS;
