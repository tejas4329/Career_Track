export const detectStaleData = (user, dsaProblems = [], projects = [], applications = []) => {
  const staleNotices = [];
  const now = new Date();

  // 1. DSA Inactivity Threshold (7 days)
  const solvedProblems = dsaProblems
    .filter((p) => p.status === 'Solved' && p.solvedDate)
    .sort((a, b) => new Date(b.solvedDate) - new Date(a.solvedDate));

  if (solvedProblems.length > 0) {
    const lastSolvedDate = new Date(solvedProblems[0].solvedDate);
    const diffDays = Math.floor((now - lastSolvedDate) / (1000 * 60 * 60 * 24));
    if (diffDays >= 7) {
      staleNotices.push({
        id: 'stale-dsa',
        category: 'DSA Practice',
        message: `You haven't solved a DSA problem in ${diffDays} days. Keep up your algorithm consistency!`,
        actionUrl: '/dsa',
        actionLabel: 'Solve DSA Problem',
      });
    }
  } else if (dsaProblems.length > 0) {
    staleNotices.push({
      id: 'stale-dsa-none-solved',
      category: 'DSA Practice',
      message: 'You have tracked problems, but none are marked Solved yet.',
      actionUrl: '/dsa',
      actionLabel: 'Update DSA Status',
    });
  }

  // 2. Application Inactivity Threshold (14 days)
  const sortedApps = [...applications].sort((a, b) => new Date(b.dateApplied) - new Date(a.dateApplied));
  if (sortedApps.length > 0) {
    const lastAppDate = new Date(sortedApps[0].dateApplied);
    const diffDays = Math.floor((now - lastAppDate) / (1000 * 60 * 60 * 24));
    if (diffDays >= 14) {
      staleNotices.push({
        id: 'stale-applications',
        category: 'Applications',
        message: `No new job applications recorded in the last ${diffDays} days. Check active placement openings!`,
        actionUrl: '/applications',
        actionLabel: 'Add Application',
      });
    }
  }

  // 3. Project Inactivity Threshold (14 days)
  const sortedProjects = [...projects].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  if (sortedProjects.length > 0) {
    const lastProjectDate = new Date(sortedProjects[0].updatedAt);
    const diffDays = Math.floor((now - lastProjectDate) / (1000 * 60 * 60 * 24));
    if (diffDays >= 14) {
      staleNotices.push({
        id: 'stale-projects',
        category: 'Projects',
        message: `Your project portfolio hasn't been updated in ${diffDays} days. Add ongoing features or GitHub links.`,
        actionUrl: '/projects',
        actionLabel: 'Update Portfolio',
      });
    }
  }

  // 4. Profile Inactivity Threshold (30 days)
  if (user.updatedAt) {
    const diffDays = Math.floor((now - new Date(user.updatedAt)) / (1000 * 60 * 60 * 24));
    if (diffDays >= 30) {
      staleNotices.push({
        id: 'stale-profile',
        category: 'Profile',
        message: `Your profile hasn't been updated recently (${diffDays} days ago). Ensure your resume link is fresh!`,
        actionUrl: '/profile',
        actionLabel: 'Edit Profile',
      });
    }
  }

  return staleNotices;
};
