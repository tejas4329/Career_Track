import { SUPPORTED_SKILLS, IMPLIED_SKILLS, getSkillRoleConfig } from '../config/roleRequirements.js';

// Helper to check if a project directly matches a skill
const matchesDirectSkill = (proj, lowerSkill) => {
  const techMatch =
    proj.technologies &&
    proj.technologies.some((t) => {
      const lowerT = t.toLowerCase().trim();
      if (lowerT === lowerSkill) return true;
      if (lowerSkill === 'express.js' && lowerT === 'express') return true;
      if (lowerSkill === 'express' && lowerT === 'express.js') return true;
      if (lowerSkill === 'react' && lowerT === 'react.js') return true;
      if (lowerSkill === 'node.js' && lowerT === 'nodejs') return true;
      if (lowerSkill === 'git' && lowerT.includes('github')) return false;
      if (lowerT === 'git' && lowerSkill.includes('github')) return false;
      return (
        (lowerT.length > 3 && lowerSkill.includes(lowerT)) ||
        (lowerSkill.length > 3 && lowerT.includes(lowerSkill))
      );
    });

  const descMatch = proj.description && proj.description.toLowerCase().includes(lowerSkill);
  return Boolean(techMatch || descMatch);
};

// Helper to check if a project matches an implied skill source
const matchesImpliedSource = (proj, source) => {
  if (source === 'GitHub URL') {
    return Boolean(proj.githubUrl && proj.githubUrl.trim() !== '');
  }

  const lowerSource = source.toLowerCase().trim();
  const techMatch =
    proj.technologies &&
    proj.technologies.some((t) => {
      const lowerT = t.toLowerCase().trim();
      if (lowerT === lowerSource) return true;
      if (lowerSource === 'express' && (lowerT === 'express.js' || lowerT === 'express')) return true;
      if (lowerSource === 'express.js' && (lowerT === 'express' || lowerT === 'express.js')) return true;
      if (lowerSource === 'tailwind css' && (lowerT === 'tailwind' || lowerT === 'tailwindcss')) return true;
      return (
        (lowerT.length > 3 && lowerSource.includes(lowerT)) ||
        (lowerSource.length > 3 && lowerT.includes(lowerSource))
      );
    });

  const descMatch = proj.description && proj.description.toLowerCase().includes(lowerSource);
  return Boolean(techMatch || descMatch);
};

