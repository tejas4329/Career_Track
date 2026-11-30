import { JOB_SOURCES, LIVE_JOB_FILTERS } from '../config/jobSources.js';
import { normalizeGreenhouseJob } from '../services/jobProviders/greenhouse.js';
import { normalizeLeverJob, fetchLeverJobs } from '../services/jobProviders/lever.js';
import { isEntryLevelLiveJob } from '../services/liveJobService.js';

const fetchJsonWithTimeout = async (url, timeoutMs = LIVE_JOB_FILTERS.providerTimeoutMs) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    let payload = null;
    try {
      payload = await res.json();
    } catch {
      payload = null;
    }
    return { status: res.status, ok: res.ok, payload, error: null };
  } catch (err) {
    return { status: 'ERR', ok: false, payload: null, error: err.message };
  } finally {
    clearTimeout(timer);
  }
};

const inspectSource = async (sourceConfig) => {
  const { company, provider, region, domains = [] } = sourceConfig;
  let httpStatus = '';
  let rawJobs = [];
  let error = null;
  let normalized = [];

  if (provider === 'greenhouse') {
    const token = sourceConfig.token || sourceConfig.site;
    const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs`;
    const res = await fetchJsonWithTimeout(url);
    httpStatus = String(res.status);
    if (res.error) {
      error = res.error;
    } else if (!res.ok) {
      error = `Greenhouse returned HTTP ${res.status}`;
    } else {
      rawJobs = Array.isArray(res.payload?.jobs) ? res.payload.jobs : [];
      if (!Array.isArray(res.payload?.jobs)) {
        error = `Unexpected Greenhouse response shape: keys=[${Object.keys(res.payload || {}).join(', ')}]`;
      }
    }
    normalized = rawJobs.map((j) => normalizeGreenhouseJob(j, company)).filter(Boolean);
  } else if (provider === 'lever') {
    const site = sourceConfig.site || sourceConfig.token;
    const initialRegion = region === 'eu' ? 'eu' : 'us';
    const buildUrl = (reg) =>
      `${reg === 'eu' ? 'https://api.eu.lever.co' : 'https://api.lever.co'}/v0/postings/${encodeURIComponent(site)}?mode=json`;

    const res1 = await fetchJsonWithTimeout(buildUrl(initialRegion));
    let finalRes = res1;
    httpStatus = `${initialRegion.toUpperCase()}:${res1.status}`;

    if (initialRegion !== 'eu' && res1.status === 404) {
      const res2 = await fetchJsonWithTimeout(buildUrl('eu'));
      finalRes = res2;
      httpStatus = `US:${res1.status} -> EU:${res2.status}`;
    }

    if (finalRes.error) {
      error = finalRes.error;
    } else if (!finalRes.ok) {
      error = `Lever returned HTTP ${finalRes.status}`;
    } else {
      rawJobs = Array.isArray(finalRes.payload) ? finalRes.payload : [];
      if (!Array.isArray(finalRes.payload)) {
        error = `Unexpected Lever response shape (${typeof finalRes.payload})`;
      }
    }
    normalized = rawJobs.map((j) => normalizeLeverJob(j, company)).filter(Boolean);
  } else {
    httpStatus = 'N/A';
    error = `Unknown provider: ${provider}`;
  }

  const afterEntryTitle = normalized.filter((job) =>
    isEntryLevelLiveJob(job, { ...LIVE_JOB_FILTERS, locationKeywords: [] })
  );

  const afterLocation = afterEntryTitle.filter((job) =>
    isEntryLevelLiveJob(job, LIVE_JOB_FILTERS)
  );

  const mernCount = domains.includes('mern') ? afterLocation.length : 0;
  const analystCount = domains.includes('data_analyst') ? afterLocation.length : 0;
  const afterDomain = domains.length > 0 ? afterLocation.length : 0;

  return {
    company,
    provider,
    httpStatus,
    rawCount: rawJobs.length,
    normalizedCount: normalized.length,
    afterEntryLevelTitle: afterEntryTitle.length,
    afterLocation: afterLocation.length,
    afterDomain,
    domainBreakdown: `mern:${mernCount}, data_analyst:${analystCount}`,
    error: error || '-',
  };
};

const main = async () => {
  console.log('\n=== CareerTrack Live Job Sources Diagnostic ===\n');
  const rows = [];
  for (const src of JOB_SOURCES) {
    rows.push(await inspectSource(src));
  }
  console.table(rows);

  if (process.argv.includes('--leverdemo')) {
    console.log('\n=== Lever Provider Test ("leverdemo") ===\n');
    const demoRes = await fetchLeverJobs({
      company: 'Lever Demo',
      provider: 'lever',
      site: 'leverdemo',
    });
    console.log('Error:', demoRes.error);
    console.log('Total normalized:', demoRes.jobs.length);
    console.log('First 3 normalized postings:');
    console.log(JSON.stringify(demoRes.jobs.slice(0, 3), null, 2));
  }
};

main().catch((err) => {
  console.error('[debug:jobs fatal]', err);
  process.exit(1);
});

