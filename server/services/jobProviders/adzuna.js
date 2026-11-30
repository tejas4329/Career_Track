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

export const normalizeAdzunaJob = (rawJob) => {
  if (!rawJob || !rawJob.id || !rawJob.title || !rawJob.redirect_url) {
    return null;
  }

  const postedDate = rawJob.created ? new Date(rawJob.created) : null;

  return {
    externalId: String(rawJob.id),
    company: String(rawJob.company?.display_name || 'Company').trim(),
    title: String(rawJob.title).trim(),
    location: String(rawJob.location?.display_name || 'India').trim(),
    url: String(rawJob.redirect_url).trim(),
    postedAt: postedDate && !Number.isNaN(postedDate.getTime()) ? postedDate : null,
    source: 'adzuna',
  };
};

/**
 * Optional Adzuna India search provider.
 * Enabled ONLY when ADZUNA_APP_ID and ADZUNA_APP_KEY exist in env.
 * Skips silently when unconfigured. Never throws.
 */
export const fetchAdzunaJobs = async (
  domainKey = 'mern',
  {
    appId = process.env.ADZUNA_APP_ID,
    appKey = process.env.ADZUNA_APP_KEY,
    timeoutMs = LIVE_JOB_FILTERS.providerTimeoutMs,
    fetchImpl = fetch,
  } = {}
) => {
  if (!appId || !appKey) {
    return { jobs: [], skipped: true, error: null };
  }

  const queryText =
    LIVE_JOB_FILTERS.domainAdzunaQueries?.[domainKey] ||
    LIVE_JOB_FILTERS.domainAdzunaQueries.mern;

  const params = new URLSearchParams({
    app_id: String(appId),
    app_key: String(appKey),
    results_per_page: '25',
    what: queryText,
  });

  const endpoint = `https://api.adzuna.com/v1/api/jobs/in/search/1?${params.toString()}`;

  try {
    const res = await fetchWithTimeout(endpoint, timeoutMs, fetchImpl);
    if (!res || !res.ok) {
      return {
        jobs: [],
        skipped: false,
        error: `Adzuna responded with status ${res?.status || 'unknown'}`,
      };
    }

    const payload = await res.json();
    const rawResults = Array.isArray(payload?.results) ? payload.results : [];
    const normalized = rawResults.map(normalizeAdzunaJob).filter(Boolean);

    return { jobs: normalized, skipped: false, error: null };
  } catch (err) {
    return {
      jobs: [],
      skipped: false,
      error: `Adzuna fetch failed: ${err.message}`,
    };
  }
};

