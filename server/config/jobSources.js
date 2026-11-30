/**
 * Live job board sources and configurable filtering keywords.
 * Replace placeholder tokens/sites with verified Greenhouse/Lever company boards.
 */
export const JOB_SOURCES = [
{ company: "GitLab",   provider: "greenhouse", token: "gitlab",     domains: ["mern", "data_analyst"] },
{ company: "Stripe",   provider: "greenhouse", token: "stripe",     domains: ["mern", "data_analyst"] },
{ company: "Spotify",  provider: "lever",      site: "spotify",     domains: ["mern", "data_analyst"] },
];

export const LIVE_JOB_FILTERS = {
  entryLevelKeywords: [
    'intern',
    'graduate',
    'new grad',
    'associate',
    'junior',
    'entry',
    'sde 1',
    'sde-1',
    'trainee',
  ],
  seniorExclusionKeywords: [
    'senior',
    'sr.',
    'staff',
    'principal',
    'lead',
    'manager',
  ],
  locationKeywords: [
    'india',
    'remote',
    'bangalore',
    'bengaluru',
    'hyderabad',
    'pune',
    'mumbai',
    'gurugram',
    'gurgaon',
    'noida',
    'chennai',
    'delhi',
  ],
  domainAdzunaQueries: {
    mern: 'junior software developer react node',
    data_analyst: 'junior data analyst sql python',
  },
  refreshIntervalMs: 6 * 60 * 60 * 1000, // 6 hours
  ttlSeconds: 48 * 60 * 60, // 48 hours
  providerTimeoutMs: 8000, // 8 seconds
};

export default JOB_SOURCES;

