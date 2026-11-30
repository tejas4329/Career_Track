import { SUPPORTED_SKILLS as LEGACY_SUPPORTED_SKILLS, IMPLIED_SKILLS, getSkillRoleConfig } from '../config/roleRequirements.js';
import { DOMAINS, getDomain } from '../config/domains.js';
import { normalizeSkillName, getSkillAliases } from '../config/skillAliases.js';

export const SUPPORTED_SKILLS = [
  ...LEGACY_SUPPORTED_SKILLS,
  'Excel',
  'Python (pandas)',
  'Power BI',
  'Statistics',
  'Data cleaning',
];

// Helper to check if a project directly matches a skill
const matchesDirectSkill = (proj, skillName) => {
  const canonicalLower = normalizeSkillName(skillName).toLowerCase();
  const lowerSkill = skillName.toLowerCase();
  const aliases = getSkillAliases(skillName);

  const techMatch =
    proj.technologies &&
    proj.technologies.some((t) => {
      const lowerT = t.toLowerCase().trim();
      const normalizedT = normalizeSkillName(t).toLowerCase();
      if (normalizedT === canonicalLower || lowerT === lowerSkill) return true;
      if (aliases.includes(lowerT)) return true;
      if (lowerSkill === 'react' && lowerT === 'react.js') return true;
      if (lowerSkill === 'python (pandas)' && (lowerT === 'pandas' || lowerT === 'python (pandas)' || lowerT === 'python')) return true;
      if (lowerSkill === 'power bi' && (lowerT === 'powerbi' || lowerT === 'power bi' || lowerT === 'tableau')) return true;
      if (lowerSkill === 'excel' && (lowerT === 'excel' || lowerT === 'sheets' || lowerT === 'spreadsheets' || lowerT === 'vlookup')) return true;
      if (lowerSkill === 'statistics' && (lowerT === 'stats' || lowerT === 'statistics' || lowerT === 'probability')) return true;
      if (lowerSkill === 'data cleaning' && (lowerT === 'data cleaning' || lowerT === 'cleaning' || lowerT === 'etl' || lowerT === 'wrangling')) return true;
      if (lowerSkill === 'sql' && (normalizedT === 'postgresql' || lowerT === 'sql' || lowerT === 'mysql')) return true;
      if (lowerSkill === 'git' && lowerT.includes('github')) return false;
      if (lowerT === 'git' && lowerSkill.includes('github')) return false;
      return (
        (lowerT.length > 3 && canonicalLower.includes(lowerT)) ||
        (canonicalLower.length > 3 && lowerT.includes(canonicalLower))
      );
    });

  const lowerDesc = proj.description ? proj.description.toLowerCase() : '';
  const descMatch = lowerDesc && aliases.some((alias) => lowerDesc.includes(alias));
  return Boolean(techMatch || descMatch);
};

// Helper to check if a project matches an implied skill source
const matchesImpliedSource = (proj, source) => {
  if (source === 'GitHub URL') {
    return Boolean(proj.githubUrl && proj.githubUrl.trim() !== '');
  }

  const lowerSource = source.toLowerCase().trim();
  const normSource = normalizeSkillName(source).toLowerCase();
  const sourceAliases = getSkillAliases(source);

  const techMatch =
    proj.technologies &&
    proj.technologies.some((t) => {
      const lowerT = t.toLowerCase().trim();
      const normalizedT = normalizeSkillName(t).toLowerCase();
      if (normalizedT === normSource || lowerT === lowerSource) return true;
      if (sourceAliases.includes(lowerT)) return true;
      if (lowerSource === 'tailwind css' && (lowerT === 'tailwind' || lowerT === 'tailwindcss')) return true;
      return (
        (lowerT.length > 3 && normSource.includes(lowerT)) ||
        (normSource.length > 3 && lowerT.includes(normSource))
      );
    });

  const lowerDesc = proj.description ? proj.description.toLowerCase() : '';
  const descMatch = lowerDesc && sourceAliases.some((alias) => lowerDesc.includes(alias));
  return Boolean(techMatch || descMatch);
};

