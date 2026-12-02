export const USER_RESOURCE_LIMITS = {
  dsaProblems: 500,
  applications: 200,
  goals: 100,
  projects: 100,
  certifications: 50,
  roundsPerApplication: 30,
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

