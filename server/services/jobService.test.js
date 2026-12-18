import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  parseCatalogJobsData,
  calculateJobMatchScore,
  filterCatalogJobs,
  findDuplicateSavedApplication,
} from './jobService.js';
import { saveCatalogJob, reportBrokenCatalogJob } from '../controllers/jobController.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('Stage 1 Curated Jobs (Discover) Service & Controller Tests', () => {
  it('1. catalogJobs.json contains only placeholder Example Corp entries with example.com URLs and unique slugs', async () => {
    const filePath = path.join(__dirname, '../data/catalogJobs.json');
    const raw = JSON.parse(await fs.readFile(filePath, 'utf-8'));

    assert.ok(Array.isArray(raw) && raw.length >= 6, 'Expected placeholder catalog jobs');
    const parsed = parseCatalogJobsData(raw);
    assert.equal(parsed.length, raw.length);

    const slugs = new Set();
    const domains = new Set();

    for (const job of parsed) {
      assert.ok(job.company.startsWith('Example Corp'), `Expected Example Corp placeholder, got "${job.company}"`);
      assert.ok(job.url.startsWith('https://example.com/'), `Expected placeholder example.com URL, got "${job.url}"`);
      assert.ok(!slugs.has(job.slug), `Duplicate slug found: ${job.slug}`);
      slugs.add(job.slug);
      domains.add(job.domain);
    }

    assert.ok(domains.has('mern'), 'Must include mern domain jobs');
    assert.ok(domains.has('data_analyst'), 'Must include data_analyst domain jobs');
  });

  it('2. calculateJobMatchScore computes weighted skill fit, normalizes aliases, and returns null when no skills exist', () => {
    const calculatedSkills = {
      JavaScript: { name: 'JavaScript', calculatedLevel: 80 }, // target 80 -> 1.0
      React: { name: 'React', calculatedLevel: 75 }, // target 75 -> 1.0
      'Express.js': { name: 'Express.js', calculatedLevel: 35 }, // target 70 -> 0.5
    };

    const result = calculateJobMatchScore(
      ['JavaScript', 'React', 'Express', 'MongoDB'],
      calculatedSkills,
      'mern'
    );

    // Fits: JS=1.0, React=1.0, Express.js=0.5, MongoDB=0.0 -> avg 2.5/4 = 62.5 -> 63
    assert.equal(result.matchScore, 63);
    assert.deepEqual(result.matchedSkills, ['JavaScript', 'React', 'Express.js']);
    assert.deepEqual(result.missingSkills, ['MongoDB']);

    const emptySkillsResult = calculateJobMatchScore([], calculatedSkills, 'mern');
    assert.equal(emptySkillsResult.matchScore, null, 'Empty skills must produce null instead of 0');
    assert.deepEqual(emptySkillsResult.matchedSkills, []);
    assert.deepEqual(emptySkillsResult.missingSkills, []);
  });

  it('3. filterCatalogJobs filters by search, location, level, and hideBroken', () => {
    const sampleJobs = [
      {
        _id: '1',
        company: 'Example Corp',
        title: 'Junior MERN Stack Developer',
        location: 'Bengaluru, India',
        level: 'Junior',
        skills: ['React', 'Node.js'],
        isBroken: false,
      },
      {
        _id: '2',
        company: 'Example Corp Labs',
        title: 'Full Stack Intern',
        location: 'Remote, India',
        level: 'Intern',
        skills: ['JavaScript', 'React'],
        isBroken: true,
      },
      {
        _id: '3',
        company: 'Example Corp Cloud',
        title: 'Entry Level React Developer',
        location: 'Remote',
        level: 'Entry Level',
        skills: ['React', 'HTML'],
        isBroken: false,
        hasReported: true,
      },
    ];

    assert.equal(filterCatalogJobs(sampleJobs, { location: 'India' }).length, 2);
    assert.equal(filterCatalogJobs(sampleJobs, { location: 'Remote' }).length, 2);
    assert.equal(filterCatalogJobs(sampleJobs, { level: 'Intern' }).length, 1);
    assert.equal(filterCatalogJobs(sampleJobs, { search: 'node.js' }).length, 1);
    assert.equal(filterCatalogJobs(sampleJobs, { hideBroken: true }).length, 1);
    assert.equal(
      filterCatalogJobs(sampleJobs, { location: 'India', hideBroken: true }).length,
      1
    );
  });

  it('4. findDuplicateSavedApplication prevents duplicate saves by catalogJobId or company+role+url', () => {
    const existingApps = [
      {
        _id: 'app-1',
        catalogJobId: 'job-1',
        company: 'Example Corp',
        role: 'Junior MERN Stack Developer',
        jobUrl: 'https://example.com/careers/junior-mern-developer',
      },
    ];

    const byId = findDuplicateSavedApplication(existingApps, {
      _id: 'job-1',
      company: 'Example Corp',
      title: 'Different Title',
      url: 'https://example.com/other',
    });
    assert.equal(byId?._id, 'app-1');

    const byCompanyRole = findDuplicateSavedApplication(existingApps, {
      _id: 'job-99',
      company: 'example corp',
      title: 'junior mern stack developer',
      url: 'https://example.com/careers/junior-mern-developer',
    });
    assert.equal(byCompanyRole?._id, 'app-1');

    const notSaved = findDuplicateSavedApplication(existingApps, {
      _id: 'job-2',
      company: 'Example Corp Labs',
      title: 'Software Engineer — New Grad',
      url: 'https://example.com/careers/new-grad-swe',
    });
    assert.equal(notSaved, null);
  });

  it('5. saveCatalogJob and reportBrokenCatalogJob reject invalid ObjectId inputs cleanly', async () => {
    const createMockRes = () => {
      const state = { statusCode: 200, body: null };
      return {
        state,
        status(code) {
          state.statusCode = code;
          return this;
        },
        json(payload) {
          state.body = payload;
          return this;
        },
      };
    };

    const resSave = createMockRes();
    await saveCatalogJob({ params: { id: 'not-an-object-id' }, user: { _id: 'u1' } }, resSave, () => {});
    assert.equal(resSave.state.statusCode, 400);
    assert.equal(resSave.state.body.success, false);

    const resReport = createMockRes();
    await reportBrokenCatalogJob({ params: { id: 'invalid-id' }, user: { _id: 'u1' } }, resReport, () => {});
    assert.equal(resReport.state.statusCode, 400);
    assert.equal(resReport.state.body.success, false);
  });
});

