import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  validateGoalTemplates,
  loadCatalogTopicsByDomain,
  generateWeeklyPlan,
  acceptWeeklyPlanForUser,
  computeWeeklySummary,
  getWeekBounds,
} from './goalPlanService.js';
import { calculateGoalProgress } from './goalProgressService.js';
import { acceptGoalPlan, completeTaskGoal, getGoalTemplates } from '../controllers/goalController.js';
import { USER_RESOURCE_LIMITS } from '../config/limits.js';
import GoalTemplate from '../models/GoalTemplate.js';
import WeeklyGoal from '../models/WeeklyGoal.js';
import Activity from '../models/Activity.js';
import { acceptGoalPlanBodySchema } from '../validators/schemas.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const loadDomainJson = async (filename) => {
  const filePath = path.join(__dirname, '../data/goals', filename);
  return JSON.parse(await fs.readFile(filePath, 'utf-8'));
};

describe('Goal Templates, Weekly Plan Rules, Domain Filtering & Task Completion Tests', () => {
  it('1. JSON template files validate cleanly against mern and data_analyst domain skills & catalog topics', async () => {
    const [mernTemplates, daTemplates, javaTemplates, catalogTopics] = await Promise.all([
      loadDomainJson('mern.json'),
      loadDomainJson('data_analyst.json'),
      loadDomainJson('java_backend.json'),
      loadCatalogTopicsByDomain(),
    ]);

    assert.ok(mernTemplates.length >= 10, 'mern.json should have ~10 templates');
    assert.ok(daTemplates.length >= 10, 'data_analyst.json should have ~10 templates');
    assert.ok(javaTemplates.length >= 10, 'java_backend.json should have ~10 templates');

    const { templates: validActive, warnings } = validateGoalTemplates(
      [...mernTemplates, ...daTemplates],
      catalogTopics
    );
    assert.equal(validActive.length, mernTemplates.length + daTemplates.length);
    assert.deepEqual(
      warnings,
      [],
      `Expected zero skill/topic validation warnings for mern and data_analyst, got: ${warnings.join('; ')}`
    );

    const { templates: validJava, warnings: javaWarnings } = validateGoalTemplates(
      javaTemplates,
      catalogTopics
    );
    assert.equal(validJava.length, javaTemplates.length);
    assert.ok(
      javaWarnings.some((w) => w.includes('java_backend')),
      'Should log warning when domain is not registered in domains.js'
    );
  });

  it('2. generateWeeklyPlan applies all rules: pace+20%, weakest core skill, 14d apps gap, 7d interview prep, carry over (max 2), and no duplicates', async () => {
    const mernTemplates = await loadDomainJson('mern.json');
    const daTemplates = await loadDomainJson('data_analyst.json');
    const allTemplates = [...mernTemplates, ...daTemplates];

    const now = new Date('2026-11-30T10:00:00.000Z'); // Monday
    const { weekStart } = getWeekBounds(now);
    const daysAgo = (n) => new Date(now.getTime() - n * 86400000);
    const daysAhead = (n) => new Date(now.getTime() + n * 86400000);

    // User has strong React & JavaScript, weak Node.js (0%)
    const user = {
      domain: 'mern',
      targetRole: 'MERN Developer',
      skills: [
        { name: 'JavaScript', rating: 'Advanced' },
        { name: 'React', rating: 'Advanced' },
        { name: 'MongoDB', rating: 'Intermediate' },
        { name: 'Git', rating: 'Intermediate' },
        { name: 'Express.js', rating: 'Intermediate' },
        { name: 'REST APIs', rating: 'Intermediate' },
      ],
      certifications: [],
    };
    const projects = [
      {
        status: 'Completed',
        technologies: ['React', 'JavaScript', 'MongoDB', 'Git', 'Express.js', 'REST APIs'],
        githubUrl: 'https://github.com/u/p',
      },
    ];

    // 20 problems solved in last 28 days -> 5/week * 1.2 = 6
    const dsaProblems = Array.from({ length: 20 }, (_, i) => ({
      status: 'Solved',
      solvedDate: daysAgo(i + 1),
      topic: 'Arrays',
    }));

    // No applications in last 14 days (oldest was 20 days ago), plus an upcoming interview within 7 days!
    const applications = [
      {
        company: 'Acme Corp',
        dateApplied: daysAgo(20),
        createdAt: daysAgo(20),
        interviewRounds: [
          { roundName: 'Technical 1', date: daysAhead(3), status: 'Upcoming' },
        ],
      },
    ];

    // Unfinished goals from last week (3 unfinished -> cap carry over at 2, and skip duplicate already active this week)
    const lastWeekStart = new Date(weekStart.getTime() - 7 * 86400000);
    const lastWeekEnd = new Date(weekStart.getTime() - 1000);
    const currentWeekEnd = new Date(weekStart.getTime() + 6 * 86400000);

    const existingGoals = [
      // Already active this week -> must NOT be repeated in plan
      {
        _id: 'active-1',
        templateKey: 'mern-arrays-sprint',
        title: 'Complete Core 75 Arrays problems',
        weekStart,
        weekEnd: currentWeekEnd,
        status: 'In Progress',
        currentProgress: 1,
        target: 3,
      },
      // Unfinished from last week #1
      {
        _id: 'prev-1',
        templateKey: 'mern-graphs-sprint',
        kind: 'auto',
        metric: 'sheet_topic_solved',
        topic: 'Graphs',
        title: 'Complete Core 75 Graphs problems',
        weekStart: lastWeekStart,
        weekEnd: lastWeekEnd,
        status: 'Expired',
        currentProgress: 0,
        target: 2,
      },
      // Unfinished from last week #2 (custom task)
      {
        _id: 'prev-2',
        kind: 'task',
        metric: 'custom',
        title: 'Finish system design notes',
        weekStart: lastWeekStart,
        weekEnd: lastWeekEnd,
        status: 'In Progress',
        currentProgress: 0,
        target: 1,
      },
      // Unfinished from last week #3 (should be capped at 2 carriedOver)
      {
        _id: 'prev-3',
        kind: 'task',
        metric: 'custom',
        title: 'Third unfinished task',
        weekStart: lastWeekStart,
        weekEnd: lastWeekEnd,
        status: 'In Progress',
        currentProgress: 0,
        target: 1,
      },
      // Already active template from last week should NOT be carried over if active this week
      {
        _id: 'prev-dup',
        templateKey: 'mern-arrays-sprint',
        title: 'Complete Core 75 Arrays problems',
        weekStart: lastWeekStart,
        weekEnd: lastWeekEnd,
        status: 'Expired',
        currentProgress: 1,
        target: 3,
      },
    ];

    const plan = generateWeeklyPlan({
      user,
      templates: allTemplates,
      existingGoals,
      dsaProblems,
      applications,
      projects,
      now,
    });

    assert.equal(plan.domain, 'mern');
    assert.ok(plan.items.length <= 6 && plan.items.length === 6);

    // 1. Practice pace: 20/4 = 5/wk * 1.2 = 6
    const practiceItem = plan.items.find((i) => i.templateKey === 'mern-dsa-weekly-pace');
    assert.ok(practiceItem, 'Should include practice pace goal');
    assert.equal(practiceItem.target, 6);
    assert.match(practiceItem.reason, /4-week pace/);

    // 2. Weakest core skill: Node.js
    const skillTask = plan.items.find((i) => i.reason?.includes('Weakest skill: Node.js'));
    assert.ok(skillTask, 'Should include weakest core skill task for Node.js');
    assert.equal(skillTask.kind, 'task');

    // 3. Applications gap (no apps in 14d)
    const appsGoal = plan.items.find((i) => i.templateKey === 'mern-applications-weekly');
    assert.ok(appsGoal, 'Should include applications goal when none in last 14 days');

    // 4. Interview prep within 7d
    const prepItem = plan.items.find((i) => i.templateKey === 'mern-task-interview-prep');
    assert.ok(prepItem, 'Should include interview prep task for round within 7 days');
    assert.match(prepItem.reason, /Acme Corp/);

    // 5. Carried over items capped at 2
    const carriedItems = plan.items.filter((i) => i.carriedOver);
    assert.equal(carriedItems.length, 2, 'Should carry over at most 2 unfinished items');

    // 6. Active template from this week not repeated, and domain strictly mern
    assert.equal(
      plan.items.some((i) => i.templateKey === 'mern-arrays-sprint'),
      false,
      'Must not repeat template already active this week'
    );
    assert.equal(
      plan.items.some((i) => i.domain !== 'mern'),
      false,
      'Plan must only use active domain templates'
    );
  });

  it('3. generateWeeklyPlan omits applications goal when applied recently and switches cleanly when user domain changes', async () => {
    const mernTemplates = await loadDomainJson('mern.json');
    const daTemplates = await loadDomainJson('data_analyst.json');
    const allTemplates = [...mernTemplates, ...daTemplates];
    const now = new Date('2026-11-30T10:00:00.000Z');

    const analystUser = {
      domain: 'data_analyst',
      targetRole: 'Data Analyst',
      skills: [{ name: 'SQL', rating: 'Advanced' }],
      certifications: [],
    };
    const recentApplications = [
      { company: 'Spotify', dateApplied: new Date('2026-11-28T10:00:00.000Z') },
    ];

    const plan = generateWeeklyPlan({
      user: analystUser,
      templates: allTemplates,
      existingGoals: [],
      dsaProblems: [],
      applications: recentApplications,
      projects: [],
      now,
    });

    assert.equal(plan.domain, 'data_analyst');
    assert.equal(
      plan.items.some((i) => i.metric === 'applications_added'),
      false,
      'Should not suggest applications goal when user applied within 14 days'
    );
    assert.ok(
      plan.items.every((i) => i.domain === 'data_analyst'),
      'Domain switch must use data_analyst templates only'
    );
  });

  it('4. sheet_topic_solved counts only solved catalog problems matching goal.topic in week range', () => {
    const startDate = new Date('2026-11-23T00:00:00.000Z');
    const endDate = new Date('2026-11-29T23:59:59.999Z');

    const goal = {
      metric: 'sheet_topic_solved',
      topic: 'Graphs',
      target: 3,
      startDate,
      endDate,
    };

    const dsaProblems = [
      { catalogId: 'cat-1', topic: 'Graphs', status: 'Solved', solvedDate: new Date('2026-11-25T10:00:00Z') },
      { catalogId: 'cat-2', topic: 'Graphs', status: 'Solved', solvedDate: new Date('2026-11-26T10:00:00Z') },
      // Custom problem (no catalogId) should NOT count for sheet_topic_solved
      { catalogId: null, topic: 'Graphs', status: 'Solved', solvedDate: new Date('2026-11-27T10:00:00Z') },
      // Different topic should NOT count
      { catalogId: 'cat-3', topic: 'Arrays', status: 'Solved', solvedDate: new Date('2026-11-27T10:00:00Z') },
    ];

    assert.equal(calculateGoalProgress(goal, { dsaProblems }), 2);
  });

  it('5. acceptWeeklyPlanForUser is idempotent (no duplicate goals created on repeat accept)', async () => {
    const { acceptWeeklyPlanForUser } = await import('./goalPlanService.js');

    const now = new Date('2026-11-30T10:00:00.000Z');
    const { weekStart, weekEnd } = getWeekBounds(now);
    const storedGoals = [];
    const loggedActivities = [];

    const origTplFind = GoalTemplate.find;
    const origGoalFind = WeeklyGoal.find;
    const origGoalCreate = WeeklyGoal.create;
    const origActCreate = Activity.create;

    try {
      GoalTemplate.find = () => ({
        lean: async () => [
          {
            key: 'mern-dsa-weekly-pace',
            domain: 'mern',
            title: 'Solve DSA practice problems',
            kind: 'auto',
            metric: 'problems_solved',
            target: 6,
            focusSkills: ['JavaScript'],
          },
        ],
      });
      WeeklyGoal.find = async () => storedGoals;
      WeeklyGoal.create = async (doc) => {
        const created = { _id: `g-${storedGoals.length + 1}`, ...doc };
        storedGoals.push(created);
        return created;
      };
      Activity.create = async (doc) => {
        loggedActivities.push(doc);
        return doc;
      };

      const first = await acceptWeeklyPlanForUser('user-1', {
        items: [{ templateKey: 'mern-dsa-weekly-pace', target: 8 }],
        now,
        userDomain: 'mern',
      });
      assert.equal(first.createdCount, 1);
      assert.equal(first.skippedCount, 0);
      assert.equal(storedGoals[0].target, 8);
      assert.equal(storedGoals[0].weekStart.getTime(), weekStart.getTime());
      assert.equal(storedGoals[0].weekEnd.getTime(), weekEnd.getTime());

      // Second call with same templateKey for same week -> skipped, no duplicate!
      const second = await acceptWeeklyPlanForUser('user-1', {
        items: [{ templateKey: 'mern-dsa-weekly-pace', target: 8 }],
        now,
        userDomain: 'mern',
      });
      assert.equal(second.createdCount, 0);
      assert.equal(second.skippedCount, 1);
      assert.equal(storedGoals.length, 1);
      assert.equal(loggedActivities.length, 1);
    } finally {
      GoalTemplate.find = origTplFind;
      WeeklyGoal.find = origGoalFind;
      WeeklyGoal.create = origGoalCreate;
      Activity.create = origActCreate;
    }
  });

  it('6. getGoalTemplates filters by domain/level/skill and completeTaskGoal marks complete with proofUrl and logs activity', async () => {
    const origTplFind = GoalTemplate.find;
    const origGoalFindOne = WeeklyGoal.findOne;
    const origActCreate = Activity.create;

    let capturedQuery = null;
    const loggedActivities = [];

    try {
      GoalTemplate.find = (q) => {
        capturedQuery = q;
        return {
          sort: () => ({
            lean: async () => [{ key: 'da-task-powerbi-dashboard', domain: 'data_analyst' }],
          }),
        };
      };

      const tplRes = {
        body: null,
        json(payload) {
          this.body = payload;
          return this;
        },
      };
      await getGoalTemplates(
        {
          user: { domain: 'mern' },
          query: { domain: 'data_analyst', level: 'intermediate', skill: 'Power BI' },
        },
        tplRes,
        () => {}
      );
      assert.equal(capturedQuery.domain, 'data_analyst');
      assert.equal(capturedQuery.level, 'intermediate');
      assert.equal(capturedQuery.focusSkills, 'Power BI');
      assert.equal(tplRes.body.count, 1);

      // Task completion with proofUrl + Activity logging
      const fakeGoal = {
        _id: '507f1f77bcf86cd799439011',
        userId: 'user-1',
        title: 'Publish an interactive Power BI KPI dashboard',
        kind: 'task',
        target: 1,
        currentProgress: 0,
        status: 'In Progress',
        proofUrl: '',
        completedAt: null,
        async save() {
          return this;
        },
      };

      WeeklyGoal.findOne = async () => fakeGoal;
      Activity.create = async (doc) => {
        loggedActivities.push(doc);
        return doc;
      };

      const compRes = {
        body: null,
        json(payload) {
          this.body = payload;
          return this;
        },
      };
      await completeTaskGoal(
        {
          params: { id: '507f1f77bcf86cd799439011' },
          user: { _id: 'user-1' },
          body: { proofUrl: 'https://github.com/user/powerbi-demo' },
        },
        compRes,
        () => {}
      );

      assert.equal(compRes.body.success, true);
      assert.equal(fakeGoal.status, 'Completed');
      assert.equal(fakeGoal.currentProgress, 1);
      assert.equal(fakeGoal.proofUrl, 'https://github.com/user/powerbi-demo');
      assert.ok(fakeGoal.completedAt instanceof Date);
      assert.equal(loggedActivities.length, 1);
      assert.match(loggedActivities[0].message, /Completed task:/);

      // Weekly summary helper sanity check
      const summary = computeWeeklySummary([fakeGoal], { week: 'current' });
      assert.equal(summary.completed, 0, 'fakeGoal has no weekStart/weekEnd so excluded unless set');
    } finally {
      GoalTemplate.find = origTplFind;
      WeeklyGoal.findOne = origGoalFindOne;
      Activity.create = origActCreate;
    }
  });

  it('7. acceptGoalPlanBodySchema accepts valid metric, metric: null, and omitted metric, while rejecting invalid metric strings', () => {
    const validString = acceptGoalPlanBodySchema.safeParse({
      week: 'current',
      items: [{ templateKey: 'mern-dsa-weekly-pace', kind: 'auto', metric: 'problems_solved', target: 6 }],
    });
    assert.equal(validString.success, true);

    const validNull = acceptGoalPlanBodySchema.safeParse({
      week: 'current',
      items: [{ templateKey: 'mern-task-js-async-drill', kind: 'task', metric: null, target: 1 }],
    });
    assert.equal(validNull.success, true);
    assert.equal(validNull.data.items[0].metric, null);

    const validOmitted = acceptGoalPlanBodySchema.safeParse({
      week: 'current',
      items: [{ templateKey: 'mern-task-js-async-drill', kind: 'task', target: 1 }],
    });
    assert.equal(validOmitted.success, true);
    assert.equal(validOmitted.data.items[0].metric, undefined);

    const invalidMetric = acceptGoalPlanBodySchema.safeParse({
      week: 'current',
      items: [{ templateKey: 'mern-dsa-weekly-pace', kind: 'auto', metric: 'invalid_metric', target: 5 }],
    });
    assert.equal(invalidMetric.success, false);
  });

  it('8. acceptWeeklyPlanForUser & acceptGoalPlan enforce 100-goal batch limit atomically, deduplicate within batch, allow duplicate-only retries at/above limit, and recover from E11000', async () => {
    const now = new Date('2026-11-30T10:00:00.000Z');
    const { weekStart, weekEnd } = getWeekBounds(now);
    const maxGoals = USER_RESOURCE_LIMITS.goals;

    const makeStoredGoal = (idx, overrides = {}) => ({
      _id: `stored-${idx}`,
      userId: 'user-cap',
      templateKey: `existing-key-${idx}`,
      title: `Existing Goal ${idx}`,
      kind: 'task',
      metric: 'custom',
      target: 1,
      status: idx % 2 === 0 ? 'Completed' : 'Expired',
      weekStart: new Date('2026-10-05T00:00:00.000Z'),
      weekEnd: new Date('2026-10-11T23:59:59.999Z'),
      ...overrides,
    });

    const origTplFind = GoalTemplate.find;
    const origGoalFind = WeeklyGoal.find;
    const origGoalFindOne = WeeklyGoal.findOne;
    const origGoalCreate = WeeklyGoal.create;
    const origActCreate = Activity.create;

    let storedGoals = [];
    let loggedActivities = [];

    try {
      GoalTemplate.find = () => ({ lean: async () => [] });
      WeeklyGoal.find = async () => storedGoals;
      WeeklyGoal.create = async (doc) => {
        const created = { _id: `new-${storedGoals.length + 1}`, ...doc };
        storedGoals.push(created);
        return created;
      };
      Activity.create = async (doc) => {
        loggedActivities.push(doc);
        return doc;
      };

      // A. Deduplicate duplicate templateKey and case/whitespace-normalized titles within a single batch at 99 existing
      storedGoals = Array.from({ length: maxGoals - 1 }, (_, i) => makeStoredGoal(i));
      const inBatchDupRes = await acceptWeeklyPlanForUser('user-cap', {
        items: [
          { templateKey: 'dup-key', title: 'Build GraphQL API', kind: 'task', target: 1 },
          { templateKey: 'dup-key', title: 'Build GraphQL API', kind: 'task', target: 1 },
          { templateKey: null, title: '  build graphql api  ', kind: 'task', target: 1 },
        ],
        now,
        userDomain: 'mern',
      });
      assert.equal(inBatchDupRes.createdCount, 1, 'Should collapse in-batch template & title duplicates to 1 new goal');
      assert.equal(inBatchDupRes.skippedCount, 2);
      assert.equal(storedGoals.length, maxGoals);

      // B. 99 existing (Completed/Expired) + 5 new -> reject entire batch cleanly with 0 created
      storedGoals = Array.from({ length: maxGoals - 1 }, (_, i) => makeStoredGoal(i));
      const activityCountBefore = loggedActivities.length;
      await assert.rejects(
        () =>
          acceptWeeklyPlanForUser('user-cap', {
            items: [1, 2, 3, 4, 5].map((n) => ({
              templateKey: `new-k-${n}`,
              title: `New Goal ${n}`,
              kind: 'task',
              target: 1,
            })),
            now,
          }),
        (err) => err.statusCode === 400 && /exceed the limit of 100/i.test(err.message)
      );
      assert.equal(storedGoals.length, maxGoals - 1, 'No partial goals should be persisted on rejection');
      assert.equal(loggedActivities.length, activityCountBefore);

      // C. >100 existing + duplicate-only retry through acceptGoalPlan controller -> 200 idempotent success
      const currentBounds = getWeekBounds(new Date());
      storedGoals = Array.from({ length: maxGoals + 2 }, (_, i) =>
        makeStoredGoal(
          i,
          i === 0
            ? { weekStart: currentBounds.weekStart, weekEnd: currentBounds.weekEnd, status: 'In Progress' }
            : {}
        )
      );
      const ctrlRes = {
        statusCode: 200,
        body: null,
        status(code) {
          this.statusCode = code;
          return this;
        },
        json(payload) {
          this.body = payload;
          return this;
        },
      };
      let nextErr = null;
      await acceptGoalPlan(
        {
          user: { _id: 'user-cap', domain: 'mern' },
          body: {
            week: 'current',
            items: [{ templateKey: 'existing-key-0', title: 'Existing Goal 0', kind: 'task', target: 1 }],
          },
        },
        ctrlRes,
        (err) => {
          nextErr = err;
        }
      );
      assert.equal(nextErr, null);
      assert.equal(ctrlRes.statusCode, 200);
      assert.equal(ctrlRes.body.createdCount, 0);
      assert.equal(storedGoals.length, maxGoals + 2);

      // D. Cross-process E11000 duplicate-key recovery in WeeklyGoal.create
      const winnerDoc = {
        _id: 'winner-1',
        userId: 'user-e11000',
        templateKey: 'race-tpl-1',
        title: 'Race Goal 1',
        weekStart,
        weekEnd,
      };
      storedGoals = [];
      WeeklyGoal.create = async () => {
        const dupErr = new Error('E11000 duplicate key error');
        dupErr.code = 11000;
        throw dupErr;
      };
      WeeklyGoal.findOne = async ({ templateKey }) =>
        templateKey === 'race-tpl-1' ? winnerDoc : null;

      const raceRecoveryRes = await acceptWeeklyPlanForUser('user-e11000', {
        items: [{ templateKey: 'race-tpl-1', title: 'Race Goal 1', kind: 'task', target: 1 }],
        now,
      });
      assert.equal(raceRecoveryRes.createdCount, 0);
      assert.equal(raceRecoveryRes.skippedCount, 1);
      assert.equal(raceRecoveryRes.goals[0]._id, 'winner-1');
    } finally {
      GoalTemplate.find = origTplFind;
      WeeklyGoal.find = origGoalFind;
      WeeklyGoal.findOne = origGoalFindOne;
      WeeklyGoal.create = origGoalCreate;
      Activity.create = origActCreate;
    }
  });
});

