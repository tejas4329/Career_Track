import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import CatalogJob from '../models/CatalogJob.js';
import Application from '../models/Application.js';
import { getDomain, normalizeSkillName } from '../config/domains.js';
import { logActivity } from '../utils/createActivity.js';
import { slugifyTitle } from './catalogService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_CATALOG_JOBS_PATH = path.join(__dirname, '../data/catalogJobs.json');

export const parseCatalogJobsData = (rawList = []) => {
  if (!Array.isArray(rawList)) return [];

  return rawList
    .filter((item) => item && item.company && item.title)
    .map((item, idx) => {
      const slug = item.slug
        ? slugifyTitle(item.slug)
        : slugifyTitle(`${item.company}-${item.title}`);

      return {
        company: String(item.company).trim(),
        slug,
        title: String(item.title).trim(),
        domain: item.domain === 'data_analyst' ? 'data_analyst' : 'mern',
        location: String(item.location || 'Remote / India').trim(),
        level: String(item.level || 'Entry Level').trim(),
        skills: Array.isArray(item.skills)
          ? item.skills.map((s) => String(s).trim()).filter(Boolean)
          : [],
        url: String(item.url || '').trim(),
        notes: String(item.notes || '').trim(),
        active: item.active !== false,
        order: typeof item.order === 'number' ? item.order : idx + 1,
      };
    });
};

/**
 * Calculate job matchScore (0-100) from job skills and the user's calculated skill levels.
 * Returns matchScore: null when the job has no skills to compare against.
 */
export const calculateJobMatchScore = (
  jobSkills = [],
  calculatedSkills = {},
  domainOrKey = 'mern'
) => {
  const domain =
    typeof domainOrKey === 'object' && domainOrKey?.skills
      ? domainOrKey
      : getDomain(domainOrKey);

  const normalizedUnique = [];
  const seen = new Set();
  for (const raw of jobSkills || []) {
    const norm = normalizeSkillName(raw);
    if (!norm) continue;
    const key = norm.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      normalizedUnique.push(norm);
    }
  }

  if (normalizedUnique.length === 0) {
    return {
      matchScore: null,
      matchedSkills: [],
      missingSkills: [],
    };
  }

  // Build case-insensitive lookup over user's calculatedSkills
  const calcMap = new Map();
  Object.entries(calculatedSkills || {}).forEach(([k, v]) => {
    const normKey = normalizeSkillName(v?.name || k).toLowerCase();
    calcMap.set(normKey, v?.calculatedLevel ?? 0);
  });

  const targetMap = new Map();
  (domain?.skills || []).forEach((s) => {
    targetMap.set(normalizeSkillName(s.name).toLowerCase(), s.target || 70);
  });

  let fitSum = 0;
  const matchedSkills = [];
  const missingSkills = [];

  for (const skillName of normalizedUnique) {
    const lower = skillName.toLowerCase();
    const currentLevel = calcMap.get(lower) ?? 0;
    const targetLevel = targetMap.get(lower) || 70;
    const fit = Math.min(1, currentLevel / targetLevel);
    fitSum += fit;

    if (currentLevel > 0) {
      matchedSkills.push(skillName);
    } else {
      missingSkills.push(skillName);
    }
  }

  const matchScore = Math.min(
    100,
    Math.round((fitSum / normalizedUnique.length) * 100)
  );

  return {
    matchScore,
    matchedSkills,
    missingSkills,
  };
};

/**
 * Filter catalog jobs in memory by search, location, level, and broken flag.
 */
export const filterCatalogJobs = (
  jobs = [],
  { search = '', location = '', level = '', hideBroken = false } = {}
) => {
  const searchLower = String(search || '').trim().toLowerCase();
  const locationLower = String(location || '').trim().toLowerCase();
  const levelLower = String(level || '').trim().toLowerCase();

  return jobs.filter((job) => {
    if (hideBroken && (job.isBroken || job.hasReported)) return false;
    if (locationLower && !(job.location || '').toLowerCase().includes(locationLower)) {
      return false;
    }
    if (levelLower && (job.level || '').toLowerCase() !== levelLower) {
      return false;
    }
    if (searchLower) {
      const haystack = [
        job.company,
        job.title,
        job.location,
        job.notes,
        ...(job.skills || []),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(searchLower)) return false;
    }
    return true;
  });
};