export const calculateSkillLevels = (
  user = {},
  projects = [],
  dsaProblems = [],
  certifications = [],
  domainOrKey = null
) => {
  const skillResults = {};
  const hasExplicitDomain = Boolean(
    domainOrKey ||
      (user?.domain && DOMAINS[user.domain]) ||
      user?.targetRole === 'MERN Developer' ||
      user?.targetRole === 'Data Analyst'
  );

  const domainKey =
    domainOrKey?.key ||
    (typeof domainOrKey === 'string' ? domainOrKey : user?.domain) ||
    (user?.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern');
  const domain = getDomain(domainKey);
  const targetRole = hasExplicitDomain ? domain.name : user?.targetRole || 'Backend Developer';

  // In domain mode, evaluate strictly the selected domain's skills; keep legacy list only for legacy callers
  const domainSkillNames = (domain?.skills || []).map((s) => normalizeSkillName(s.name));
  const userSkillNames = (user?.skills || [])
    .map((s) => normalizeSkillName(typeof s === 'string' ? s : s?.name))
    .filter(Boolean);
  const skillsToProcess = hasExplicitDomain
    ? Array.from(new Set(domainSkillNames))
    : Array.from(new Set([...LEGACY_SUPPORTED_SKILLS, ...userSkillNames]));

  skillsToProcess.forEach((skillName) => {
    let evidencePoints = 0;
    const evidenceList = [];
    const lowerSkill = skillName.toLowerCase();
    const canonicalLower = normalizeSkillName(skillName).toLowerCase();
    const skillAliases = getSkillAliases(skillName);

    // 1. Projects Evidence (Direct & Implied), deduplicating alias implying sources
    const implyingSources = [];
    const seenSourceNorms = new Set();
    Object.entries(IMPLIED_SKILLS).forEach(([source, impliedList]) => {
      const matchesTarget = impliedList.some((s) => normalizeSkillName(s).toLowerCase() === canonicalLower);
      if (matchesTarget) {
        const normSource = normalizeSkillName(source).toLowerCase();
        if (!seenSourceNorms.has(normSource)) {
          seenSourceNorms.add(normSource);
          implyingSources.push(source);
        }
      }
    });

    let directMatchCount = 0;
    let directCompletedCount = 0;
    let totalProjectPoints = 0;

    const sourceProjectCounts = {};
    implyingSources.forEach((src) => {
      sourceProjectCounts[src] = 0;
    });

    projects.forEach((proj) => {
      const isDirect = matchesDirectSkill(proj, skillName);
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

    implyingSources.forEach((src) => {
      const count = sourceProjectCounts[src];
      if (count > 0) {
        evidenceList.push(`Implied by ${src} (${count} ${count === 1 ? 'project' : 'projects'})`);
      }
    });

    // 2. Practice/Problem Evidence
    // DSA practice evidence
    if (lowerSkill === 'dsa' || lowerSkill === 'algorithm' || lowerSkill === 'problem solving') {
      const dsaList = dsaProblems.filter((p) => !p.type || p.type === 'dsa');
      const solvedCount = dsaList.filter((p) => p.status === 'Solved').length;
      const easyCount = dsaList.filter((p) => p.status === 'Solved' && p.difficulty === 'Easy').length;
      const mediumCount = dsaList.filter((p) => p.status === 'Solved' && p.difficulty === 'Medium').length;
      const hardCount = dsaList.filter((p) => p.status === 'Solved' && p.difficulty === 'Hard').length;
      const uniqueTopics = new Set(dsaList.filter((p) => p.status === 'Solved').map((p) => p.topic)).size;

      if (solvedCount > 0) {
        const dsaPoints = Math.min(40, easyCount * 2 + mediumCount * 4 + hardCount * 7 + uniqueTopics * 3);
        evidencePoints += dsaPoints;
        evidenceList.push(`Solved ${solvedCount} problem(s) across ${uniqueTopics} topic(s)`);
      }
    }

    // SQL practice evidence
    if (lowerSkill === 'sql') {
      const sqlProblems = dsaProblems.filter(
        (p) =>
          p.type === 'sql' ||
          ['joins', 'aggregation', 'window functions', 'subqueries'].includes(p.topic?.toLowerCase())
      );
      const solvedSql = sqlProblems.filter((p) => p.status === 'Solved').length;
      if (solvedSql > 0) {
        const pts = Math.min(40, solvedSql * 6);
        evidencePoints += pts;
        evidenceList.push(`Solved ${solvedSql} SQL query exercise(s)`);
      }
    }

    // Python (pandas) practice evidence
    if (lowerSkill === 'python (pandas)' || lowerSkill === 'pandas') {
      const pyProblems = dsaProblems.filter(
        (p) => p.type === 'python' || ['pandas', 'data cleaning'].includes(p.topic?.toLowerCase())
      );
      const solvedPy = pyProblems.filter((p) => p.status === 'Solved').length;
      if (solvedPy > 0) {
        const pts = Math.min(40, solvedPy * 6);
        evidencePoints += pts;
        evidenceList.push(`Solved ${solvedPy} Python/Pandas exercise(s)`);
      }
    }

    // 3. Certifications Evidence
    const certList = certifications || user?.certifications || [];
    let certMatchCount = 0;
    certList.forEach((cert) => {
      const lowerCertName = cert.name ? cert.name.toLowerCase() : '';
      const nameMatch = lowerCertName && skillAliases.some((alias) => lowerCertName.includes(alias));
      const skillMatch =
        cert.relatedSkills &&
        cert.relatedSkills.some((s) => {
          const lowerRel = s.toLowerCase().trim();
          const normRel = normalizeSkillName(s).toLowerCase();
          return (
            normRel === canonicalLower ||
            skillAliases.includes(lowerRel) ||
            lowerRel.includes(canonicalLower)
          );
        });
      if (nameMatch || skillMatch) {
        certMatchCount++;
      }
    });

    if (certMatchCount > 0) {
      const certPoints = Math.min(30, certMatchCount * 20);
      evidencePoints += certPoints;
      evidenceList.push(`Verified in ${certMatchCount} certification(s)`);
    }

    // 4. Optional Self Rating Evidence (prefer exact canonical entry, fallback to normalized alias)
    const userSkillEntries = (user?.skills || []).filter((s) => typeof s === 'object' && s.name);
    const selfRatingObj =
      userSkillEntries.find((s) => s.name.toLowerCase() === lowerSkill) ||
      userSkillEntries.find((s) => normalizeSkillName(s.name).toLowerCase() === canonicalLower);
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

    const dedupedEvidence = Array.from(new Set(evidenceList));
    const calculatedLevel = Math.min(100, Math.round(evidencePoints));

    // Determine isCore and requiredLevel from domain if present, else fallback
    const domainSkill = domain?.skills?.find(
      (s) => normalizeSkillName(s.name).toLowerCase() === canonicalLower
    );
    let isCore, requiredLevel;
    if (domainSkill) {
      isCore = Boolean(domainSkill.core);
      requiredLevel = domainSkill.target || 75;
    } else {
      const conf = getSkillRoleConfig(targetRole, skillName);
      isCore = conf.isCore;
      requiredLevel = conf.requiredLevel;
    }

    skillResults[skillName] = {
      name: skillName,
      calculatedLevel,
      selfRating: selfRatingString || 'Not Set',
      evidence: dedupedEvidence,
      isCore,
      core: isCore,
      requiredLevel,
    };
  });

  return skillResults;
};
