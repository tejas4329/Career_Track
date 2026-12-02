import { getDomain } from '../config/domains.js';

export const resolveUserDomainKey = (user) => {
  if (!user) return 'mern';
  return getDomain(
    user.domain || (user.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern')
  ).key;
};

export const getDefaultTargetForDomain = (domainKey) =>
  domainKey === 'data_analyst' ? 100 : 150;

export const buildProfileFormData = (user) => {
  const resolvedDomain = resolveUserDomainKey(user);
  const resolvedRole = getDomain(resolvedDomain).name;
  return {
    name: user?.name || '',
    email: user?.email || '',
    domain: resolvedDomain,
    targetRole: resolvedRole,
    dsaTarget: user?.targets?.dsaProblems || getDefaultTargetForDomain(resolvedDomain),
    bio: user?.bio || '',
    githubUrl: user?.githubUrl || '',
    linkedinUrl: user?.linkedinUrl || '',
    resumeUrl: user?.resumeUrl || '',
  };
};

export const hasProfileFormChanges = (formData, currentUser) => {
  if (!currentUser) return false;
  const baseline = buildProfileFormData(currentUser);
  return (
    formData.domain !== baseline.domain ||
    String(formData.name || '').trim() !== String(baseline.name || '').trim() ||
    Number(formData.dsaTarget || 0) !== Number(baseline.dsaTarget || 0) ||
    String(formData.bio || '') !== String(baseline.bio || '') ||
    String(formData.githubUrl || '').trim() !== String(baseline.githubUrl || '').trim() ||
    String(formData.linkedinUrl || '').trim() !== String(baseline.linkedinUrl || '').trim() ||
    String(formData.resumeUrl || '').trim() !== String(baseline.resumeUrl || '').trim()
  );
};

export const rollbackDomainFields = (formData, previousUser) => {
  const prevDomain = resolveUserDomainKey(previousUser);
  return {
    ...formData,
    domain: prevDomain,
    targetRole: getDomain(prevDomain).name,
    dsaTarget:
      previousUser?.targets?.dsaProblems || getDefaultTargetForDomain(prevDomain),
  };
};

export const getProfileSaveToastMessage = (previousDomain, updatedUser) => {
  const nextDomain = resolveUserDomainKey(updatedUser);
  if (previousDomain && nextDomain !== previousDomain) {
    return `Domain changed to ${getDomain(nextDomain).name}`;
  }
  return 'Profile updated successfully!';
};

