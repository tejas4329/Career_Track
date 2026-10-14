import { SUPPORTED_SKILLS } from '../config/roleRequirements.js';

export const calculateSkillLevels = (user, projects = [], dsaProblems = [], certifications = []) => {
  const skillResults = {};

  SUPPORTED_SKILLS.forEach((skillName) => {
    let evidencePoints = 0;
    const evidenceList = [];

    const lowerSkill = skillName.toLowerCase();

    // 1. Projects Evidence
    let projectMatchCount = 0;
    let projectCompletedCount = 0;
    let repoLinkCount = 0;

    projects.forEach((proj) => {
      const techMatch = proj.technologies && proj.technologies.some((t) => t.toLowerCase().includes(lowerSkill) || lowerSkill.includes(t.toLowerCase()));
      const descMatch = proj.description && proj.description.toLowerCase().includes(lowerSkill);

      if (techMatch || descMatch) {
        projectMatchCount++;
        if (proj.status === 'Completed') projectCompletedCount++;
        if (proj.githubUrl || proj.liveUrl) repoLinkCount++;
      }
    });

    if (projectMatchCount > 0) {
      const projectPoints = Math.min(40, projectMatchCount * 15 + projectCompletedCount * 10 + repoLinkCount * 5);
      evidencePoints += projectPoints;
      evidenceList.push(`Used in ${projectMatchCount} project(s) (${projectCompletedCount} completed)`);
    }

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
    const certList = certifications || user.certifications || [];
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
    const selfRatingObj = (user.skills || []).find(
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

    skillResults[skillName] = {
      name: skillName,
      calculatedLevel,
      selfRating: selfRatingString || 'Not Set',
      evidence: evidenceList,
    };
  });

  return skillResults;
};
