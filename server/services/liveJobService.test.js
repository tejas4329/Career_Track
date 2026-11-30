import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { JOB_SOURCES, LIVE_JOB_FILTERS } from '../config/jobSources.js';
import { fetchGreenhouseJobs } from './jobProviders/greenhouse.js';
import { fetchLeverJobs } from './jobProviders/lever.js';
import { fetchAdzunaJobs } from './jobProviders/adzuna.js';
import {
  isEntryLevelLiveJob,
  filterLiveJobs,
  inferSkillsFromJobTitle,
  fetchLiveJobsFromSources,
  refreshLiveJobsForDomain,
  getLiveJobsWithCache,
} from './liveJobService.js';
import { calculateJobMatchScore, findDuplicateSavedApplication } from './jobService.js';
import { saveLiveJob } from '../controllers/jobController.js';

describe('Stage 2 Live Job Providers, Filtering, Cache Lock & Idempotency Tests', () => {
  it('1. jobSources.js has configured sources and configurable filter keyword lists', () => {
    assert.ok(Array.isArray(JOB_SOURCES) && JOB_SOURCES.length > 0);
    for (const s of JOB_SOURCES) {
      assert.ok(typeof s.company === 'string' && s.company.length > 0);
      assert.ok(['greenhouse', 'lever'].includes(s.provider));
      assert.ok(s.token || s.site);
      assert.ok(Array.isArray(s.domains) && s.domains.length > 0);
    }
    assert.ok(Array.isArray(LIVE_JOB_FILTERS.entryLevelKeywords));
    assert.ok(Array.isArray(LIVE_JOB_FILTERS.seniorExclusionKeywords));
    assert.ok(Array.isArray(LIVE_JOB_FILTERS.locationKeywords));
  });

  it('2. provider normalization with mocked responses (Greenhouse, Lever with US->EU 404 retry, optional Adzuna)', async () => {
    // Greenhouse mock
    const ghFetch = async (url) => {
      assert.match(url, /boards-api\.greenhouse\.io\/v1\/boards\/acme\/jobs/);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          jobs: [
            {
              id: 101,
              title: 'Junior Software Engineer (React)',
              absolute_url: 'https://boards.greenhouse.io/acme/jobs/101',
              location: { name: 'Bengaluru, India' },
              updated_at: '2026-11-28T10:00:00Z',
            },
          ],
        }),
      };
    };

    const ghRes = await fetchGreenhouseJobs(
      { company: 'Acme', provider: 'greenhouse', token: 'acme' },
      { fetchImpl: ghFetch }
    );
    assert.equal(ghRes.error, null);
    assert.equal(ghRes.jobs.length, 1);
    assert.deepEqual(
      {
        externalId: ghRes.jobs[0].externalId,
        company: ghRes.jobs[0].company,
        title: ghRes.jobs[0].title,
        location: ghRes.jobs[0].location,
        url: ghRes.jobs[0].url,
        source: ghRes.jobs[0].source,
      },
      {
        externalId: '101',
        company: 'Acme',
        title: 'Junior Software Engineer (React)',
        location: 'Bengaluru, India',
        url: 'https://boards.greenhouse.io/acme/jobs/101',
        source: 'greenhouse',
      }
    );

    // Lever mock: US returns 404 -> retries EU
    const leverCalls = [];
    const leverFetch = async (url) => {
      leverCalls.push(url);
      if (url.startsWith('https://api.lever.co/')) {
        return { ok: false, status: 404, json: async () => ({}) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => [
          {
            id: 'lev-202',
            text: 'Data Analyst Intern',
            hostedUrl: 'https://jobs.eu.lever.co/euorg/lev-202',
            categories: { location: 'Remote - India' },
            createdAt: 1732788000000,
          },
        ],
      };
    };

    const leverRes = await fetchLeverJobs(
      { company: 'EuOrg', provider: 'lever', site: 'euorg' },
      { fetchImpl: leverFetch }
    );
    assert.equal(leverCalls.length, 2);
    assert.match(leverCalls[0], /^https:\/\/api\.lever\.co\//);
    assert.match(leverCalls[1], /^https:\/\/api\.eu\.lever\.co\//);
    assert.equal(leverRes.error, null);
    assert.equal(leverRes.jobs[0].source, 'lever');
    assert.equal(leverRes.jobs[0].externalId, 'lev-202');

    // Adzuna: skips silently when env keys are missing
    const adzunaSkipped = await fetchAdzunaJobs('mern', { appId: '', appKey: '' });
    assert.equal(adzunaSkipped.skipped, true);
    assert.deepEqual(adzunaSkipped.jobs, []);
    assert.equal(adzunaSkipped.error, null);

    // Adzuna: normalizes when keys are provided
    const adzunaMock = await fetchAdzunaJobs('data_analyst', {
      appId: 'test-id',
      appKey: 'test-key',
      fetchImpl: async (url) => {
        assert.match(url, /api\.adzuna\.com\/v1\/api\/jobs\/in\/search\/1/);
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [
              {
                id: 'adz-9',
                title: 'Junior Data Analyst',
                company: { display_name: 'Analytics Co' },
                location: { display_name: 'Mumbai, India' },
                redirect_url: 'https://www.adzuna.in/land/ad/9',
                created: '2026-11-29T08:00:00Z',
              },
            ],
          }),
        };
      },
    });
    assert.equal(adzunaMock.skipped, false);
    assert.equal(adzunaMock.jobs.length, 1);
    assert.equal(adzunaMock.jobs[0].source, 'adzuna');
    assert.equal(adzunaMock.jobs[0].company, 'Analytics Co');
  });

  it('3. entry-level filter keeps entry-level India/remote roles and excludes senior roles and non-matching locations', () => {
    const candidates = [
      { title: 'Software Engineer Intern', location: 'Bengaluru, India' },
      { title: 'New Grad Backend Developer', location: 'Remote' },
      { title: 'Graduate Trainee - Data', location: 'Hyderabad, India' },
      { title: 'SDE 1 Full Stack', location: 'Pune, India' },
      { title: 'Senior Software Engineer', location: 'Bengaluru, India' },
      { title: 'Lead Associate Engineer', location: 'Remote' },
      { title: 'Principal Manager - Analytics', location: 'India' },
      { title: 'Junior React Developer', location: 'London, UK' },
      { title: 'Internal Tools Coordinator', location: 'India' },
    ];

    const filtered = filterLiveJobs(candidates);
    const titles = filtered.map((j) => j.title);

    assert.deepEqual(titles, [
      'Software Engineer Intern',
      'New Grad Backend Developer',
      'Graduate Trainee - Data',
      'SDE 1 Full Stack',
    ]);

    // Configurable override works
    assert.equal(
      isEntryLevelLiveJob(
        { title: 'Apprentice Developer', location: 'Tokyo' },
        {
          entryLevelKeywords: ['apprentice'],
          seniorExclusionKeywords: ['senior'],
          locationKeywords: ['tokyo'],
        }
      ),
      true
    );
  });

  it('4. one failing source does not break others during fetchLiveJobsFromSources', async () => {
    const sources = [
      { company: 'BrokenBoard', provider: 'greenhouse', token: 'broken', domains: ['mern'] },
      { company: 'HealthyBoard', provider: 'lever', site: 'healthy', domains: ['mern'] },
    ];

    const result = await fetchLiveJobsFromSources('mern', {
      sources,
      greenhouseFetcher: async () => {
        throw new Error('Network timeout');
      },
      leverFetcher: async () => ({
        jobs: [
          {
            externalId: 'ok-1',
            company: 'HealthyBoard',
            title: 'Junior React Developer',
            location: 'Remote, India',
            url: 'https://jobs.lever.co/healthy/ok-1',
            postedAt: new Date(),
            source: 'lever',
          },
        ],
        error: null,
      }),
      adzunaFetcher: async () => ({ jobs: [], skipped: true, error: null }),
    });

    assert.equal(result.jobs.length, 1);
    assert.equal(result.jobs[0].company, 'HealthyBoard');
    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0], /Network timeout/);
  });

  it('5. cache refresh lock prevents concurrent duplicate refreshes and 6h cache check refreshes only when stale', async () => {
    let providerCallCount = 0;
    const lockMap = new Map();

    const slowLeverFetcher = async () => {
      providerCallCount++;
      await new Promise((r) => setTimeout(r, 30));
      return {
        jobs: [
          {
            externalId: 'lock-1',
            company: 'LockTestCo',
            title: 'Junior Node.js Developer',
            location: 'India',
            url: 'https://jobs.lever.co/lock/1',
            postedAt: new Date(),
            source: 'lever',
          },
        ],
        error: null,
      };
    };

    const opts = {
      lockMap,
      persist: false,
      sources: [{ company: 'LockTestCo', provider: 'lever', site: 'lock', domains: ['mern'] }],
      leverFetcher: slowLeverFetcher,
      adzunaFetcher: async () => ({ jobs: [], skipped: true, error: null }),
    };

    const [r1, r2, r3] = await Promise.all([
      refreshLiveJobsForDomain('mern', opts),
      refreshLiveJobsForDomain('mern', opts),
      refreshLiveJobsForDomain('mern', opts),
    ]);

    assert.equal(providerCallCount, 1, 'Concurrent refreshes for the same domain must share 1 fetch');
    assert.equal(r1.storedCount, 1);
    assert.equal(r2.storedCount, 1);
    assert.equal(r3.storedCount, 1);
    assert.equal(lockMap.size, 0, 'Lock must be released after completion');

    // Cache freshness check: < 6h does not refresh; > 6h does refresh
    const now = new Date('2026-11-30T12:00:00Z');
    const twoHoursAgo = new Date('2026-11-30T10:00:00Z');
    const eightHoursAgo = new Date('2026-11-30T04:00:00Z');
    let refreshCalls = 0;

    const freshRes = await getLiveJobsWithCache('mern', {
      now,
      findNewestFn: async () => ({ fetchedAt: twoHoursAgo }),
      findJobsFn: async () => [{ externalId: 'cached-1', fetchedAt: twoHoursAgo }],
      refreshFn: async () => {
        refreshCalls++;
        return { errors: [] };
      },
    });
    assert.equal(freshRes.refreshed, false);
    assert.equal(refreshCalls, 0);

    const staleRes = await getLiveJobsWithCache('mern', {
      now,
      findNewestFn: async () => ({ fetchedAt: eightHoursAgo }),
      findJobsFn: async () => [{ externalId: 'fresh-1', fetchedAt: now }],
      refreshFn: async () => {
        refreshCalls++;
        return { errors: [] };
      },
    });
    assert.equal(staleRes.refreshed, true);
    assert.equal(refreshCalls, 1);
  });

  it('6. title skill inference gives matchScore when skills match and null when none match, and live save checks duplicates/invalid IDs', async () => {
    const inferredMern = inferSkillsFromJobTitle('Junior React & Node.js Developer', 'mern');
    assert.ok(inferredMern.includes('React'));
    assert.ok(inferredMern.includes('Node.js'));

    const noSkillMatch = inferSkillsFromJobTitle('Graduate Trainee Engineer', 'mern');
    assert.deepEqual(noSkillMatch, []);

    const scoreNoSkills = calculateJobMatchScore(noSkillMatch, { React: { calculatedLevel: 80 } }, 'mern');
    assert.equal(scoreNoSkills.matchScore, null, 'Must return null instead of 0 when no skills match');

    const scoreWithSkills = calculateJobMatchScore(
      inferredMern,
      { React: { calculatedLevel: 75 }, 'Node.js': { calculatedLevel: 75 } },
      'mern'
    );
    assert.equal(scoreWithSkills.matchScore, 100);

    // Duplicate detection for idempotent save
    const existing = [
      {
        _id: 'app-1',
        source: 'live',
        externalJobKey: 'lever:lev-1',
        company: 'Acme',
        role: 'Junior React Developer',
        jobUrl: 'https://jobs.lever.co/acme/lev-1',
      },
    ];
    const dup = findDuplicateSavedApplication(existing, {
      company: 'Acme',
      title: 'Junior React Developer',
      url: 'https://jobs.lever.co/acme/lev-1',
    });
    assert.equal(dup?._id, 'app-1');

    // Invalid ObjectId validation on saveLiveJob
    const state = { statusCode: 200, body: null };
    const mockRes = {
      status(code) {
        state.statusCode = code;
        return this;
      },
      json(body) {
        state.body = body;
        return this;
      },
    };
    await saveLiveJob({ params: { id: 'bad-id' }, user: { _id: 'u1' } }, mockRes, () => {});
    assert.equal(state.statusCode, 400);
    assert.equal(state.body.success, false);
  });
});

