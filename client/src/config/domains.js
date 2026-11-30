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
      types: [
        { key: 'dsa', label: 'DSA' },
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
      types: [
        { key: 'sql', label: 'SQL' },
        { key: 'python', label: 'Python' },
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
  },
};

export const domains = DOMAINS;

export const DOMAIN_OPTIONS = [
  { key: 'mern', name: 'MERN Developer', description: 'Full-stack web development with React, Node.js, and DSA' },
  { key: 'data_analyst', name: 'Data Analyst', description: 'SQL querying, Python data cleaning, BI dashboards, and analytics' },
];

export const getDomain = (domainKey = 'mern') => {
  if (domainKey === 'data_analyst' || domainKey === 'Data Analyst') {
    return DOMAINS.data_analyst;
  }
  return DOMAINS[domainKey] || DOMAINS.mern;
};

export const getDomainList = () => {
  return Object.values(DOMAINS).map((d) => ({
    key: d.key,
    name: d.name,
    practiceLabel: d.practice.label,
  }));
};

export default DOMAINS;
