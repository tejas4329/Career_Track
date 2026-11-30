import { LIVE_JOB_FILTERS } from '../../config/jobSources.js';

const fetchWithTimeout = async (url, timeoutMs, fetchImpl = fetch) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
};

export const normalizeLeverJob = (rawJob, companyName) => {
  const url = rawJob?.hostedUrl || rawJob?.applyUrl || '';
  if (!rawJob || !rawJob.id || !rawJob.text || !url) {
    return null;
  }

  const postedDate = rawJob.createdAt ? new Date(rawJob.createdAt) : null;

  return {
    externalId: String(rawJob.id),
    company: String(companyName || '').trim(),
    title: String(rawJob.text).trim(),
    location: String(rawJob.categories?.location || '').trim(),
    url: String(url).trim(),
    postedAt: postedDate && !Number.isNaN(postedDate.getTime()) ? postedDate : null,
    source: 'lever',
  };
};

const buildLeverUrl = (site, region) => {
  const base = region === 'eu' ? 'https://api.eu.lever.co' : 'https://api.lever.co';
  return `${base}/v0/postings/${encodeURIComponent(site)}?mode=json`;
};

/**
 * Fetch and normalize jobs from a Lever postings board.
 * Uses EU endpoint for region === 'eu'; if US returns 404, retries EU.
 * Never throws; returns { jobs, error }.
 */
export const fetchLeverJobs = async (
  sourceConfig,
  { timeoutMs = LIVE_JOB_FILTERS.providerTimeoutMs, fetchImpl = fetch } = {}
) => {
  const site = sourceConfig?.site || sourceConfig?.token;
  const company = sourceConfig?.company || site || 'Unknown';
  const region = sourceConfig?.region === 'eu' ? 'eu' : 'us';

  if (!site) {
    return { jobs: [], error: `Missing Lever site for ${company}` };
  }

  try {
    let res = await fetchWithTimeout(buildLeverUrl(site, region), timeoutMs, fetchImpl);

    if (region !== 'eu' && res?.status === 404) {
      res = await fetchWithTimeout(buildLeverUrl(site, 'eu'), timeoutMs, fetchImpl);
    }

    if (!res || !res.ok) {
      return {
        jobs: [],
        error: `Lever responded with status ${res?.status || 'unknown'} for ${company}`,
      };
    }

    const payload = await res.json();
    const rawJobs = Array.isArray(payload) ? payload : [];
    const normalized = rawJobs
      .map((item) => normalizeLeverJob(item, company))
      .filter(Boolean);

    return { jobs: normalized, error: null };
  } catch (err) {
    return {
      jobs: [],
      error: `Lever fetch failed for ${company}: ${err.message}`,
    };
  }
};

