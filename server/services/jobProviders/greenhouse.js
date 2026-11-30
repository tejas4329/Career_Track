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

export const normalizeGreenhouseJob = (rawJob, companyName) => {
  if (!rawJob || !rawJob.id || !rawJob.title || !rawJob.absolute_url) {
    return null;
  }
  const postedRaw = rawJob.first_published || rawJob.updated_at || null;
  const postedDate = postedRaw ? new Date(postedRaw) : null;

  return {
    externalId: String(rawJob.id),
    company: String(companyName || '').trim(),
    title: String(rawJob.title).trim(),
    location: String(rawJob.location?.name || '').trim(),
    url: String(rawJob.absolute_url).trim(),
    postedAt: postedDate && !Number.isNaN(postedDate.getTime()) ? postedDate : null,
    source: 'greenhouse',
  };
};

/**
 * Fetch and normalize jobs from a Greenhouse board.
 * Never throws; returns { jobs, error }.
 */
export const fetchGreenhouseJobs = async (
  sourceConfig,
  { timeoutMs = LIVE_JOB_FILTERS.providerTimeoutMs, fetchImpl = fetch } = {}
) => {
  const token = sourceConfig?.token || sourceConfig?.site;
  const company = sourceConfig?.company || token || 'Unknown';

  if (!token) {
    return { jobs: [], error: `Missing Greenhouse board token for ${company}` };
  }

  const endpoint = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs`;

  try {
    const res = await fetchWithTimeout(endpoint, timeoutMs, fetchImpl);
    if (!res || !res.ok) {
      return {
        jobs: [],
        error: `Greenhouse responded with status ${res?.status || 'unknown'} for ${company}`,
      };
    }

    const payload = await res.json();
    const rawJobs = Array.isArray(payload?.jobs) ? payload.jobs : [];
    const normalized = rawJobs
      .map((item) => normalizeGreenhouseJob(item, company))
      .filter(Boolean);

    return { jobs: normalized, error: null };
  } catch (err) {
    return {
      jobs: [],
      error: `Greenhouse fetch failed for ${company}: ${err.message}`,
    };
  }
};

