import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  slugifyTitle,
  normalizeTitleForMatch,
  normalizeProgressStatus,
  parseCatalogFileData,
  mergeCatalogWithProgress,
  findCatalogMatchForProblem,
} from './catalogService.js';
import { calculateReadiness, calculatePracticeScore } from './readinessCalculator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('DSA Catalog Service, Migration & Readiness Tests', () => {
  it('1. catalog.json has valid core75 (mern) and sql30 (data_analyst) entries with only allowed fields', async () => {
    const catalogPath = path.join(__dirname, '../data/catalog.json');
    const raw = JSON.parse(await fs.readFile(catalogPath, 'utf-8'));

    assert.ok(raw.core75, 'core75 sheet must exist');
    assert.equal(raw.core75.domain, 'mern');
    assert.equal(raw.core75.problems.length, 75, 'core75 should have 75 problems');

    assert.ok(raw.sql30, 'sql30 sheet must exist');
    assert.equal(raw.sql30.domain, 'data_analyst');
    assert.equal(raw.sql30.problems.length, 30, 'sql30 should have 30 problems');

    const expectedCoreTopics = [
      'Arrays',
      'Strings',
      'Hashing',
      'Linked List',
      'Stack',
      'Binary Search',
      'Sliding Window',
      'Trees',
      'Graphs',
      'Dynamic Programming',
    ];
    const coreTopicsPresent = new Set(raw.core75.problems.map((p) => p.topic));
    for (const topic of expectedCoreTopics) {
      assert.ok(coreTopicsPresent.has(topic), `core75 missing topic: ${topic}`);
    }

    const expectedSqlTopics = ['Joins', 'Aggregation', 'Window functions', 'Subqueries'];
    const sqlTopicsPresent = new Set(raw.sql30.problems.map((p) => p.topic));
    for (const topic of expectedSqlTopics) {
      assert.ok(sqlTopicsPresent.has(topic), `sql30 missing topic: ${topic}`);
    }

    const allowedKeys = new Set(['title', 'topic', 'difficulty', 'platform', 'url']);
    for (const sheet of [raw.core75, raw.sql30]) {
      const slugs = new Set();
      for (const prob of sheet.problems) {
        const keys = Object.keys(prob);
        for (const k of keys) {
          assert.ok(allowedKeys.has(k), `Unexpected field "${k}" in catalog entry "${prob.title}"`);
        }
        assert.equal(keys.length, 5, `Entry "${prob.title}" must have all 5 required fields`);
        assert.ok(['easy', 'medium', 'hard'].includes(prob.difficulty));
        const slug = slugifyTitle(prob.title);
        assert.ok(!slugs.has(slug), `Duplicate slug "${slug}" in sheet`);
        slugs.add(slug);
      }
    }

    const parsed = parseCatalogFileData(raw);
    assert.equal(parsed.length, 105);
  });

  it('2. mergeCatalogWithProgress merges user status/notes and defaults unstarted items to Not Started', () => {
    const catalogItems = [
      {
        _id: 'cat-1',
        title: 'Two Sum',
        slug: 'two-sum',
        topic: 'Arrays',
        difficulty: 'easy',
        platform: 'LeetCode',
        url: 'https://leetcode.com/problems/two-sum/',
        sheet: 'core75',
        domain: 'mern',
        order: 1,
      },
      {
        _id: 'cat-2',
        title: 'Number of Islands',
        slug: 'number-of-islands',
        topic: 'Graphs',
        difficulty: 'medium',
        platform: 'LeetCode',
        url: 'https://leetcode.com/problems/number-of-islands/',
        sheet: 'core75',
        domain: 'mern',
        order: 2,
      },
      {
        _id: 'cat-3',
        title: 'Word Ladder',
        slug: 'word-ladder',
        topic: 'Graphs',
        difficulty: 'hard',
        platform: 'LeetCode',
        url: 'https://leetcode.com/problems/word-ladder/',
        sheet: 'core75',
        domain: 'mern',
        order: 3,
      },
    ];

    const solvedAt = new Date('2026-10-15T00:00:00.000Z');
    const userProblems = [
      {
        _id: 'prog-1',
        catalogId: 'cat-1',
        problemName: 'Two Sum',
        status: 'Solved',
        solvedDate: solvedAt,
        notes: 'Use hash map for O(n)',
      },
      {
        _id: 'prog-3',
        catalogId: 'cat-3',
        problemName: 'Word Ladder',
        status: 'Revisit',
        solvedDate: null,
        notes: 'Check bidirectional BFS',
      },
      {
        _id: 'custom-1',
        catalogId: null,
        problemName: 'My Custom Graph Problem',
        status: 'Solved',
        notes: 'Should not interfere with catalog merge',
      },
    ];

    const merged = mergeCatalogWithProgress(catalogItems, userProblems);
    assert.equal(merged.length, 3);

    assert.equal(merged[0].status, 'Solved');
    assert.equal(merged[0].notes, 'Use hash map for O(n)');
    assert.equal(merged[0].solvedDate, solvedAt);
    assert.equal(merged[0].progressId, 'prog-1');

    assert.equal(merged[1].status, 'Not Started');
    assert.equal(merged[1].notes, '');
    assert.equal(merged[1].solvedDate, null);
    assert.equal(merged[1].progressId, null);

    assert.equal(merged[2].status, 'Revisit');
    assert.equal(merged[2].notes, 'Check bidirectional BFS');
    assert.equal(merged[2].progressId, 'prog-3');
  });

  it('3. migration matching links problems by normalized title and leaves unmatched ones custom', () => {
    const catalogEntries = [
      { _id: 'c1', title: 'Two Sum', domain: 'mern', sheet: 'core75' },
      { _id: 'c2', title: 'Best Time to Buy and Sell Stock', domain: 'mern', sheet: 'core75' },
      { _id: 'c3', title: 'Department Top Three Salaries', domain: 'data_analyst', sheet: 'sql30' },
      { _id: 'c4', title: 'Median of Two Sorted Arrays', domain: 'mern', sheet: 'core75' },
    ];

    assert.equal(normalizeTitleForMatch('1. Two Sum'), 'two sum');
    assert.equal(normalizeTitleForMatch('  Two   Sum! '), 'two sum');

    const exactMatch = findCatalogMatchForProblem(
      { problemName: 'two sum', type: 'dsa' },
      catalogEntries,
      'mern'
    );
    assert.equal(exactMatch?._id, 'c1');

    const numberedMatch = findCatalogMatchForProblem(
      { problemName: '121. Best Time to Buy & Sell Stock', type: 'dsa' },
      catalogEntries,
      'mern'
    );
    assert.equal(numberedMatch?._id, 'c2');

    const punctuationMatch = findCatalogMatchForProblem(
      { problemName: '121. Best Time to Buy and Sell Stock ', type: 'dsa' },
      catalogEntries,
      'mern'
    );
    assert.equal(punctuationMatch?._id, 'c2');

    const sqlMatch = findCatalogMatchForProblem(
      { problemName: 'Department Top Three Salaries', type: 'sql' },
      catalogEntries,
      'data_analyst'
    );
    assert.equal(sqlMatch?._id, 'c3');

    const customUnmatched = findCatalogMatchForProblem(
      { problemName: 'Company Specific OA Question #4', type: 'dsa' },
      catalogEntries,
      'mern'
    );
    assert.equal(customUnmatched, null, 'Unmatched problems must stay custom');
  });

  it('4. readiness calculation uses active catalog sheet, gives custom credit capped at 100%, and falls back to target when no catalog exists', () => {
    const mernUser = {
      domain: 'mern',
      targetRole: 'MERN Developer',
      targets: { dsaProblems: 150 },
      skills: [],
      certifications: [],
    };

    const catalogIds = Array.from({ length: 75 }, (_, i) => `cat-${i + 1}`);
    const catalogContext = {
      sheet: 'core75',
      totalProblems: 75,
      catalogIds,
    };

    // Case A: 15 solved catalog problems out of 75 -> 20%
    const solved15Catalog = catalogIds.slice(0, 15).map((id) => ({
      catalogId: id,
      status: 'Solved',
      topic: 'Arrays',
      difficulty: 'Easy',
    }));
    const res15 = calculateReadiness(mernUser, [], solved15Catalog, [], catalogContext);
    assert.equal(res15.breakdown.practice, 20);

    // Case B: 15 solved catalog + 5 solved custom -> (15 + 5) / 75 = 27%
    const with5Custom = [
      ...solved15Catalog,
      ...Array.from({ length: 5 }, (_, i) => ({
        catalogId: null,
        problemName: `Custom ${i}`,
        status: 'Solved',
        topic: 'Arrays',
        difficulty: 'Medium',
      })),
    ];
    const resWithCustom = calculateReadiness(mernUser, [], with5Custom, [], catalogContext);
    assert.equal(resWithCustom.breakdown.practice, 27);

    // Case C: 75 solved catalog + 10 solved custom -> capped at 100%
    const all75PlusCustom = [
      ...catalogIds.map((id) => ({
        catalogId: id,
        status: 'Solved',
        topic: 'Arrays',
        difficulty: 'Easy',
      })),
      ...Array.from({ length: 10 }, () => ({
        catalogId: null,
        status: 'Solved',
        topic: 'Graphs',
        difficulty: 'Hard',
      })),
    ];
    const resCapped = calculateReadiness(mernUser, [], all75PlusCustom, [], catalogContext);
    assert.equal(resCapped.breakdown.practice, 100);

    // Case D: Solved problems from a different sheet's catalogId do not count as active sheet catalog progress
    const otherSheetSolved = [
      { catalogId: 'sql-1', status: 'Solved', topic: 'Joins', difficulty: 'Easy' },
    ];
    const otherRes = calculatePracticeScore(mernUser, { practice: { label: 'DSA' } }, otherSheetSolved, catalogContext);
    assert.equal(otherRes.completedCatalogCount, 0);
    assert.equal(otherRes.score, 0);

    // Case E: Fallback to user target setting when no catalog exists for the domain
    const fallbackRes = calculateReadiness(mernUser, [], solved15Catalog, [], null);
    assert.equal(fallbackRes.breakdown.practice, 10, '15 / 150 target = 10%');
  });

  it('5. normalizeProgressStatus normalizes valid status strings and rejects invalid ones', () => {
    assert.equal(normalizeProgressStatus('not started'), 'Not Started');
    assert.equal(normalizeProgressStatus('Not started'), 'Not Started');
    assert.equal(normalizeProgressStatus('attempted'), 'Attempted');
    assert.equal(normalizeProgressStatus('Solved'), 'Solved');
    assert.equal(normalizeProgressStatus('revisit'), 'Revisit');
    assert.equal(normalizeProgressStatus('unknown-status'), null);
  });
});