export const calculateSkillLevels = (user = {}, projects = [], dsaProblems = [], certifications = []) => {
  const skillResults = {};
  const targetRole = user?.targetRole || 'Backend Developer';

  SUPPORTED_SKILLS.forEach((skillName) => {
    let evidencePoints = 0;
    const evidenceList = [];
    const lowerSkill = skillName.toLowerCase();

    // 1. Projects Evidence (Direct & Implied)
    // Find which sources in IMPLIED_SKILLS imply this skillName
    const implyingSources = [];
    Object.entries(IMPLIED_SKILLS).forEach(([source, impliedList]) => {
      if (impliedList.some((s) => s.toLowerCase() === lowerSkill)) {
        implyingSources.push(source);
      }
    });

    let directMatchCount = 0;
    let directCompletedCount = 0;
    let totalProjectPoints = 0;

    // Source -> project count for supporting evidence text
    const sourceProjectCounts = {};
    implyingSources.forEach((src) => {
      sourceProjectCounts[src] = 0;
    });

    projects.forEach((proj) => {
      const isDirect = matchesDirectSkill(proj, lowerSkill);
      let isImplied = false;

      implyingSources.forEach((src) => {
        if (matchesImpliedSource(proj, src)) {
          isImplied = true;
          sourceProjectCounts[src] = (sourceProjectCounts[src] || 0) + 1;
        }
      });

      // Direct match credit: 15 base + 10 if completed + 5 if repo/live link
      const directCredit =
        15 + (proj.status === 'Completed' ? 10 : 0) + (proj.githubUrl || proj.liveUrl ? 5 : 0);

      if (isDirect) {
        directMatchCount++;
        if (proj.status === 'Completed') directCompletedCount++;
        totalProjectPoints += directCredit;
      } else if (isImplied) {
        // Implied match gives partial credit (half the credit of a direct match)
        totalProjectPoints += directCredit * 0.5;
      }
    });

    const cappedProjectPoints = Math.min(40, totalProjectPoints);
    evidencePoints += cappedProjectPoints;

    if (directMatchCount > 0) {
      evidenceList.push(`Used in ${directMatchCount} project(s) (${directCompletedCount} completed)`);
    }

    // Add implied evidence in supporting evidence list
    implyingSources.forEach((src) => {
      const count = sourceProjectCounts[src];
      if (count > 0) {
        evidenceList.push(`Implied by ${src} (${count} ${count === 1 ? 'project' : 'projects'})`);
      }
    });

    // 2. DSA Evidence (for DSA and problem solving)
    if (lowerSkill === 'dsa' || lowerSkill === 'algorithm' || lowerSkill === 'problem solving') {
      const solvedCount = dsaProblems.filter((p) => p.status === 'Solved').length;
      const easyCount = dsaProblems.filter((p) => p.status === 'Solved' && p.difficulty === 'Easy').length;
      const mediumCount = dsaProblems.filter((p) => p.status === 'Solved' && p.difficulty === 'Medium').length;
      const hardCount = dsaProblems.filter((p) => p.status === 'Solved' && p.difficulty === 'Hard').length;

      const uniqueTopics = new Set(dsaProblems.filter((p) => p.status === 'Solved').map((p) => p.topic)).size;

      if (solvedCount > 0) {
        const dsaPoints = Math.min(40, easyCount * 2 + mediumCount * 4 + hardCount * 7 + uniqueTopics * 3);
        evidencePoints += dsaPoints;
        evidenceList.push(`Solved ${solvedCount} problem(s) across ${uniqueTopics} topic(s)`);
      }
    }

    // 3. Certifications Evidence
    const certList = certifications || user?.certifications || [];
    let certMatchCount = 0;
    certList.forEach((cert) => {
      const nameMatch = cert.name && cert.name.toLowerCase().includes(lowerSkill);
      const skillMatch = cert.relatedSkills && cert.relatedSkills.some((s) => s.toLowerCase().includes(lowerSkill));
      if (nameMatch || skillMatch) {
        certMatchCount++;
      }
    });

    if (certMatchCount > 0) {
      const certPoints = Math.min(30, certMatchCount * 20);
      evidencePoints += certPoints;
      evidenceList.push(`Verified in ${certMatchCount} certification(s)`);
    }

    // 4. Optional Self Rating Evidence
    const selfRatingObj = (user?.skills || []).find(
      (s) => typeof s === 'object' && s.name && s.name.toLowerCase() === lowerSkill
    );
    const selfRatingString = typeof selfRatingObj === 'object' ? selfRatingObj.rating : null;

    if (selfRatingString) {
      let selfPoints = 10;
      if (selfRatingString === 'Intermediate') selfPoints = 20;
      if (selfRatingString === 'Advanced') selfPoints = 30;
      evidencePoints += selfPoints;
      evidenceList.push(`Self-rating: ${selfRatingString}`);
    }

    // Default if no evidence
    if (evidenceList.length === 0) {
      evidenceList.push('No project or certification proof logged yet');
    }

    const calculatedLevel = Math.min(100, Math.round(evidencePoints));
    const { isCore, requiredLevel } = getSkillRoleConfig(targetRole, skillName);

    skillResults[skillName] = {
      name: skillName,
      calculatedLevel,
      selfRating: selfRatingString || 'Not Set',
      evidence: evidenceList,
      isCore,
      core: isCore,
      requiredLevel,
    };
  });

  return skillResults;
};
