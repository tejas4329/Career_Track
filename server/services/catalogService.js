import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import CatalogProblem from '../models/CatalogProblem.js';
import DSAProblem from '../models/DSAProblem.js';
import User from '../models/User.js';
import { getDomain } from '../config/domains.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_CATALOG_PATH = path.join(__dirname, '../data/catalog.json');

const VALID_PROGRESS_STATUSES = {
  'not started': 'Not Started',
  'not_started': 'Not Started',
  attempted: 'Attempted',
  solved: 'Solved',
  revisit: 'Revisit',
};

const VALID_DIFFICULTIES = new Set(['easy', 'medium', 'hard']);

export const slugifyTitle = (title = '') => {
  return String(title)
    .toLowerCase()
    .trim()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

export const normalizeTitleForMatch = (title = '') => {
  return String(title)
    .toLowerCase()
    .trim()
    .replace(/^\d+[\.\)]\s*/, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

export const normalizeProgressStatus = (status) => {
  if (typeof status !== 'string') return null;
  const key = status.trim().toLowerCase();
  return VALID_PROGRESS_STATUSES[key] || null;
};

export const capitalizeDifficulty = (difficulty = 'medium') => {
  const lower = String(difficulty).trim().toLowerCase();
  if (lower === 'easy') return 'Easy';
  if (lower === 'hard') return 'Hard';
  return 'Medium';
};

export const getActiveSheetForDomain = (domainKey = 'mern') => {
  const domain = getDomain(domainKey);
  return domain?.practice?.catalogSheet || null;
};

export const parseCatalogFileData = (rawJson) => {
  const records = [];

  const pushEntry = (entry, sheetName, domainName, index) => {
    if (!entry || !entry.title || !entry.topic) return;
    const difficulty = String(entry.difficulty || 'medium').trim().toLowerCase();
    records.push({
      title: String(entry.title).trim(),
      slug: entry.slug ? slugifyTitle(entry.slug) : slugifyTitle(entry.title),
      topic: String(entry.topic).trim(),
      difficulty: VALID_DIFFICULTIES.has(difficulty) ? difficulty : 'medium',
      platform: String(entry.platform || 'LeetCode').trim(),
      url: String(entry.url || '').trim(),
      sheet: String(sheetName).trim().toLowerCase(),
      domain: String(domainName).trim(),
      order: typeof entry.order === 'number' ? entry.order : index + 1,
    });
  };

  if (Array.isArray(rawJson)) {
    rawJson.forEach((entry, idx) => {
      pushEntry(entry, entry.sheet || 'core75', entry.domain || 'mern', idx);
    });
    return records;
  }

  if (rawJson && Array.isArray(rawJson.sheets)) {
    rawJson.sheets.forEach((sheetObj) => {
      const sheetName = sheetObj.sheet || 'core75';
      const domainName = sheetObj.domain || 'mern';
      (sheetObj.problems || []).forEach((entry, idx) => {
        pushEntry(entry, sheetName, domainName, idx);
      });
    });
    return records;
  }

  if (rawJson && typeof rawJson === 'object') {
    Object.entries(rawJson).forEach(([sheetName, sheetObj]) => {
      if (!sheetObj || !Array.isArray(sheetObj.problems)) return;
      const domainName = sheetObj.domain || (sheetName === 'sql30' ? 'data_analyst' : 'mern');
      sheetObj.problems.forEach((entry, idx) => {
        pushEntry(entry, sheetName, domainName, idx);
      });
    });
  }

  return records;
};

/**
 * Merge catalog entries with the user's progress records (keyed by catalogId).
 * Catalog items with no matching user progress default to status "Not Started".
 */
export const mergeCatalogWithProgress = (catalogItems = [], userProblems = []) => {
  const progressByCatalogId = new Map();

  for (const problem of userProblems) {
    if (problem?.catalogId) {
      progressByCatalogId.set(String(problem.catalogId), problem);
    }
  }

  return catalogItems.map((item) => {
    const plain = typeof item.toObject === 'function' ? item.toObject() : { ...item };
    const progress = progressByCatalogId.get(String(plain._id));

    return {
      _id: plain._id,
      title: plain.title,
      slug: plain.slug,
      topic: plain.topic,
      difficulty: plain.difficulty,
      platform: plain.platform,
      url: plain.url,
      sheet: plain.sheet,
      domain: plain.domain,
      order: plain.order,
      status: progress?.status || 'Not Started',
      solvedDate: progress?.solvedDate || null,
      notes: progress?.notes || '',
      progressId: progress?._id || null,
    };
  });
};

/**
 * Find the matching catalog entry for an existing user problem by normalized title.
 * Returns null if no match is found (keeping the problem as custom).
 */
export const findCatalogMatchForProblem = (problem, catalogEntries = [], userDomain = null) => {
  if (!problem) return null;
  const rawTitle = problem.problemName || problem.title || '';
  const targetNorm = normalizeTitleForMatch(rawTitle);
  if (!targetNorm) return null;

  const matches = catalogEntries.filter(
    (entry) => normalizeTitleForMatch(entry.title) === targetNorm
  );

  if (matches.length === 0) return null;
  if (matches.length === 1) return matches[0];

  const preferredDomain =
    userDomain || (problem.type === 'sql' ? 'data_analyst' : 'mern');
  return matches.find((m) => m.domain === preferredDomain) || matches[0];
};

/**
 * Upsert catalog entries from catalog.json by { sheet, slug }.
 * Never touches user data (DSAProblem, User, Activity, etc.).
 */
export const seedCatalogFromFile = async (filePath = DEFAULT_CATALOG_PATH) => {
  const rawContent = await fs.readFile(filePath, 'utf-8');
  const rawJson = JSON.parse(rawContent);
  const records = parseCatalogFileData(rawJson);

  if (records.length === 0) {
    return { total: 0, upsertedCount: 0, modifiedCount: 0, sheets: [] };
  }

  const ops = records.map((record) => ({
    updateOne: {
      filter: { sheet: record.sheet, slug: record.slug },
      update: { $set: record },
      upsert: true,
    },
  }));

  const result = await CatalogProblem.bulkWrite(ops, { ordered: false });
  const sheets = Array.from(new Set(records.map((r) => r.sheet)));

  return {
    total: records.length,
    upsertedCount: result.upsertedCount || 0,
    modifiedCount: result.modifiedCount || 0,
    matchedCount: result.matchedCount || 0,
    sheets,
  };
};

/**
 * One-time idempotent migration: links existing unlinked DSAProblems to
 * CatalogProblem entries by normalized title match. Unmatched problems stay custom.
 */
export const migrateExistingProblemsToCatalog = async () => {
  const [catalogEntries, unlinkedProblems, linkedProblems] = await Promise.all([
    CatalogProblem.find({}).lean(),
    DSAProblem.find({
      $or: [{ catalogId: null }, { catalogId: { $exists: false } }],
    }),
    DSAProblem.find({ catalogId: { $ne: null } }).select('userId catalogId').lean(),
  ]);

  if (catalogEntries.length === 0 || unlinkedProblems.length === 0) {
    return {
      scanned: unlinkedProblems.length,
      matched: 0,
      skippedDuplicates: 0,
      unmatched: unlinkedProblems.length,
    };
  }

  const userIds = Array.from(new Set(unlinkedProblems.map((p) => String(p.userId))));
  const users = await User.find({ _id: { $in: userIds } }).select('_id domain').lean();
  const userDomainMap = new Map(users.map((u) => [String(u._id), u.domain || 'mern']));

  const linkedByUser = new Map();
  for (const lp of linkedProblems) {
    const uid = String(lp.userId);
    if (!linkedByUser.has(uid)) linkedByUser.set(uid, new Set());
    linkedByUser.get(uid).add(String(lp.catalogId));
  }

  let matched = 0;
  let skippedDuplicates = 0;
  let unmatched = 0;

  for (const problem of unlinkedProblems) {
    const uid = String(problem.userId);
    const userDomain = userDomainMap.get(uid) || 'mern';
    const match = findCatalogMatchForProblem(problem, catalogEntries, userDomain);

    if (!match) {
      unmatched++;
      continue;
    }

    const catalogIdStr = String(match._id);
    if (!linkedByUser.has(uid)) linkedByUser.set(uid, new Set());
    const userLinkedSet = linkedByUser.get(uid);

    if (userLinkedSet.has(catalogIdStr)) {
      skippedDuplicates++;
      continue;
    }

    problem.catalogId = match._id;
    await problem.save();
    userLinkedSet.add(catalogIdStr);
    matched++;
  }

  return {
    scanned: unlinkedProblems.length,
    matched,
    skippedDuplicates,
    unmatched,
  };
};

/**
 * Load active catalog context for readiness calculation for a given domain.
 * Returns null if the domain has no active catalog sheet or no catalog items are seeded.
 */
export const getCatalogReadinessContext = async (domainKey = 'mern') => {
  const sheet = getActiveSheetForDomain(domainKey);
  if (!sheet) return null;

  const docs = await CatalogProblem.find({ domain: domainKey, sheet })
    .select('_id')
    .lean();

  if (!docs || docs.length === 0) return null;

  return {
    sheet,
    totalProblems: docs.length,
    catalogIds: docs.map((d) => String(d._id)),
  };
};
