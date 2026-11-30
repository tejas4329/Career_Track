import LiveJob from '../models/LiveJob.js';
import Application from '../models/Application.js';
import { JOB_SOURCES, LIVE_JOB_FILTERS } from '../config/jobSources.js';
import { getDomain } from '../config/domains.js';
import { logActivity } from '../utils/createActivity.js';
import { findDuplicateSavedApplication } from './jobService.js';
import { fetchGreenhouseJobs } from './jobProviders/greenhouse.js';
import { fetchLeverJobs } from './jobProviders/lever.js';
import { fetchAdzunaJobs } from './jobProviders/adzuna.js';

const activeRefreshLocks = new Map();

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const matchesAnyKeyword = (text, keywords = []) => {
  if (!text || !Array.isArray(keywords) || keywords.length === 0) return false;
  const lowerText = String(text).toLowerCase();

  return keywords.some((kw) => {
    const clean = String(kw || '').trim().toLowerCase();
    if (!clean) return false;
    // Allow trailing punctuation like "sr." or plural/internship suffix for "intern"
    if (clean === 'intern') {
      return /(?:^|[^a-z0-9])intern(?:s|ship|ships)?(?:$|[^a-z0-9])/i.test(lowerText);
    }
    if (clean === 'js') {
      return /(?:^|[^a-z0-9.])js(?:$|[^a-z0-9])/i.test(lowerText);
    }
    const pattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(clean)}(?:$|[^a-z0-9])`, 'i');
    return pattern.test(lowerText);
  });
};

/**
 * Filter live jobs by entry-level title keywords, senior exclusion keywords,
 * and location keywords (India, remote). All keyword lists are configurable.
 */
export const isEntryLevelLiveJob = (job, filterConfig = LIVE_JOB_FILTERS) => {
  if (!job || !job.title) return false;

  const title = String(job.title);
  const location = String(job.location || '');

  const entryKeywords = filterConfig.entryLevelKeywords || [];
  const seniorKeywords = filterConfig.seniorExclusionKeywords || [];
  const locationKeywords = filterConfig.locationKeywords || [];

  if (entryKeywords.length > 0 && !matchesAnyKeyword(title, entryKeywords)) {
    return false;
  }

  if (seniorKeywords.length > 0 && matchesAnyKeyword(title, seniorKeywords)) {
    return false;
  }

  if (locationKeywords.length > 0 && !matchesAnyKeyword(location, locationKeywords)) {
    return false;
  }

  return true;
};

export const filterLiveJobs = (jobs = [], filterConfig = LIVE_JOB_FILTERS) => {
  return jobs.filter((job) => isEntryLevelLiveJob(job, filterConfig));
};

/**
 * Infer required skills by keyword match between a job title and the domain's skill names/keywords.
 */
export const inferSkillsFromJobTitle = (title = '', domainOrKey = 'mern') => {
  if (!title || typeof title !== 'string') return [];

  const domain =
    typeof domainOrKey === 'object' && Array.isArray(domainOrKey?.skills)
      ? domainOrKey
      : getDomain(domainOrKey);

  const matched = [];
  for (const skill of domain?.skills || []) {
    const candidates = [skill.name, ...(skill.keywords || [])].filter(Boolean);
    if (matchesAnyKeyword(title, candidates)) {
      matched.push(skill.name);
    }
  }

  return matched;
};

/**
 * Fetch and filter live jobs across all configured sources for a domain.
 * One failing provider/source never breaks the others.
 */
export const fetchLiveJobsFromSources = async (
  domainKey = 'mern',
  {
    sources = JOB_SOURCES,
    filterConfig = LIVE_JOB_FILTERS,
    greenhouseFetcher = fetchGreenhouseJobs,
    leverFetcher = fetchLeverJobs,
    adzunaFetcher = fetchAdzunaJobs,
  } = {}
) => {
  const domainSources = (sources || []).filter(
    (s) => Array.isArray(s.domains) && s.domains.includes(domainKey)
  );

  const tasks = domainSources.map(async (sourceCfg) => {
    if (sourceCfg.provider === 'greenhouse') {
      return greenhouseFetcher(sourceCfg, { timeoutMs: filterConfig.providerTimeoutMs });
    }
    if (sourceCfg.provider === 'lever') {
      return leverFetcher(sourceCfg, { timeoutMs: filterConfig.providerTimeoutMs });
    }
    return { jobs: [], error: `Unsupported provider: ${sourceCfg.provider}` };
  });

  // Optional Adzuna provider (skips silently when ADZUNA_APP_ID/KEY are unset)
  tasks.push(
    adzunaFetcher(domainKey, { timeoutMs: filterConfig.providerTimeoutMs })
  );

  const settled = await Promise.allSettled(tasks);
  const rawCollected = [];
  const errors = [];

  for (const outcome of settled) {
    if (outcome.status === 'fulfilled') {
      const val = outcome.value || {};
      if (Array.isArray(val.jobs)) {
        rawCollected.push(...val.jobs);
      }
      if (val.error) {
        errors.push(val.error);
      }
    } else {
      errors.push(outcome.reason?.message || 'Provider request failed');
    }
  }

  const filtered = filterLiveJobs(rawCollected, filterConfig);

  // Deduplicate by (source, externalId)
  const uniqueMap = new Map();
  for (const job of filtered) {
    const key = `${job.source}:${job.externalId}`;
    if (!uniqueMap.has(key)) {
      uniqueMap.set(key, job);
    }
  }

  return {
    jobs: Array.from(uniqueMap.values()),
    rawCount: rawCollected.length,
    errors,
  };
};

/**
 * Refresh LiveJob cache for a domain with an in-memory concurrency lock
 * so simultaneous requests for the same domain share a single refresh run.
 */
export const refreshLiveJobsForDomain = async (
  domainKey = 'mern',
  options = {}
) => {
  const lockMap = options.lockMap || activeRefreshLocks;

  if (lockMap.has(domainKey)) {
    return lockMap.get(domainKey);
  }

  const runPromise = (async () => {
    const now = options.now ? new Date(options.now) : new Date();
    const { jobs, rawCount, errors } = await fetchLiveJobsFromSources(domainKey, options);

    if (options.persist !== false && jobs.length > 0) {
      const ops = jobs.map((job) => ({
        updateOne: {
          filter: { source: job.source, externalId: job.externalId },
          update: {
            $set: {
              externalId: job.externalId,
              source: job.source,
              company: job.company,
              title: job.title,
              location: job.location,
              url: job.url,
              postedAt: job.postedAt || null,
              domain: domainKey,
              fetchedAt: now,
            },
            $addToSet: {
              domains: domainKey,
            },
          },
          upsert: true,
        },
      }));

      await LiveJob.bulkWrite(ops, { ordered: false });
    }

    return {
      domain: domainKey,
      rawCount,
      storedCount: jobs.length,
      errors,
      fetchedAt: now,
      jobs,
    };
  })().finally(() => {
    lockMap.delete(domainKey);
  });

  lockMap.set(domainKey, runPromise);
  return runPromise;
};

/**
 * Return cached LiveJobs for a domain; if newest fetchedAt is missing or >6h old,
 * refresh from configured sources first (with lock), then return cached rows.
 */
export const getLiveJobsWithCache = async (
  domainKey = 'mern',
  {
    refreshIntervalMs = LIVE_JOB_FILTERS.refreshIntervalMs,
    forceRefresh = false,
    now = new Date(),
    findNewestFn = null,
    findJobsFn = null,
    refreshFn = null,
  } = {}
) => {
  const domainQuery = { $or: [{ domain: domainKey }, { domains: domainKey }] };

  const newestDoc = findNewestFn
    ? await findNewestFn(domainKey)
    : await LiveJob.findOne(domainQuery)
        .sort({ fetchedAt: -1 })
        .select('fetchedAt')
        .lean();

  const newestTs = newestDoc?.fetchedAt ? new Date(newestDoc.fetchedAt).getTime() : null;
  const currentTs = new Date(now).getTime();
  const isStale = forceRefresh || !newestTs || currentTs - newestTs > refreshIntervalMs;

  let refreshed = false;
  let refreshErrors = [];

  if (isStale) {
    const refreshResult = refreshFn
      ? await refreshFn(domainKey)
      : await refreshLiveJobsForDomain(domainKey);
    refreshed = true;
    refreshErrors = refreshResult?.errors || [];
  }

  const jobs = findJobsFn
    ? await findJobsFn(domainKey)
    : await LiveJob.find(domainQuery)
        .sort({ postedAt: -1, fetchedAt: -1 })
        .lean();

  const latestFetchedAt =
    jobs[0]?.fetchedAt || newestDoc?.fetchedAt || (refreshed ? new Date(now) : null);

  return {
    domain: domainKey,
    refreshed,
    refreshErrors,
    latestFetchedAt,
    jobs,
  };
};

/**
 * Idempotently save a LiveJob to user's Applications with source "live".
 */
export const saveLiveJobForUser = async (userId, liveJob) => {
  const externalJobKey = `${liveJob.source}:${liveJob.externalId}`;

  const existingApps = await Application.find({
    userId,
    $or: [
      { externalJobKey },
      { liveJobId: liveJob._id },
      { company: liveJob.company, role: liveJob.title },
    ],
  });

  const duplicate =
    existingApps.find((a) => a.externalJobKey === externalJobKey) ||
    findDuplicateSavedApplication(existingApps, liveJob);

  if (duplicate) {
    return { application: duplicate, created: false };
  }

  try {
    const application = await Application.create({
      userId,
      company: liveJob.company,
      role: liveJob.title,
      jobUrl: liveJob.url || '',
      location: liveJob.location || '',
      dateApplied: null,
      status: 'Saved',
      source: 'live',
      liveJobId: liveJob._id,
      externalJobKey,
      notes: `Saved from live openings (${liveJob.source})`,
      interviewRounds: [],
    });

    await logActivity(
      userId,
      'application',
      'created',
      `Saved live job: ${liveJob.company} — ${liveJob.title}`
    );

    return { application, created: true };
  } catch (error) {
    if (error.code === 11000) {
      const existing = await Application.findOne({ userId, externalJobKey });
      if (existing) {
        return { application: existing, created: false };
      }
    }
    throw error;
  }
};
