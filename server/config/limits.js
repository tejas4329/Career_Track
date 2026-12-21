export const USER_RESOURCE_LIMITS = {
  dsaProblems: 500,
  applications: 200,
  goals: 100,
  projects: 100,
  certifications: 50,
  roundsPerApplication: 30,
  resumes: 30,
};

export const MAX_RESUME_PDF_BYTES = 2 * 1024 * 1024; // 2 MB

export const JOB_REPORT_RULES = {
  brokenThreshold: 3,
  maxReportedByStored: 100,
};

export const RATE_LIMIT_CONFIG = {
  auth: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 25,
    message: 'Too many authentication attempts. Please try again later.',
  },
  api: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 1200,
    message: 'Too many requests. Please slow down and try again.',
  },
  settingsUpdate: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 20,
    message: 'Too many account settings update attempts. Please try again later.',
  },
  passwordChange: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10,
    message: 'Too many password change attempts. Please wait before trying again.',
  },
  accountDelete: {
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 5,
    message: 'Too many account deletion attempts. Please try again later.',
  },
  demoReset: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10,
    message: 'Too many demo reset requests. Please try again later.',
  },
  jobReport: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 15,
    message: 'Too many broken-link reports. Please try again later.',
  },
  admin: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 15,
    message: 'Too many admin requests. Please try again later.',
  },
};

export const DEMO_EMAILS = new Set([
  'demo@careertrack.dev',
  'analyst@careertrack.dev',
]);

export const isDemoEmail = (email = '') => DEMO_EMAILS.has(String(email).trim().toLowerCase());

/**
 * Checks whether a user has reached the allowed document count for a collection.
 * Returns null if under limit, or an error { status, message } if exceeded.
 */
export const checkUserResourceLimit = async (Model, userId, maxCount, resourceLabel) => {
  const count = await Model.countDocuments({ userId });
  if (count >= maxCount) {
    return {
      status: 400,
      message: `Limit reached: you can store up to ${maxCount} ${resourceLabel}. Delete older items to add more.`,
    };
  }
  return null;
};