/**
 * Check whether an existing user Application already corresponds to a catalog job.
 */
export const findDuplicateSavedApplication = (existingApps = [], catalogJob = {}) => {
  const catalogIdStr = catalogJob?._id ? String(catalogJob._id) : null;
  const targetCompany = String(catalogJob?.company || '').trim().toLowerCase();
  const targetTitle = String(catalogJob?.title || '').trim().toLowerCase();
  const targetUrl = String(catalogJob?.url || '').trim().toLowerCase();

  return (
    existingApps.find((app) => {
      if (catalogIdStr && app.catalogJobId && String(app.catalogJobId) === catalogIdStr) {
        return true;
      }
      const sameCompany = String(app.company || '').trim().toLowerCase() === targetCompany;
      const sameRole = String(app.role || '').trim().toLowerCase() === targetTitle;
      const appUrl = String(app.jobUrl || '').trim().toLowerCase();
      if (sameCompany && sameRole && (!targetUrl || !appUrl || appUrl === targetUrl)) {
        return true;
      }
      return false;
    }) || null
  );
};

/**
 * Seed curated catalog jobs from server/data/catalogJobs.json via upsert by slug.
 * Never touches user applications or user records.
 */
export const seedCatalogJobsFromFile = async (
  filePath = DEFAULT_CATALOG_JOBS_PATH
) => {
  const rawContent = await fs.readFile(filePath, 'utf-8');
  const rawJson = JSON.parse(rawContent);
  const records = parseCatalogJobsData(rawJson);

  if (records.length === 0) {
    return { total: 0, upsertedCount: 0, modifiedCount: 0, matchedCount: 0 };
  }

  const ops = records.map((record) => ({
    updateOne: {
      filter: { slug: record.slug },
      update: {
        $set: record,
        $setOnInsert: { brokenReports: 0, reportedBy: [], isBroken: false, lastReportedAt: null },
      },
      upsert: true,
    },
  }));

  const result = await CatalogJob.bulkWrite(ops, { ordered: false });

  return {
    total: records.length,
    upsertedCount: result.upsertedCount || 0,
    modifiedCount: result.modifiedCount || 0,
    matchedCount: result.matchedCount || 0,
  };
};

/**
 * Idempotently save a CatalogJob into the user's Applications as status "Saved".
 */
export const saveCatalogJobForUser = async (userId, catalogJob) => {
  const existingApps = await Application.find({
    userId,
    $or: [
      { catalogJobId: catalogJob._id },
      { company: catalogJob.company, role: catalogJob.title },
    ],
  });

  const duplicate = findDuplicateSavedApplication(existingApps, catalogJob);
  if (duplicate) {
    return { application: duplicate, created: false };
  }

  try {
    const application = await Application.create({
      userId,
      company: catalogJob.company,
      role: catalogJob.title,
      jobUrl: catalogJob.url || '',
      location: catalogJob.location || '',
      dateApplied: null,
      status: 'Saved',
      source: 'catalog',
      catalogJobId: catalogJob._id,
      notes: catalogJob.notes || '',
      interviewRounds: [],
    });

    await logActivity(
      userId,
      'application',
      'created',
      `Saved job from catalog: ${catalogJob.company} — ${catalogJob.title}`
    );

    return { application, created: true };
  } catch (error) {
    if (error.code === 11000) {
      const existing = await Application.findOne({
        userId,
        catalogJobId: catalogJob._id,
      });
      if (existing) {
        return { application: existing, created: false };
      }
    }
    throw error;
  }
};

