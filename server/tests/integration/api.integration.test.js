import { jest } from '@jest/globals';
import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../../server.js';
import { resetAllRateLimitersForTest } from '../../middleware/rateLimiters.js';
import { RATE_LIMIT_CONFIG } from '../../config/limits.js';

import User from '../../models/User.js';
import CatalogProblem from '../../models/CatalogProblem.js';
import CatalogJob from '../../models/CatalogJob.js';
import LiveJob from '../../models/LiveJob.js';
import GoalTemplate from '../../models/GoalTemplate.js';
import Question from '../../models/Question.js';
import QuestionProgress from '../../models/QuestionProgress.js';
import TestAttempt from '../../models/TestAttempt.js';
import DSAProblem from '../../models/DSAProblem.js';
import Application from '../../models/Application.js';
import WeeklyGoal from '../../models/WeeklyGoal.js';
import ScoreSnapshot from '../../models/ScoreSnapshot.js';
import Resume from '../../models/Resume.js';
import ResumeAnalysis from '../../models/ResumeAnalysis.js';
import { takeSnapshotForUser } from '../../services/snapshotService.js';
import { tokensMatch } from '../../routes/adminRoutes.js';

jest.setTimeout(60000);

let mongoServer;
let app;

let userAToken;
let userAId;
let userBToken;
let userBId;
let demoToken;

let seededCatalogProblem;
let seededCatalogJob;
let seededLiveJob;
let seededQuestions = [];

async function seedStaticFixtures() {
  seededCatalogProblem = await CatalogProblem.create({
    title: 'Two Sum',
    slug: 'two-sum',
    topic: 'Arrays',
    difficulty: 'easy',
    platform: 'LeetCode',
    url: 'https://leetcode.com/problems/two-sum/',
    sheet: 'core75',
    domain: 'mern',
    order: 1,
  });

  seededCatalogJob = await CatalogJob.create({
    company: 'Example Corp',
    slug: 'example-corp-sde-1',
    title: 'Junior MERN Developer',
    domain: 'mern',
    location: 'Remote',
    level: 'Junior',
    skills: ['JavaScript', 'React', 'Node.js'],
    url: 'https://example.com/jobs/mern-1',
    order: 1,
  });

  seededLiveJob = await LiveJob.create({
    externalId: 'live-101',
    source: 'greenhouse',
    company: 'Example Live Co',
    title: 'Graduate Software Engineer',
    location: 'Remote',
    url: 'https://example.com/live/101',
    domain: 'mern',
    domains: ['mern'],
    fetchedAt: new Date(),
  });

  await GoalTemplate.create([
    {
      key: 'mern-auto-problems',
      domain: 'mern',
      title: 'Solve 5 DSA problems',
      kind: 'auto',
      metric: 'problems_solved',
      target: 5,
      minTarget: 3,
      maxTarget: 15,
      focusSkills: ['JavaScript'],
      active: true,
    },
    {
      key: 'mern-task-node',
      domain: 'mern',
      title: 'Build Express middleware practice',
      kind: 'task',
      metric: null,
      target: 1,
      focusSkills: ['Node.js'],
      estimatedMinutes: 45,
      active: true,
    },
  ]);

  seededQuestions = await Question.create([
    {
      key: 'mern-js-int-1',
      domain: 'mern',
      topic: 'JavaScript',
      difficulty: 'easy',
      type: 'mcq',
      prompt: 'Which array method returns a new array without mutating the original?',
      options: ['map', 'splice', 'sort'],
      correctIndex: 0,
      explanation: 'Array.prototype.map returns a fresh array.',
      active: true,
    },
    {
      key: 'mern-react-int-2',
      domain: 'mern',
      topic: 'React',
      difficulty: 'medium',
      type: 'mcq',
      prompt: 'Which hook runs side effects after commit?',
      options: ['useMemo', 'useEffect', 'useRef'],
      correctIndex: 1,
      explanation: 'useEffect runs after React commits DOM updates.',
      active: true,
    },
    {
      key: 'mern-node-int-3',
      domain: 'mern',
      topic: 'Node.js',
      difficulty: 'hard',
      type: 'mcq',
      prompt: 'Which phase executes setImmediate callbacks?',
      options: ['check phase', 'timers phase', 'idle phase'],
      correctIndex: 0,
      explanation: 'setImmediate runs during the check phase of the event loop.',
      active: true,
    },
  ]);
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  process.env.MONGO_URI = uri;
  await mongoose.connect(uri);
  app = createApp();
  await seedStaticFixtures();

  // Register User A & User B
  const resA = await request(app).post('/api/auth/register').send({
    name: 'Alice Dev',
    email: 'alice@example.com',
    password: 'Password123!',
    confirmPassword: 'Password123!',
    domain: 'mern',
  });
  userAToken = resA.body.data.token;
  userAId = resA.body.data._id;

  const resB = await request(app).post('/api/auth/register').send({
    name: 'Bob Dev',
    email: 'bob@example.com',
    password: 'Password123!',
    confirmPassword: 'Password123!',
    domain: 'mern',
  });
  userBToken = resB.body.data.token;
  userBId = resB.body.data._id;

  // Create Demo User for demo lock test
  await User.create({
    name: 'Demo User',
    email: 'demo@careertrack.dev',
    password: 'DemoPassword123!',
    domain: 'mern',
    targetRole: 'MERN Developer',
  });
  const demoLogin = await request(app).post('/api/auth/login').send({
    email: 'demo@careertrack.dev',
    password: 'DemoPassword123!',
  });
  demoToken = demoLogin.body.data.token;
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Health, Auth & Protected Routes', () => {
  test('GET /api/health verifies active database connection', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.db).toBe('connected');
  });

  test('Protected routes reject unauthenticated requests with 401', async () => {
    const protectedEndpoints = [
      ['get', '/api/auth/me'],
      ['get', '/api/dashboard'],
      ['get', '/api/dsa'],
      ['get', '/api/catalog'],
      ['get', '/api/projects'],
      ['get', '/api/applications'],
      ['get', '/api/goals'],
      ['get', '/api/skills'],
      ['get', '/api/readiness'],
      ['get', '/api/analytics'],
      ['get', '/api/questions'],
      ['post', '/api/mocks'],
      ['get', '/api/me/export'],
      ['delete', '/api/me'],
    ];

    for (const [method, url] of protectedEndpoints) {
      const res = await request(app)[method](url);
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    }
  });

  test('Auth login, /auth/me, and demo email/password lock work correctly', async () => {
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.email).toBe('alice@example.com');

    // Demo account cannot change password or email
    const pwBlock = await request(app)
      .put('/api/settings')
      .set('Authorization', `Bearer ${demoToken}`)
      .send({ currentPassword: 'DemoPassword123!', newPassword: 'NewPassword123!' });
    expect(pwBlock.status).toBe(403);

    const emailBlock = await request(app)
      .put('/api/profile')
      .set('Authorization', `Bearer ${demoToken}`)
      .send({ email: 'hijacked@example.com' });
    expect(emailBlock.status).toBe(403);

    // Demo account cannot be deleted
    const delDemo = await request(app)
      .delete('/api/me')
      .set('Authorization', `Bearer ${demoToken}`)
      .send({ password: 'DemoPassword123!' });
    expect(delDemo.status).toBe(403);
  });
});

describe('Zod Validation Error Shape', () => {
  test('Returns standardized { success: false, message, errors: [{ field, message }] } on invalid payloads', async () => {
    const badDsa = await request(app)
      .post('/api/dsa')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ problemName: '', difficulty: 'Impossible' });
    expect(badDsa.status).toBe(400);
    expect(badDsa.body.success).toBe(false);
    expect(Array.isArray(badDsa.body.errors)).toBe(true);
    expect(badDsa.body.errors[0]).toHaveProperty('field');
    expect(badDsa.body.errors[0]).toHaveProperty('message');

    const badSkill = await request(app)
      .post('/api/skills/self-rating')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ skillName: 'React', rating: 'Grandmaster' });
    expect(badSkill.status).toBe(400);
    expect(badSkill.body.errors[0].field).toBe('rating');

    const badParam = await request(app)
      .get('/api/applications/not-an-object-id')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(badParam.status).toBe(400);
    expect(badParam.body.errors[0].field).toBe('id');
  });
});

describe('User Isolation Across Resources', () => {
  test('User B cannot read, modify, or delete User A problems, projects, applications, goals, or mock tests', async () => {
    // 1. DSA Problem
    const dsaRes = await request(app)
      .post('/api/dsa')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        problemName: 'Binary Search',
        topic: 'Binary Search',
        difficulty: 'Easy',
        status: 'Solved',
      });
    expect(dsaRes.status).toBe(201);
    const problemId = dsaRes.body.data._id;

    expect(
      (await request(app).get(`/api/dsa/${problemId}`).set('Authorization', `Bearer ${userBToken}`)).status
    ).toBe(404);
    expect(
      (
        await request(app)
          .put(`/api/dsa/${problemId}`)
          .set('Authorization', `Bearer ${userBToken}`)
          .send({ status: 'Attempted' })
      ).status
    ).toBe(404);
    expect(
      (await request(app).delete(`/api/dsa/${problemId}`).set('Authorization', `Bearer ${userBToken}`)).status
    ).toBe(404);

    // 2. Project
    const projRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        name: 'CareerTrack Portfolio',
        description: 'Full-stack MERN tracker',
        technologies: ['React', 'Node.js', 'MongoDB'],
        status: 'Completed',
        githubUrl: 'https://github.com/example/careertrack',
      });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.data._id;
    expect(
      (await request(app).get(`/api/projects/${projectId}`).set('Authorization', `Bearer ${userBToken}`)).status
    ).toBe(404);

    // 3. Application + embedded Round isolation
    const appRes = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ company: 'Acme', role: 'SDE 1', status: 'Applied' });
    expect(appRes.status).toBe(201);
    const appId = appRes.body.data._id;
    expect(
      (await request(app).get(`/api/applications/${appId}`).set('Authorization', `Bearer ${userBToken}`)).status
    ).toBe(404);
    expect(
      (
        await request(app)
          .post(`/api/applications/${appId}/rounds`)
          .set('Authorization', `Bearer ${userBToken}`)
          .send({ roundName: 'Technical 1' })
      ).status
    ).toBe(404);

    // 4. Weekly Goal
    const goalRes = await request(app)
      .post('/api/goals')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        title: 'Solve 5 problems',
        target: 5,
        metric: 'problems_solved',
        endDate: new Date(Date.now() + 7 * 86400000).toISOString(),
      });
    expect(goalRes.status).toBe(201);
    const goalId = goalRes.body.data._id;
    expect(
      (
        await request(app)
          .post(`/api/goals/${goalId}/complete`)
          .set('Authorization', `Bearer ${userBToken}`)
          .send({ completed: true })
      ).status
    ).toBe(404);
    expect(
      (await request(app).delete(`/api/goals/${goalId}`).set('Authorization', `Bearer ${userBToken}`)).status
    ).toBe(404);

    // User B list endpoints stay isolated
    const bDsaList = await request(app).get('/api/dsa').set('Authorization', `Bearer ${userBToken}`);
    expect(bDsaList.body.data.length).toBe(0);
  });

  test('PUT /api/dsa/:id preserves omitted solvedDate, clears on null or empty string, and updates valid ISO dates', async () => {
    const initialDate = '2026-03-10T00:00:00.000Z';
    const createRes = await request(app)
      .post('/api/dsa')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        problemName: 'Merge Intervals',
        topic: 'Arrays',
        difficulty: 'Medium',
        status: 'Solved',
        solvedDate: initialDate,
        notes: 'Sort by start time',
      });
    expect(createRes.status).toBe(201);
    const problemId = createRes.body.data._id;

    // 1. Update notes only (omitting solvedDate) -> preserves original solvedDate
    const preserveRes = await request(app)
      .put(`/api/dsa/${problemId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ notes: 'Sort by start time and merge' });
    expect(preserveRes.status).toBe(200);
    const afterPreserve = await DSAProblem.findById(problemId).lean();
    expect(new Date(afterPreserve.solvedDate).toISOString()).toBe(initialDate);

    // 2. Explicit solvedDate: null -> clears stored solvedDate to null
    const clearNullRes = await request(app)
      .put(`/api/dsa/${problemId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ solvedDate: null });
    expect(clearNullRes.status).toBe(200);
    expect(clearNullRes.body.data.solvedDate).toBeNull();
    const afterNull = await DSAProblem.findById(problemId).lean();
    expect(afterNull.solvedDate).toBeNull();

    // 3. Set valid date again, then update with solvedDate: '' -> clears stored solvedDate to null
    const midDate = '2026-03-15T00:00:00.000Z';
    const setMidRes = await request(app)
      .put(`/api/dsa/${problemId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ solvedDate: midDate });
    expect(setMidRes.status).toBe(200);
    expect(new Date((await DSAProblem.findById(problemId).lean()).solvedDate).toISOString()).toBe(
      midDate
    );

    const clearEmptyRes = await request(app)
      .put(`/api/dsa/${problemId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ solvedDate: '' });
    expect(clearEmptyRes.status).toBe(200);
    expect(clearEmptyRes.body.data.solvedDate).toBeNull();
    const afterEmpty = await DSAProblem.findById(problemId).lean();
    expect(afterEmpty.solvedDate).toBeNull();

    // 4. Set another valid ISO date -> updates stored solvedDate cleanly
    const finalDate = '2026-04-01T00:00:00.000Z';
    const finalRes = await request(app)
      .put(`/api/dsa/${problemId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ solvedDate: finalDate });
    expect(finalRes.status).toBe(200);
    const afterFinal = await DSAProblem.findById(problemId).lean();
    expect(new Date(afterFinal.solvedDate).toISOString()).toBe(finalDate);
  });
});

describe('Readiness Calculation, Goal Plan Rules & Job Save Idempotency', () => {
  test('GET /api/readiness computes weighted readiness from user activity', async () => {
    // Mark seeded catalog problem solved for User A
    const patchCat = await request(app)
      .patch(`/api/catalog/${seededCatalogProblem._id}/progress`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ status: 'Solved' });
    expect(patchCat.status).toBe(200);

    const readyA = await request(app)
      .get('/api/readiness')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(readyA.status).toBe(200);
    expect(readyA.body.data.overallReadiness).toBeGreaterThan(0);

    // User B with zero progress has lower readiness
    const readyB = await request(app)
      .get('/api/readiness')
      .set('Authorization', `Bearer ${userBToken}`);
    expect(readyB.status).toBe(200);
    expect(readyB.body.data.overallReadiness).toBeLessThan(readyA.body.data.overallReadiness);
  });

  test('Goal plan rules suggest items and acceptWeeklyPlan is idempotent', async () => {
    const planRes = await request(app)
      .get('/api/goals/plan?week=current')
      .set('Authorization', `Bearer ${userBToken}`);
    expect(planRes.status).toBe(200);
    expect(Array.isArray(planRes.body.data.items)).toBe(true);
    expect(planRes.body.data.items.length).toBeGreaterThan(0);

    const firstAccept = await request(app)
      .post('/api/goals/plan/accept')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ templateKeys: ['mern-auto-problems', 'mern-task-node'], week: 'current' });
    expect(firstAccept.status).toBe(201);
    expect(firstAccept.body.createdCount).toBe(2);

    const secondAccept = await request(app)
      .post('/api/goals/plan/accept')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ templateKeys: ['mern-auto-problems', 'mern-task-node'], week: 'current' });
    expect(secondAccept.status).toBe(200);
    expect(secondAccept.body.createdCount).toBe(0);
  });

  test('POST /api/goals/plan/accept accepts auto and task (metric: null) items and rejects invalid metric strings', async () => {
    const acceptRes = await request(app)
      .post('/api/goals/plan/accept')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        week: 'current',
        items: [
          {
            templateKey: 'mern-auto-problems',
            kind: 'auto',
            metric: 'problems_solved',
            target: 5,
            title: 'Solve 5 DSA problems',
            focusSkills: ['JavaScript'],
          },
          {
            templateKey: 'mern-task-node',
            kind: 'task',
            metric: null,
            target: 1,
            title: 'Build Express middleware practice',
            focusSkills: ['Node.js'],
            estimatedMinutes: 45,
          },
        ],
      });

    expect(acceptRes.status).toBe(201);
    expect(acceptRes.body.success).toBe(true);
    expect(acceptRes.body.createdCount).toBe(2);
    expect(Array.isArray(acceptRes.body.data)).toBe(true);
    expect(acceptRes.body.data).toHaveLength(2);

    const autoGoal = acceptRes.body.data.find((g) => g.templateKey === 'mern-auto-problems');
    const taskGoal = acceptRes.body.data.find((g) => g.templateKey === 'mern-task-node');

    expect(autoGoal).toBeDefined();
    expect(autoGoal.kind).toBe('auto');
    expect(autoGoal.metric).toBe('problems_solved');

    expect(taskGoal).toBeDefined();
    expect(taskGoal.kind).toBe('task');
    expect(taskGoal.metric).toBe('custom');

    const storedTask = await WeeklyGoal.findById(taskGoal._id).lean();
    expect(storedTask.kind).toBe('task');
    expect(storedTask.metric).toBe('custom');

    const invalidRes = await request(app)
      .post('/api/goals/plan/accept')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        week: 'current',
        items: [
          {
            templateKey: 'mern-auto-problems',
            kind: 'auto',
            metric: 'invalid_metric_name',
            target: 5,
          },
        ],
      });

    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.success).toBe(false);
    expect(invalidRes.body.errors[0].field).toBe('items.0.metric');
  });

  test('Catalog & Live job save endpoints are idempotent and prevent duplicate saved applications', async () => {
    const saveCat1 = await request(app)
      .post(`/api/jobs/catalog/${seededCatalogJob._id}/save`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(saveCat1.status).toBe(201);
    expect(saveCat1.body.alreadySaved).toBe(false);

    const saveCat2 = await request(app)
      .post(`/api/jobs/catalog/${seededCatalogJob._id}/save`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(saveCat2.status).toBe(200);
    expect(saveCat2.body.alreadySaved).toBe(true);
    expect(saveCat2.body.data._id).toBe(saveCat1.body.data._id);

    const saveLive1 = await request(app)
      .post(`/api/jobs/live/${seededLiveJob._id}/save`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(saveLive1.status).toBe(201);

    const saveLive2 = await request(app)
      .post(`/api/jobs/live/${seededLiveJob._id}/save`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(saveLive2.status).toBe(200);
    expect(saveLive2.body.alreadySaved).toBe(true);
  });
});

describe('Quizzes, Timed Mocks, Negative Marking & Deadline Enforcement', () => {
  test('Topic quiz hides answers before submit, grades on server, and schedules wrong items for revision', async () => {
    const startRes = await request(app)
      .post('/api/quizzes')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ topic: 'JavaScript', count: 1, difficulty: 'easy' });
    expect(startRes.status).toBe(201);
    expect(startRes.body.data.questions[0].correctIndex).toBeNull();

    const attemptId = startRes.body.data.attemptId;
    const qId = startRes.body.data.questions[0]._id;

    // Submit wrong option (1 instead of 0) — verify User B cannot submit User A's quiz
    const submitOther = await request(app)
      .post(`/api/quizzes/${attemptId}/submit`)
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ answers: [{ questionId: qId, selectedIndex: 0 }] });
    expect(submitOther.status).toBe(404);

    const submitRes = await request(app)
      .post(`/api/quizzes/${attemptId}/submit`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ answers: [{ questionId: qId, selectedIndex: 1 }] });
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.score).toBe(0);
    expect(submitRes.body.data.results[0].correctIndex).toBe(0);

    const progress = await QuestionProgress.findOne({ userId: userAId, questionId: qId }).lean();
    expect(progress.status).toBe('needs revision');
    expect(progress.nextReviewDate).toBeTruthy();

    // User B's Question Bank progress remains untouched and answers stay hidden
    const qListB = await request(app)
      .get('/api/questions')
      .set('Authorization', `Bearer ${userBToken}`);
    expect(qListB.status).toBe(200);
    const bQuestion = qListB.body.data.find((q) => String(q._id) === String(qId));
    expect(bQuestion.progress.status).toBe('not_started');
    expect(bQuestion.correctIndex).toBeNull();
  });

  test('Mock test supports negative marking, resume state, user isolation, and strict deadline enforcement', async () => {
    // 1. Start mock with negative marking (-0.25)
    const startMock = await request(app)
      .post('/api/mocks')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        preset: 'quick_10',
        negativeMarking: true,
        negativePenalty: 0.25,
      });
    expect(startMock.status).toBe(201);
    const mockId = startMock.body.data.attemptId;
    const qs = startMock.body.data.questions;
    expect(qs.length).toBe(3);
    expect(qs.every((q) => q.correctIndex === null)).toBe(true);

    // 2. Autosave Q0 (correct: 0) and Q1 (wrong: 0 instead of 1), flag Q2
    const patch0 = await request(app)
      .patch(`/api/mocks/${mockId}/answer`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ questionId: qs[0]._id, selectedIndex: qs[0].key === 'mern-react-int-2' ? 1 : 0 });
    expect(patch0.status).toBe(200);

    const patch1 = await request(app)
      .patch(`/api/mocks/${mockId}/answer`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ questionId: qs[1]._id, selectedIndex: 2, flagged: true });
    expect(patch1.status).toBe(200);

    // 3. Resume state works for owner, blocked for User B
    const stateA = await request(app)
      .get(`/api/mocks/${mockId}/state`)
      .set('Authorization', `Bearer ${userAToken}`);
    expect(stateA.status).toBe(200);
    expect(stateA.body.data.remainingSeconds).toBeGreaterThan(0);

    const stateB = await request(app)
      .get(`/api/mocks/${mockId}/state`)
      .set('Authorization', `Bearer ${userBToken}`);
    expect(stateB.status).toBe(404);

    // 4. Simulate expired deadline in DB -> subsequent PATCH is rejected & submit marks 'expired' using saved answers only
    await TestAttempt.updateOne({ _id: mockId }, { $set: { deadline: new Date(Date.now() - 5000) } });

    const latePatch = await request(app)
      .patch(`/api/mocks/${mockId}/answer`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ questionId: qs[2]._id, selectedIndex: 0 });
    expect(latePatch.status).toBe(400);
    expect(latePatch.body.expired).toBe(true);

    const expiredSubmit = await request(app)
      .post(`/api/mocks/${mockId}/submit`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        answers: qs.map((q) => ({ questionId: q._id, selectedIndex: 0 })), // late payload ignored!
      });
    expect(expiredSubmit.status).toBe(200);
    expect(expiredSubmit.body.data.status).toBe('expired');
    // Pre-deadline saved: 1 correct (+1), 1 wrong (-0.25), 1 unanswered (0) => rawScore 0.75 / 3 => score 25%
    expect(expiredSubmit.body.data.correctCount).toBe(1);
    expect(expiredSubmit.body.data.rawScore).toBe(0.75);
    expect(expiredSubmit.body.data.score).toBe(25);
  });
});

describe('Domain Update (PATCH /api/me)', () => {
  test('PATCH /api/me updates domain, seeds domain skills, recalculates readiness, and returns full updated user', async () => {
    const patchRes = await request(app)
      .patch('/api/me')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ domain: 'data_analyst' });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.success).toBe(true);
    expect(patchRes.body.message).toBe('Domain changed to Data Analyst');
    expect(patchRes.body.data.domain).toBe('data_analyst');
    expect(patchRes.body.data.targetRole).toBe('Data Analyst');
    expect(patchRes.body.data.domainLabel).toBe('Data Analyst');
    expect(patchRes.body.data.catalogSheet).toBe('sql30');
    expect(patchRes.body.data.targets?.dsaProblems).toBe(100);
    expect(patchRes.body.data.readiness?.domain).toBe('data_analyst');

    const skillNames = (patchRes.body.data.skills || []).map((s) => s.name);
    expect(skillNames).toContain('SQL');
    expect(skillNames).toContain('Power BI');

    // Subsequent domain-dependent reads reflect the new domain immediately
    const [meRes, dashRes, skillsRes] = await Promise.all([
      request(app).get('/api/auth/me').set('Authorization', `Bearer ${userBToken}`),
      request(app).get('/api/dashboard').set('Authorization', `Bearer ${userBToken}`),
      request(app).get('/api/skills').set('Authorization', `Bearer ${userBToken}`),
    ]);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.domain).toBe('data_analyst');
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.readiness.domain).toBe('data_analyst');
    expect(skillsRes.status).toBe(200);
    expect(skillsRes.body.data).toHaveProperty('SQL');
    expect(skillsRes.body.data).toHaveProperty('Power BI');

    // Invalid domain fails validation and leaves saved domain intact
    const badPatch = await request(app)
      .patch('/api/me')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ domain: 'invalid_domain' });
    expect(badPatch.status).toBe(400);
    expect(badPatch.body.success).toBe(false);

    const afterFailMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${userBToken}`);
    expect(afterFailMe.body.data.domain).toBe('data_analyst');

    // Profile picture: reject unsafe SVG, store valid compressed PNG, replace, and clear to ''
    const badAvatar = await request(app)
      .patch('/api/me')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ avatarUrl: 'data:image/svg+xml;base64,PHN2Zz4=' });
    expect(badAvatar.status).toBe(400);

    const png1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const saveAvatar = await request(app)
      .patch('/api/me')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ avatarUrl: png1 });
    expect(saveAvatar.status).toBe(200);
    expect(saveAvatar.body.data.avatarUrl).toBe(png1);

    const removeAvatar = await request(app)
      .patch('/api/me')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ avatarUrl: '' });
    expect(removeAvatar.status).toBe(200);
    expect(removeAvatar.body.data.avatarUrl).toBe('');
  });
});

describe('Account Data Export & Deletion (/api/me)', () => {
  test('GET /api/me/export returns full JSON and DELETE /api/me deletes user + all collections with password confirmation', async () => {
    const exportRes = await request(app)
      .get('/api/me/export')
      .set('Authorization', `Bearer ${userAToken}`);
    expect(exportRes.status).toBe(200);
    expect(exportRes.headers['content-disposition']).toContain('careertrack-export.json');
    expect(exportRes.body.data.user.email).toBe('alice@example.com');
    expect(exportRes.body.data.dsaProblems.length).toBeGreaterThan(0);

    // Wrong password rejected
    const badDel = await request(app)
      .delete('/api/me')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ password: 'WrongPassword!' });
    expect(badDel.status).toBe(401);

    // Correct password removes user and all owned data
    const goodDel = await request(app)
      .delete('/api/me')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ password: 'Password123!' });
    expect(goodDel.status).toBe(200);

    expect(await User.findById(userAId)).toBeNull();
    expect(await DSAProblem.countDocuments({ userId: userAId })).toBe(0);
    expect(await Application.countDocuments({ userId: userAId })).toBe(0);
    expect(await WeeklyGoal.countDocuments({ userId: userAId })).toBe(0);
    expect(await TestAttempt.countDocuments({ userId: userAId })).toBe(0);
    expect(await QuestionProgress.countDocuments({ userId: userAId })).toBe(0);
  });
});

describe('Demo Account Reset (POST /api/settings/reset-demo)', () => {
  test('allows demo@careertrack.dev (MERN seed) and analyst@careertrack.dev (Analyst seed) and returns 403 for normal accounts', async () => {
    // Normal registered account receives 403
    const normalRes = await request(app)
      .post('/api/settings/reset-demo')
      .set('Authorization', `Bearer ${userBToken}`);
    expect(normalRes.status).toBe(403);
    expect(normalRes.body.success).toBe(false);

    // MERN demo account resets using seedUserData
    const mernReset = await request(app)
      .post('/api/settings/reset-demo')
      .set('Authorization', `Bearer ${demoToken}`);
    expect(mernReset.status).toBe(200);
    expect(mernReset.body.success).toBe(true);

    const mernMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${demoToken}`);
    expect(mernMe.status).toBe(200);
    expect(mernMe.body.data.domain).toBe('mern');
    expect(mernMe.body.data.targetRole).toBe('MERN Developer');

    const mernProblems = await request(app)
      .get('/api/dsa')
      .set('Authorization', `Bearer ${demoToken}`);
    expect(mernProblems.status).toBe(200);
    expect((mernProblems.body.data || []).some((p) => p.problemName === 'Two Sum')).toBe(true);

    // Predefined MERN demo Resume Vault & linked applications
    const mernResumes = await request(app)
      .get('/api/resumes')
      .set('Authorization', `Bearer ${demoToken}`);
    expect(mernResumes.status).toBe(200);
    expect(mernResumes.body.data).toHaveLength(4);
    const mernPrimary = mernResumes.body.data.find(
      (r) => r.domain === 'mern' && r.isDefault === true
    );
    expect(mernPrimary).toBeTruthy();
    expect(mernPrimary.storageType).toBe('pdf');

    const mernPdfPreview = await request(app)
      .get(`/api/resumes/${mernPrimary._id}/file`)
      .set('Authorization', `Bearer ${demoToken}`);
    expect(mernPdfPreview.status).toBe(200);
    expect(mernPdfPreview.headers['content-type']).toContain('application/pdf');
    expect(mernPdfPreview.body.subarray(0, 5).toString('ascii')).toBe('%PDF-');

    const mernApps = await request(app)
      .get('/api/applications')
      .set('Authorization', `Bearer ${demoToken}`);
    expect(mernApps.status).toBe(200);
    const googleApp = (mernApps.body.data || []).find((a) => a.company === 'Google');
    expect(googleApp.resumeTitle).toBe(mernPrimary.title);
    expect(String(googleApp.resumeId)).toBe(String(mernPrimary._id));

    // Analyst demo account resets using seedAnalystData
    await User.create({
      name: 'Demo Analyst',
      email: 'analyst@careertrack.dev',
      password: 'DemoPassword123!',
      domain: 'data_analyst',
      targetRole: 'Data Analyst',
    });
    const analystLogin = await request(app).post('/api/auth/login').send({
      email: 'analyst@careertrack.dev',
      password: 'DemoPassword123!',
    });
    const analystToken = analystLogin.body.data.token;

    const analystReset = await request(app)
      .post('/api/settings/reset-demo')
      .set('Authorization', `Bearer ${analystToken}`);
    expect(analystReset.status).toBe(200);
    expect(analystReset.body.success).toBe(true);

    const analystMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${analystToken}`);
    expect(analystMe.status).toBe(200);
    expect(analystMe.body.data.domain).toBe('data_analyst');
    expect(analystMe.body.data.targetRole).toBe('Data Analyst');

    const analystProblems = await request(app)
      .get('/api/dsa')
      .set('Authorization', `Bearer ${analystToken}`);
    expect(analystProblems.status).toBe(200);
    expect(
      (analystProblems.body.data || []).some(
        (p) => p.problemName === 'Department Top Three Salaries' && p.type === 'sql'
      )
    ).toBe(true);
    expect((analystProblems.body.data || []).some((p) => p.problemName === 'Two Sum')).toBe(false);

    // Predefined Analyst demo Resume Vault & linked applications
    const analystResumes = await request(app)
      .get('/api/resumes')
      .set('Authorization', `Bearer ${analystToken}`);
    expect(analystResumes.status).toBe(200);
    expect(analystResumes.body.data).toHaveLength(4);
    const analystPrimary = analystResumes.body.data.find(
      (r) => r.domain === 'data_analyst' && r.isDefault === true
    );
    expect(analystPrimary).toBeTruthy();
    expect(analystPrimary.storageType).toBe('pdf');

    const analystApps = await request(app)
      .get('/api/applications')
      .set('Authorization', `Bearer ${analystToken}`);
    expect(analystApps.status).toBe(200);
    const amazonBie = (analystApps.body.data || []).find((a) => a.company === 'Amazon');
    expect(amazonBie.resumeTitle).toBe(analystPrimary.title);
    expect(String(amazonBie.resumeId)).toBe(String(analystPrimary._id));
  });
});

describe('Admin Cron Endpoints (/api/admin)', () => {
  const TEST_CRON_SECRET = 'cron-integration-secret-32chars!';
  let hadCronSecret;
  let origCronSecret;

  beforeEach(() => {
    hadCronSecret = Object.prototype.hasOwnProperty.call(process.env, 'CRON_SECRET');
    origCronSecret = process.env.CRON_SECRET;
  });

  afterEach(() => {
    jest.restoreAllMocks();
    if (!hadCronSecret) {
      delete process.env.CRON_SECRET;
    } else {
      process.env.CRON_SECRET = origCronSecret;
    }
  });

  test('enforces 403 when CRON_SECRET is missing/empty/whitespace and 401 for missing/wrong/length-mismatched headers', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => [],
    });

    const endpoints = ['/api/admin/reset-demo', '/api/admin/refresh-jobs'];

    // 1. Missing CRON_SECRET -> 403
    delete process.env.CRON_SECRET;
    for (const ep of endpoints) {
      const res = await request(app).post(ep).set('x-cron-secret', TEST_CRON_SECRET);
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    }

    // 2. Empty CRON_SECRET -> 403
    process.env.CRON_SECRET = '';
    for (const ep of endpoints) {
      const res = await request(app).post(ep).set('x-cron-secret', '');
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    }

    // 3. Whitespace-only CRON_SECRET -> 403
    process.env.CRON_SECRET = '   \t  ';
    for (const ep of endpoints) {
      const res = await request(app).post(ep).set('x-cron-secret', '   ');
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    }

    // Configure valid secret and verify 401 cases
    process.env.CRON_SECRET = TEST_CRON_SECRET;
    const sameLengthWrong = 'X'.repeat(TEST_CRON_SECRET.length);
    const shortWrong = 'short';
    const longWrong = `${TEST_CRON_SECRET}-extra-bytes`;

    for (const ep of endpoints) {
      // 4. Missing x-cron-secret header -> 401
      const missingRes = await request(app).post(ep);
      expect(missingRes.status).toBe(401);
      expect(missingRes.body.success).toBe(false);

      // 4b. Empty x-cron-secret header when CRON_SECRET is set -> 401
      const emptyHeaderRes = await request(app).post(ep).set('x-cron-secret', '');
      expect(emptyHeaderRes.status).toBe(401);
      expect(emptyHeaderRes.body.success).toBe(false);

      // 5. Incorrect same-length secret -> 401
      const sameLenRes = await request(app).post(ep).set('x-cron-secret', sameLengthWrong);
      expect(sameLenRes.status).toBe(401);
      expect(sameLenRes.body.success).toBe(false);

      // 6. Incorrect different-byte-length secret -> 401 (no RangeError)
      const shortRes = await request(app).post(ep).set('x-cron-secret', shortWrong);
      expect(shortRes.status).toBe(401);

      const longRes = await request(app).post(ep).set('x-cron-secret', longWrong);
      expect(longRes.status).toBe(401);
    }

    // Multi-byte UTF-8 secret with equal char count but different byte length -> 401 (no RangeError)
    process.env.CRON_SECRET = 'cron-secret-\u2603';
    for (const ep of endpoints) {
      const utf8MismatchRes = await request(app).post(ep).set('x-cron-secret', 'cron-secret-a');
      expect(utf8MismatchRes.status).toBe(401);
      expect(utf8MismatchRes.body.success).toBe(false);
    }

    expect(fetchSpy).not.toHaveBeenCalled();

    // Verify tokensMatch handles UTF-8, length-mismatched, empty, and non-string inputs safely
    expect(tokensMatch('cron-secret-\u2603', 'cron-secret-\u2603')).toBe(true);
    expect(tokensMatch('cron-secret-\u2603', 'cron-secret-a')).toBe(false);
    expect(tokensMatch('', '')).toBe(false);
    expect(tokensMatch(undefined, TEST_CRON_SECRET)).toBe(false);
    expect(tokensMatch(null, TEST_CRON_SECRET)).toBe(false);
    expect(tokensMatch(12345, '12345')).toBe(false);
  });

  test('POST /api/admin/reset-demo resets both demo accounts when authorized and leaves normal user data intact', async () => {
    process.env.CRON_SECRET = TEST_CRON_SECRET;

    const normalUser = await User.create({
      name: 'Normal Cron Check User',
      email: 'cron-normal-user@example.com',
      password: 'Password123!',
      domain: 'mern',
      targetRole: 'MERN Developer',
    });

    const normalProblem = await DSAProblem.create({
      userId: normalUser._id,
      problemName: 'Normal User Untouched Problem',
      topic: 'Arrays',
      difficulty: 'Easy',
      status: 'Solved',
    });

    try {
      // Clear demo account problems first to prove reset-demo re-seeds both accounts
      const existingMernDemo = await User.findOne({ email: 'demo@careertrack.dev' }).lean();
      if (existingMernDemo) {
        await DSAProblem.deleteMany({ userId: existingMernDemo._id });
      }
      const existingAnalystDemo = await User.findOne({ email: 'analyst@careertrack.dev' }).lean();
      if (existingAnalystDemo) {
        await DSAProblem.deleteMany({ userId: existingAnalystDemo._id });
      }

      const res = await request(app)
        .post('/api/admin/reset-demo')
        .set('x-cron-secret', TEST_CRON_SECRET);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.resetUsers).toEqual(
        expect.arrayContaining(['demo@careertrack.dev', 'analyst@careertrack.dev'])
      );

      const mernDemo = await User.findOne({ email: 'demo@careertrack.dev' }).lean();
      const analystDemo = await User.findOne({ email: 'analyst@careertrack.dev' }).lean();
      expect(mernDemo).toBeTruthy();
      expect(analystDemo).toBeTruthy();

      const mernTwoSum = await DSAProblem.findOne({
        userId: mernDemo._id,
        problemName: 'Two Sum',
      }).lean();
      const analystSql = await DSAProblem.findOne({
        userId: analystDemo._id,
        problemName: 'Department Top Three Salaries',
        type: 'sql',
      }).lean();

      expect(mernTwoSum).toBeTruthy();
      expect(analystSql).toBeTruthy();

      // Normal user data must remain untouched
      const preservedNormalProblem = await DSAProblem.findById(normalProblem._id).lean();
      expect(preservedNormalProblem).toBeTruthy();
      expect(preservedNormalProblem.problemName).toBe('Normal User Untouched Problem');
    } finally {
      await DSAProblem.deleteMany({ userId: normalUser._id });
      await User.deleteOne({ _id: normalUser._id });
    }
  });

  test('POST /api/admin/refresh-jobs validates domain query and refreshes mocked sources per domain', async () => {
    process.env.CRON_SECRET = TEST_CRON_SECRET;

    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => [],
    });

    // Invalid, empty, and array domain values -> 400 without invoking refresh service
    const invalidRes = await request(app)
      .post('/api/admin/refresh-jobs?domain=python')
      .set('x-cron-secret', TEST_CRON_SECRET);
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.success).toBe(false);
    expect(invalidRes.body.errors[0].field).toBe('domain');

    const emptyDomainRes = await request(app)
      .post('/api/admin/refresh-jobs?domain=')
      .set('x-cron-secret', TEST_CRON_SECRET);
    expect(emptyDomainRes.status).toBe(400);
    expect(emptyDomainRes.body.success).toBe(false);

    const arrayDomainRes = await request(app)
      .post('/api/admin/refresh-jobs?domain=mern&domain=data_analyst')
      .set('x-cron-secret', TEST_CRON_SECRET);
    expect(arrayDomainRes.status).toBe(400);
    expect(arrayDomainRes.body.success).toBe(false);

    expect(fetchSpy).not.toHaveBeenCalled();

    // No domain -> refreshes both supported domains
    const bothRes = await request(app)
      .post('/api/admin/refresh-jobs')
      .set('x-cron-secret', TEST_CRON_SECRET);
    expect(bothRes.status).toBe(200);
    expect(bothRes.body.success).toBe(true);
    expect(bothRes.body.results.map((r) => r.domain)).toEqual(['mern', 'data_analyst']);
    expect(fetchSpy).toHaveBeenCalled();

    fetchSpy.mockClear();

    // domain=mern -> refreshes only mern
    const mernRes = await request(app)
      .post('/api/admin/refresh-jobs?domain=mern')
      .set('x-cron-secret', TEST_CRON_SECRET);
    expect(mernRes.status).toBe(200);
    expect(mernRes.body.results.map((r) => r.domain)).toEqual(['mern']);
    expect(fetchSpy).toHaveBeenCalled();

    fetchSpy.mockClear();

    // domain=data_analyst -> refreshes only data_analyst
    const analystRes = await request(app)
      .post('/api/admin/refresh-jobs?domain=data_analyst')
      .set('x-cron-secret', TEST_CRON_SECRET);
    expect(analystRes.status).toBe(200);
    expect(analystRes.body.results.map((r) => r.domain)).toEqual(['data_analyst']);
    expect(fetchSpy).toHaveBeenCalled();
  });
});

describe('Placement Analytics (GET /api/analytics)', () => {
  test('computes application metrics across zero, Saved-only, mixed submitted, Saved+Withdrawn, and enforces user isolation', async () => {
    const resUserA = await request(app).post('/api/auth/register').send({
      name: 'Analytics Alice',
      email: 'analytics-alice@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      domain: 'mern',
    });
    expect(resUserA.status).toBe(201);
    const tokenA = resUserA.body.data.token;
    const idA = resUserA.body.data._id;

    const resUserB = await request(app).post('/api/auth/register').send({
      name: 'Analytics Bob',
      email: 'analytics-bob@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      domain: 'mern',
    });
    expect(resUserB.status).toBe(201);
    const idB = resUserB.body.data._id;

    try {
      // Seed isolated records for User B that must never bleed into User A's analytics
      await Application.create([
        { userId: idB, company: 'Other Co 1', role: 'SWE', status: 'Selected' },
        { userId: idB, company: 'Other Co 2', role: 'SWE', status: 'Interview' },
        { userId: idB, company: 'Other Co 3', role: 'SWE', status: 'Withdrawn' },
      ]);

      // 1. Zero applications -> safe zero-denominator behavior
      const zeroRes = await request(app)
        .get('/api/analytics')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(zeroRes.status).toBe(200);
      expect(zeroRes.body.data.applicationMetrics).toEqual({
        total: 0,
        saved: 0,
        applied: 0,
        onlineAssessment: 0,
        interview: 0,
        selected: 0,
        rejected: 0,
        withdrawn: 0,
        interviewRate: 0,
        selectionRate: 0,
        conversionRate: 0,
      });

      // 2. Saved-only applications -> excluded from conversion denominators
      await Application.create([
        { userId: idA, company: 'Saved Co 1', role: 'SWE', status: 'Saved' },
        { userId: idA, company: 'Saved Co 2', role: 'SWE', status: 'Saved' },
      ]);

      const savedOnlyRes = await request(app)
        .get('/api/analytics')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(savedOnlyRes.status).toBe(200);
      expect(savedOnlyRes.body.data.applicationMetrics).toEqual({
        total: 2,
        saved: 2,
        applied: 0,
        onlineAssessment: 0,
        interview: 0,
        selected: 0,
        rejected: 0,
        withdrawn: 0,
        interviewRate: 0,
        selectionRate: 0,
        conversionRate: 0,
      });

      // 3. Mixed submitted statuses without Saved or Withdrawn -> exact rounding check
      await Application.deleteMany({ userId: idA });
      await Application.create([
        { userId: idA, company: 'Co 1', role: 'SWE', status: 'Applied' },
        { userId: idA, company: 'Co 2', role: 'SWE', status: 'Applied' },
        { userId: idA, company: 'Co 3', role: 'SWE', status: 'Online Assessment' },
        { userId: idA, company: 'Co 4', role: 'SWE', status: 'Interview' },
        { userId: idA, company: 'Co 5', role: 'SWE', status: 'Selected' },
        { userId: idA, company: 'Co 6', role: 'SWE', status: 'Rejected' },
      ]);

      const submittedOnlyRes = await request(app)
        .get('/api/analytics')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(submittedOnlyRes.status).toBe(200);
      // 2/6 = 33.33 -> 33; 1/6 = 16.67 -> 17
      expect(submittedOnlyRes.body.data.applicationMetrics).toEqual({
        total: 6,
        saved: 0,
        applied: 2,
        onlineAssessment: 1,
        interview: 1,
        selected: 1,
        rejected: 1,
        withdrawn: 0,
        interviewRate: 33,
        selectionRate: 17,
        conversionRate: 17,
      });

      // 4. Add Saved + Withdrawn -> Saved excluded from both denominators; Withdrawn included only in conversionRate
      await Application.create([
        { userId: idA, company: 'Saved Co A', role: 'SWE', status: 'Saved' },
        { userId: idA, company: 'Saved Co B', role: 'SWE', status: 'Saved' },
        { userId: idA, company: 'Saved Co C', role: 'SWE', status: 'Saved' },
        { userId: idA, company: 'Withdrawn Co 1', role: 'SWE', status: 'Withdrawn' },
        { userId: idA, company: 'Withdrawn Co 2', role: 'SWE', status: 'Withdrawn' },
      ]);

      const mixedRes = await request(app)
        .get('/api/analytics')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(mixedRes.status).toBe(200);
      // nonWithdrawnSubmitted = 6 -> interviewRate = 33, selectionRate = 17
      // allSubmitted (with Withdrawn, without Saved) = 8 -> conversionRate = round(1/8 * 100) = 13
      expect(mixedRes.body.data.applicationMetrics).toEqual({
        total: 11,
        saved: 3,
        applied: 2,
        onlineAssessment: 1,
        interview: 1,
        selected: 1,
        rejected: 1,
        withdrawn: 2,
        interviewRate: 33,
        selectionRate: 17,
        conversionRate: 13,
      });
    } finally {
      await Application.deleteMany({ userId: { $in: [idA, idB] } });
      await User.deleteMany({ _id: { $in: [idA, idB] } });
    }
  });
});

describe('Weekly Goals Batch Capacity, Deduplication & Concurrency (POST /api/goals/plan/accept)', () => {
  test('enforces 100-goal limit across full/partial batches, counts Completed/Expired, handles in-batch duplicates, and allows duplicate-only retries at/above limit', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Goals Cap User',
      email: 'goals-capacity@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      domain: 'mern',
    });
    expect(regRes.status).toBe(201);
    const token = regRes.body.data.token;
    const userId = regRes.body.data._id;

    const now = new Date();
    const utcDay = now.getUTCDay();
    const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay;
    const weekStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diffToMonday, 0, 0, 0, 0)
    );
    const weekEnd = new Date(weekStart.getTime() + 6 * 86400000);
    weekEnd.setUTCHours(23, 59, 59, 999);

    const pastStart = new Date(weekStart.getTime() - 14 * 86400000);
    const pastEnd = new Date(pastStart.getTime() + 6 * 86400000);

    const makeItem = (n, overrides = {}) => ({
      templateKey: `cap-key-${n}`,
      title: `Capacity Goal ${n}`,
      kind: 'task',
      metric: null,
      target: 1,
      ...overrides,
    });

    try {
      // 1. 0 existing + 5 new (with in-batch duplicate templateKey & case/whitespace duplicate title) -> creates 5 unique
      const resZero = await request(app)
        .post('/api/goals/plan/accept')
        .set('Authorization', `Bearer ${token}`)
        .send({
          week: 'current',
          items: [
            makeItem(1),
            makeItem(2),
            makeItem(3),
            makeItem(4),
            { templateKey: null, title: '  Custom Batch Drill  ', kind: 'task', target: 1 },
            // In-batch duplicate templateKey + in-batch duplicate normalized title
            makeItem(1),
            { templateKey: null, title: 'custom batch drill', kind: 'task', target: 1 },
          ],
        });
      expect(resZero.status).toBe(201);
      expect(resZero.body.createdCount).toBe(5);
      expect(resZero.body.skippedCount).toBe(2);
      expect(await WeeklyGoal.countDocuments({ userId })).toBe(5);

      // 2. Seed to 99 total (using Completed and Expired historical goals) -> 99 + 5 new must reject & create 0
      const filler94 = Array.from({ length: 94 }, (_, idx) => ({
        userId,
        templateKey: `hist-key-${idx}`,
        title: `Historical Goal ${idx}`,
        kind: 'task',
        metric: 'custom',
        target: 1,
        status: idx % 2 === 0 ? 'Completed' : 'Expired',
        startDate: pastStart,
        endDate: pastEnd,
        weekStart: pastStart,
        weekEnd: pastEnd,
      }));
      await WeeklyGoal.insertMany(filler94);
      expect(await WeeklyGoal.countDocuments({ userId })).toBe(99);

      const rejectAt99 = await request(app)
        .post('/api/goals/plan/accept')
        .set('Authorization', `Bearer ${token}`)
        .send({
          week: 'current',
          items: [makeItem(10), makeItem(11), makeItem(12), makeItem(13), makeItem(14)],
        });
      expect(rejectAt99.status).toBe(400);
      expect(rejectAt99.body.success).toBe(false);
      expect(await WeeklyGoal.countDocuments({ userId })).toBe(99);

      // 3. Delete 1 filler -> 98 total; send 1 duplicate + 4 new -> exceeds 100 (98 + 4 = 102) -> reject & create 0
      await WeeklyGoal.deleteOne({ userId, templateKey: 'hist-key-93' });
      expect(await WeeklyGoal.countDocuments({ userId })).toBe(98);

      const rejectPartialFit = await request(app)
        .post('/api/goals/plan/accept')
        .set('Authorization', `Bearer ${token}`)
        .send({
          week: 'current',
          items: [makeItem(1), makeItem(20), makeItem(21), makeItem(22), makeItem(23)],
        });
      expect(rejectPartialFit.status).toBe(400);
      expect(rejectPartialFit.body.success).toBe(false);
      expect(await WeeklyGoal.countDocuments({ userId })).toBe(98);

      // 4. 98 existing + 3 duplicates (existing template & title) + 2 new -> fits exact limit (100)
      const exactFit = await request(app)
        .post('/api/goals/plan/accept')
        .set('Authorization', `Bearer ${token}`)
        .send({
          week: 'current',
          items: [
            makeItem(1),
            makeItem(2),
            { templateKey: null, title: 'CUSTOM BATCH DRILL', kind: 'task', target: 1 },
            makeItem(30),
            makeItem(31),
          ],
        });
      expect(exactFit.status).toBe(201);
      expect(exactFit.body.createdCount).toBe(2);
      expect(exactFit.body.skippedCount).toBe(3);
      expect(await WeeklyGoal.countDocuments({ userId })).toBe(100);

      // 5. At limit (100) + all duplicate items -> idempotent 200 with 0 created
      const dupOnlyAt100 = await request(app)
        .post('/api/goals/plan/accept')
        .set('Authorization', `Bearer ${token}`)
        .send({
          week: 'current',
          items: [makeItem(1), makeItem(30), makeItem(31)],
        });
      expect(dupOnlyAt100.status).toBe(200);
      expect(dupOnlyAt100.body.createdCount).toBe(0);
      expect(dupOnlyAt100.body.skippedCount).toBe(3);
      expect(await WeeklyGoal.countDocuments({ userId })).toBe(100);

      // 6. Above limit (102 seeded) + duplicate-only retry -> preserves idempotent 200 success
      await WeeklyGoal.insertMany([
        {
          userId,
          templateKey: 'overflow-1',
          title: 'Overflow 1',
          kind: 'task',
          metric: 'custom',
          target: 1,
          status: 'Completed',
          startDate: weekStart,
          endDate: weekEnd,
          weekStart,
          weekEnd,
        },
        {
          userId,
          templateKey: 'overflow-2',
          title: 'Overflow 2',
          kind: 'task',
          metric: 'custom',
          target: 1,
          status: 'Expired',
          startDate: weekStart,
          endDate: weekEnd,
          weekStart,
          weekEnd,
        },
      ]);
      expect(await WeeklyGoal.countDocuments({ userId })).toBe(102);

      const dupOnlyAbove100 = await request(app)
        .post('/api/goals/plan/accept')
        .set('Authorization', `Bearer ${token}`)
        .send({
          week: 'current',
          items: [makeItem(1), makeItem(2)],
        });
      expect(dupOnlyAbove100.status).toBe(200);
      expect(dupOnlyAbove100.body.createdCount).toBe(0);
      expect(await WeeklyGoal.countDocuments({ userId })).toBe(102);

      // 7. Also reject >100 when a new goal is included
      const newAbove100 = await request(app)
        .post('/api/goals/plan/accept')
        .set('Authorization', `Bearer ${token}`)
        .send({
          week: 'current',
          items: [makeItem(1), makeItem(999)],
        });
      expect(newAbove100.status).toBe(400);
      expect(await WeeklyGoal.countDocuments({ userId })).toBe(102);
    } finally {
      await WeeklyGoal.deleteMany({ userId });
      await User.deleteOne({ _id: userId });
    }
  });

  test('serializes concurrent accept requests for identical templates, null-template items, and capacity races', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Goals Concurrency User',
      email: 'goals-concurrent@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      domain: 'mern',
    });
    expect(regRes.status).toBe(201);
    const token = regRes.body.data.token;
    const userId = regRes.body.data._id;

    try {
      // 1. Concurrent identical acceptance (both templateKey and templateKey: null custom items)
      const sharedPayload = {
        week: 'current',
        items: [
          { templateKey: 'mern-auto-problems', kind: 'auto', metric: 'problems_solved', target: 5 },
          { templateKey: 'mern-task-node', kind: 'task', metric: null, target: 1 },
          { templateKey: null, title: 'Concurrent Custom Practice', kind: 'task', target: 1 },
        ],
      };

      const parallelSame = await Promise.all([
        request(app).post('/api/goals/plan/accept').set('Authorization', `Bearer ${token}`).send(sharedPayload),
        request(app).post('/api/goals/plan/accept').set('Authorization', `Bearer ${token}`).send(sharedPayload),
        request(app).post('/api/goals/plan/accept').set('Authorization', `Bearer ${token}`).send(sharedPayload),
      ]);

      // Zero 409 conflicts; exactly one 201 creating 3 goals and two 200 skipping all 3
      const statuses = parallelSame.map((r) => r.status).sort();
      expect(statuses).toEqual([200, 200, 201]);
      expect(parallelSame.reduce((sum, r) => sum + (r.body.createdCount || 0), 0)).toBe(3);
      expect(await WeeklyGoal.countDocuments({ userId })).toBe(3);
      expect(
        await WeeklyGoal.countDocuments({ userId, title: 'Concurrent Custom Practice' })
      ).toBe(1);

      // 2. Concurrent capacity race near 100: seed to 97, fire two concurrent batches of 3 distinct goals
      const now = new Date();
      const pastStart = new Date(now.getTime() - 21 * 86400000);
      const pastEnd = new Date(pastStart.getTime() + 6 * 86400000);
      const fillers = Array.from({ length: 94 }, (_, idx) => ({
        userId,
        templateKey: `race-fill-${idx}`,
        title: `Race Filler ${idx}`,
        kind: 'task',
        metric: 'custom',
        target: 1,
        status: 'Completed',
        startDate: pastStart,
        endDate: pastEnd,
        weekStart: pastStart,
        weekEnd: pastEnd,
      }));
      await WeeklyGoal.insertMany(fillers);
      expect(await WeeklyGoal.countDocuments({ userId })).toBe(97);

      const batchA = {
        week: 'current',
        items: [1, 2, 3].map((n) => ({
          templateKey: `race-a-${n}`,
          title: `Race A ${n}`,
          kind: 'task',
          target: 1,
        })),
      };
      const batchB = {
        week: 'current',
        items: [1, 2, 3].map((n) => ({
          templateKey: `race-b-${n}`,
          title: `Race B ${n}`,
          kind: 'task',
          target: 1,
        })),
      };

      const [resA, resB] = await Promise.all([
        request(app).post('/api/goals/plan/accept').set('Authorization', `Bearer ${token}`).send(batchA),
        request(app).post('/api/goals/plan/accept').set('Authorization', `Bearer ${token}`).send(batchB),
      ]);

      const raceStatuses = [resA.status, resB.status].sort();
      expect(raceStatuses).toEqual([201, 400]);
      expect(await WeeklyGoal.countDocuments({ userId })).toBe(100);
    } finally {
      await WeeklyGoal.deleteMany({ userId });
      await User.deleteOne({ _id: userId });
    }
  });
});

describe('Cookie Auth & CSRF Origin Protection', () => {
  test('protects cookie-authenticated mutations by Origin, leaves safe methods and Bearer auth working, and preserves login/logout', async () => {
    const trustedOrigin = 'http://localhost:5173';
    const origClientUrl = process.env.CLIENT_URL;
    const createdDsaIds = [];

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'CSRF Test User',
      email: 'csrf-test@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      domain: 'mern',
    });
    expect(regRes.status).toBe(201);
    const csrfUserId = regRes.body.data._id;
    const bearerToken = regRes.body.data.token;

    // 1. Existing login flow sets httpOnly token cookie
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'csrf-test@example.com',
      password: 'Password123!',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
    expect(loginRes.body.data.token).toBeTruthy();

    const setCookies = loginRes.headers['set-cookie'] || [];
    const tokenCookie = setCookies.find((c) => c.startsWith('token='));
    expect(tokenCookie).toBeTruthy();
    expect(tokenCookie.toLowerCase()).toContain('httponly');
    const cookieHeader = tokenCookie.split(';')[0];

    try {
      // 2. Cookie-authenticated GET & HEAD without Origin are not blocked
      const cookieGet = await request(app)
        .get('/api/auth/me')
        .set('Cookie', cookieHeader);
      expect(cookieGet.status).toBe(200);
      expect(cookieGet.body.data.email).toBe('csrf-test@example.com');

      const cookieHead = await request(app)
        .head('/api/dsa')
        .set('Cookie', cookieHeader);
      expect(cookieHead.status).toBe(200);

      // 3. Cookie-authenticated POST / PUT / PATCH / DELETE with missing Origin -> 403
      //    (spoofing Referer and X-Forwarded-Host must NOT bypass the check)
      const missingOriginPost = await request(app)
        .post('/api/dsa')
        .set('Cookie', cookieHeader)
        .set('Referer', `${trustedOrigin}/dsa`)
        .set('X-Forwarded-Host', 'localhost:5173')
        .send({
          problemName: 'CSRF Blocked Missing Origin',
          topic: 'Arrays',
          difficulty: 'Easy',
          status: 'Solved',
        });
      expect(missingOriginPost.status).toBe(403);
      expect(missingOriginPost.body.success).toBe(false);

      // 4. Cookie-authenticated POST with untrusted Origin -> 403
      const evilOriginPost = await request(app)
        .post('/api/dsa')
        .set('Cookie', cookieHeader)
        .set('Origin', 'https://evil.example')
        .send({
          problemName: 'CSRF Blocked Evil Origin',
          topic: 'Arrays',
          difficulty: 'Easy',
          status: 'Solved',
        });
      expect(evilOriginPost.status).toBe(403);
      expect(evilOriginPost.body.success).toBe(false);

      // Also verify protect itself blocks when dev CORS allows localhost:5173 but CLIENT_URL differs
      process.env.CLIENT_URL = 'https://trusted.careertrack.example';
      const clientUrlMismatchPost = await request(app)
        .post('/api/dsa')
        .set('Cookie', cookieHeader)
        .set('Origin', trustedOrigin)
        .send({
          problemName: 'CSRF Blocked Mismatched CLIENT_URL',
          topic: 'Arrays',
          difficulty: 'Easy',
          status: 'Solved',
        });
      expect(clientUrlMismatchPost.status).toBe(403);
      expect(clientUrlMismatchPost.body.message).toBe(
        'Forbidden: missing or untrusted request origin'
      );
      process.env.CLIENT_URL = origClientUrl;

      // 5. Cookie-authenticated POST with trusted Origin succeeds
      const trustedCookiePost = await request(app)
        .post('/api/dsa')
        .set('Cookie', cookieHeader)
        .set('Origin', trustedOrigin)
        .send({
          problemName: 'Cookie Trusted Post',
          topic: 'Arrays',
          difficulty: 'Easy',
          status: 'Solved',
        });
      expect(trustedCookiePost.status).toBe(201);
      const createdId = trustedCookiePost.body.data._id;
      createdDsaIds.push(createdId);

      // PUT / PATCH / DELETE also blocked without Origin and allowed with trusted Origin
      const missingOriginPut = await request(app)
        .put(`/api/dsa/${createdId}`)
        .set('Cookie', cookieHeader)
        .send({ notes: 'Should be blocked' });
      expect(missingOriginPut.status).toBe(403);

      const trustedPut = await request(app)
        .put(`/api/dsa/${createdId}`)
        .set('Cookie', cookieHeader)
        .set('Origin', trustedOrigin)
        .send({ notes: 'Updated with trusted Origin' });
      expect(trustedPut.status).toBe(200);

      const missingOriginPatch = await request(app)
        .patch('/api/me')
        .set('Cookie', cookieHeader)
        .send({ bio: 'Should be blocked' });
      expect(missingOriginPatch.status).toBe(403);

      const trustedPatch = await request(app)
        .patch('/api/me')
        .set('Cookie', cookieHeader)
        .set('Origin', trustedOrigin)
        .send({ bio: 'Updated with trusted Origin' });
      expect(trustedPatch.status).toBe(200);

      const missingOriginDelete = await request(app)
        .delete(`/api/dsa/${createdId}`)
        .set('Cookie', cookieHeader);
      expect(missingOriginDelete.status).toBe(403);

      const trustedDelete = await request(app)
        .delete(`/api/dsa/${createdId}`)
        .set('Cookie', cookieHeader)
        .set('Origin', trustedOrigin);
      expect(trustedDelete.status).toBe(200);

      // 6. Bearer-authenticated POST without Origin continues working
      const bearerNoOriginPost = await request(app)
        .post('/api/dsa')
        .set('Authorization', `Bearer ${bearerToken}`)
        .send({
          problemName: 'Bearer No Origin Post',
          topic: 'Arrays',
          difficulty: 'Easy',
          status: 'Solved',
        });
      expect(bearerNoOriginPost.status).toBe(201);
      createdDsaIds.push(bearerNoOriginPost.body.data._id);

      // 7. Bearer-authenticated POST with untrusted Origin preserves existing behavior:
      //    - External untrusted Origin continues hitting existing CORS rejection (403)
      //    - Passing Bearer header still bypasses cookie CSRF check even when CLIENT_URL differs
      const bearerCorsBlocked = await request(app)
        .post('/api/dsa')
        .set('Authorization', `Bearer ${bearerToken}`)
        .set('Origin', 'https://evil.example')
        .send({
          problemName: 'Bearer CORS Blocked',
          topic: 'Arrays',
          difficulty: 'Easy',
          status: 'Solved',
        });
      expect(bearerCorsBlocked.status).toBe(403);
      expect(bearerCorsBlocked.body.message).toBe('CORS origin not allowed');

      process.env.CLIENT_URL = 'https://trusted.careertrack.example';
      const bearerOtherOriginAllowedByCors = await request(app)
        .post('/api/dsa')
        .set('Authorization', `Bearer ${bearerToken}`)
        .set('Origin', trustedOrigin)
        .send({
          problemName: 'Bearer Bypasses Cookie CSRF',
          topic: 'Arrays',
          difficulty: 'Easy',
          status: 'Solved',
        });
      expect(bearerOtherOriginAllowedByCors.status).toBe(201);
      createdDsaIds.push(bearerOtherOriginAllowedByCors.body.data._id);
      process.env.CLIENT_URL = origClientUrl;

      // 8. Existing logout flow clears cookie and remains functional
      const logoutRes = await request(app)
        .post('/api/auth/logout')
        .set('Cookie', cookieHeader);
      expect(logoutRes.status).toBe(200);
      expect(logoutRes.body.success).toBe(true);
      const logoutCookies = logoutRes.headers['set-cookie'] || [];
      const clearedCookie = logoutCookies.find((c) => c.startsWith('token=;'));
      expect(clearedCookie).toBeTruthy();
    } finally {
      process.env.CLIENT_URL = origClientUrl;
      if (createdDsaIds.length > 0) {
        await DSAProblem.deleteMany({ _id: { $in: createdDsaIds } });
      }
      await User.deleteOne({ _id: csrfUserId });
    }
  });
});

describe('JWT Revocation (tokenVersion)', () => {
  test('password change increments tokenVersion, revokes prior tokens, and issues a working fresh token', async () => {
    const trustedOrigin = 'http://localhost:5173';
    const createdDsaIds = [];

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Revoke User',
      email: 'revoke-user@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      domain: 'mern',
    });
    expect(regRes.status).toBe(201);
    const userId = regRes.body.data._id;
    const oldTokenA = regRes.body.data.token;
    expect(jwt.decode(oldTokenA).tokenVersion).toBe(0);

    // Second session (cookie + Bearer) before password change
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'revoke-user@example.com',
      password: 'Password123!',
    });
    expect(loginRes.status).toBe(200);
    const oldTokenB = loginRes.body.data.token;
    expect(jwt.decode(oldTokenB).tokenVersion).toBe(0);
    const oldCookie = (loginRes.headers['set-cookie'] || [])
      .find((c) => c.startsWith('token='))
      ?.split(';')[0];
    expect(oldCookie).toBeTruthy();

    try {
      // Name-only update must NOT bump tokenVersion or revoke existing tokens
      const nameUpdate = await request(app)
        .put('/api/settings')
        .set('Authorization', `Bearer ${oldTokenA}`)
        .send({ name: 'Revoke User Updated' });
      expect(nameUpdate.status).toBe(200);
      expect(nameUpdate.body.data.token).toBeUndefined();

      const stillValid = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${oldTokenB}`);
      expect(stillValid.status).toBe(200);

      // Password change bumps tokenVersion -> 1, invalidates old tokens, returns & sets fresh token
      const passRes = await request(app)
        .put('/api/settings')
        .set('Authorization', `Bearer ${oldTokenA}`)
        .send({
          currentPassword: 'Password123!',
          newPassword: 'NewPassword456!',
        });
      expect(passRes.status).toBe(200);
      expect(passRes.body.success).toBe(true);

      const freshToken = passRes.body.data.token;
      expect(freshToken).toBeTruthy();
      expect(jwt.decode(freshToken).tokenVersion).toBe(1);

      const freshSetCookie = (passRes.headers['set-cookie'] || []).find((c) =>
        c.startsWith('token=')
      );
      expect(freshSetCookie).toBeTruthy();
      expect(freshSetCookie.toLowerCase()).toContain('httponly');
      const freshCookie = freshSetCookie.split(';')[0];

      const dbUser = await User.findById(userId).lean();
      expect(dbUser.tokenVersion).toBe(1);

      // Old tokens (both Bearer and cookie) must now fail with 401
      const oldBearerGet = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${oldTokenA}`);
      expect(oldBearerGet.status).toBe(401);

      const oldSecondGet = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${oldTokenB}`);
      expect(oldSecondGet.status).toBe(401);

      const oldCookiePost = await request(app)
        .post('/api/dsa')
        .set('Cookie', oldCookie)
        .set('Origin', trustedOrigin)
        .send({
          problemName: 'Old Cookie Blocked',
          topic: 'Arrays',
          difficulty: 'Easy',
          status: 'Solved',
        });
      expect(oldCookiePost.status).toBe(401);

      // Fresh Bearer and fresh cookie (with trusted Origin) both succeed
      const freshBearerGet = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${freshToken}`);
      expect(freshBearerGet.status).toBe(200);
      expect(freshBearerGet.body.data.email).toBe('revoke-user@example.com');

      const freshCookiePost = await request(app)
        .post('/api/dsa')
        .set('Cookie', freshCookie)
        .set('Origin', trustedOrigin)
        .send({
          problemName: 'Fresh Cookie Allowed',
          topic: 'Arrays',
          difficulty: 'Easy',
          status: 'Solved',
        });
      expect(freshCookiePost.status).toBe(201);
      createdDsaIds.push(freshCookiePost.body.data._id);

      // Logging in again with the new password yields version 1 token
      const reloginRes = await request(app).post('/api/auth/login').send({
        email: 'revoke-user@example.com',
        password: 'NewPassword456!',
      });
      expect(reloginRes.status).toBe(200);
      expect(jwt.decode(reloginRes.body.data.token).tokenVersion).toBe(1);
    } finally {
      if (createdDsaIds.length > 0) {
        await DSAProblem.deleteMany({ _id: { $in: createdDsaIds } });
      }
      await User.deleteOne({ _id: userId });
    }
  });

  test('existing user documents without tokenVersion remain compatible at version 0', async () => {
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Legacy Doc User',
      email: 'legacy-doc@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      domain: 'mern',
    });
    expect(regRes.status).toBe(201);
    const userId = regRes.body.data._id;

    try {
      // Remove tokenVersion directly in MongoDB to simulate pre-migration user document
      await User.collection.updateOne(
        { _id: new mongoose.Types.ObjectId(userId) },
        { $unset: { tokenVersion: '' } }
      );
      const rawDoc = await User.collection.findOne({
        _id: new mongoose.Types.ObjectId(userId),
      });
      expect(Object.prototype.hasOwnProperty.call(rawDoc, 'tokenVersion')).toBe(false);

      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'legacy-doc@example.com',
        password: 'Password123!',
      });
      expect(loginRes.status).toBe(200);
      const oldToken = loginRes.body.data.token;
      expect(jwt.decode(oldToken).tokenVersion).toBe(0);

      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${oldToken}`);
      expect(meRes.status).toBe(200);
      expect(meRes.body.data.email).toBe('legacy-doc@example.com');

      // Changing password bumps legacy implicit 0 -> 1 and revokes version 0 token
      const passRes = await request(app)
        .put('/api/settings')
        .set('Authorization', `Bearer ${oldToken}`)
        .send({
          currentPassword: 'Password123!',
          newPassword: 'UpdatedLegacy456!',
        });
      expect(passRes.status).toBe(200);
      const freshToken = passRes.body.data.token;
      expect(jwt.decode(freshToken).tokenVersion).toBe(1);

      const rejectedOld = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${oldToken}`);
      expect(rejectedOld.status).toBe(401);

      const acceptedFresh = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${freshToken}`);
      expect(acceptedFresh.status).toBe(200);
    } finally {
      await User.deleteOne({ _id: userId });
    }
  });
});

describe('Cookie-Only Browser Agent Flow (Registration, Refresh, Rotation, Logout & Demo)', () => {
  test('registration sets httpOnly cookie, agent survives refresh and password-change cookie rotation, and logout clears session', async () => {
    const trustedOrigin = 'http://localhost:5173';
    const agent = request.agent(app);

    // 1. Registration sets httpOnly token cookie
    const regRes = await agent
      .post('/api/auth/register')
      .set('Origin', trustedOrigin)
      .send({
        name: 'Cookie Flow User',
        email: 'cookie-flow@example.com',
        password: 'Password123!',
        confirmPassword: 'Password123!',
        domain: 'mern',
      });
    expect(regRes.status).toBe(201);
    const userId = regRes.body.data._id;
    const regCookies = regRes.headers['set-cookie'] || [];
    const regTokenCookie = regCookies.find((c) => c.startsWith('token='));
    expect(regTokenCookie).toBeTruthy();
    expect(regTokenCookie.toLowerCase()).toContain('httponly');
    const capturedOldCookieHeader = regTokenCookie.split(';')[0];

    try {
      // 2. Protected GET works with cookie only (simulating page refresh /auth/me check)
      const meAfterRegister = await agent.get('/api/auth/me');
      expect(meAfterRegister.status).toBe(200);
      expect(meAfterRegister.body.data.email).toBe('cookie-flow@example.com');

      // 3. Password change via cookie-only agent rotates the cookie and revokes old cookie
      const passRes = await agent
        .put('/api/settings')
        .set('Origin', trustedOrigin)
        .send({
          currentPassword: 'Password123!',
          newPassword: 'NewPassword789!',
        });
      expect(passRes.status).toBe(200);
      const rotatedCookie = (passRes.headers['set-cookie'] || []).find((c) =>
        c.startsWith('token=')
      );
      expect(rotatedCookie).toBeTruthy();
      expect(rotatedCookie.toLowerCase()).toContain('httponly');

      // Agent automatically carries the rotated cookie and keeps working
      const meAfterRotate = await agent.get('/api/auth/me');
      expect(meAfterRotate.status).toBe(200);

      // Captured pre-rotation cookie is now rejected (401)
      const staleCookieAttempt = await request(app)
        .get('/api/auth/me')
        .set('Cookie', capturedOldCookieHeader);
      expect(staleCookieAttempt.status).toBe(401);

      // 4. Logout clears the agent's cookie so subsequent /auth/me returns 401
      const logoutRes = await agent
        .post('/api/auth/logout')
        .set('Origin', trustedOrigin);
      expect(logoutRes.status).toBe(200);
      const clearedSetCookie = (logoutRes.headers['set-cookie'] || []).find((c) =>
        c.startsWith('token=;')
      );
      expect(clearedSetCookie).toBeTruthy();

      const meAfterLogout = await agent.get('/api/auth/me');
      expect(meAfterLogout.status).toBe(401);
    } finally {
      await User.deleteOne({ _id: userId });
    }
  });

  test('demo account login sets httpOnly cookie and works across cookie-authenticated GET and POST endpoints', async () => {
    const trustedOrigin = 'http://localhost:5173';
    const demoAgent = request.agent(app);

    const demoLogin = await demoAgent
      .post('/api/auth/login')
      .set('Origin', trustedOrigin)
      .send({
        email: 'demo@careertrack.dev',
        password: 'DemoPassword123!',
      });
    expect(demoLogin.status).toBe(200);
    const loginCookie = (demoLogin.headers['set-cookie'] || []).find((c) =>
      c.startsWith('token=')
    );
    expect(loginCookie).toBeTruthy();
    expect(loginCookie.toLowerCase()).toContain('httponly');

    const demoMe = await demoAgent.get('/api/auth/me');
    expect(demoMe.status).toBe(200);
    expect(demoMe.body.data.email).toBe('demo@careertrack.dev');

    const demoDash = await demoAgent.get('/api/dashboard');
    expect(demoDash.status).toBe(200);

    // Cookie-only demo POST without Origin is still blocked by CSRF protection
    const demoResetBlocked = await demoAgent.post('/api/settings/reset-demo');
    expect(demoResetBlocked.status).toBe(403);

    // Cookie-only demo POST with trusted Origin succeeds
    const demoResetOk = await demoAgent
      .post('/api/settings/reset-demo')
      .set('Origin', trustedOrigin);
    expect(demoResetOk.status).toBe(200);
    expect(demoResetOk.body.success).toBe(true);
  });
});

describe('Email Change Verification & Session Revocation', () => {
  test('requires currentPassword for email change, enforces duplicate/demo checks, rotates sessions, and allows name-only updates', async () => {
    const trustedOrigin = 'http://localhost:5173';
    const regPrimary = await request(app).post('/api/auth/register').send({
      name: 'Email Test User',
      email: 'email-orig@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      domain: 'mern',
    });
    expect(regPrimary.status).toBe(201);
    const primaryId = regPrimary.body.data._id;
    const secondaryToken = regPrimary.body.data.token;

    const regOther = await request(app).post('/api/auth/register').send({
      name: 'Other User',
      email: 'taken-email@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      domain: 'mern',
    });
    expect(regOther.status).toBe(201);
    const otherId = regOther.body.data._id;

    const agent = request.agent(app);
    const loginRes = await agent
      .post('/api/auth/login')
      .set('Origin', trustedOrigin)
      .send({ email: 'email-orig@example.com', password: 'Password123!' });
    expect(loginRes.status).toBe(200);

    try {
      // 1. Name-only update via settings and /me does not require currentPassword or invalidate tokens
      const nameRes = await agent
        .put('/api/settings')
        .set('Origin', trustedOrigin)
        .send({ name: 'Email Test Renamed' });
      expect(nameRes.status).toBe(200);
      expect(nameRes.body.data.name).toBe('Email Test Renamed');
      expect(nameRes.body.data.token).toBeUndefined();

      const secondaryStillValid = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${secondaryToken}`);
      expect(secondaryStillValid.status).toBe(200);

      // 2. Missing currentPassword on PUT /api/settings rejected (400) and leaves email unchanged
      const missingPwSettings = await agent
        .put('/api/settings')
        .set('Origin', trustedOrigin)
        .send({ email: 'email-updated@example.com' });
      expect(missingPwSettings.status).toBe(400);
      expect(missingPwSettings.body.success).toBe(false);
      expect((await User.findById(primaryId).lean()).email).toBe('email-orig@example.com');

      // 3. Missing currentPassword on PATCH /api/me & PUT /api/profile also rejected (no bypass)
      const missingPwMe = await agent
        .patch('/api/me')
        .set('Origin', trustedOrigin)
        .send({ email: 'email-bypass@example.com' });
      expect(missingPwMe.status).toBe(400);
      expect((await User.findById(primaryId).lean()).email).toBe('email-orig@example.com');

      const missingPwProfile = await agent
        .put('/api/profile')
        .set('Origin', trustedOrigin)
        .send({ email: 'email-bypass@example.com' });
      expect(missingPwProfile.status).toBe(400);
      expect((await User.findById(primaryId).lean()).email).toBe('email-orig@example.com');

      // 4. Incorrect currentPassword rejected (400) and leaves email unchanged
      const wrongPwSettings = await agent
        .put('/api/settings')
        .set('Origin', trustedOrigin)
        .send({ email: 'email-updated@example.com', currentPassword: 'WrongPassword!' });
      expect(wrongPwSettings.status).toBe(400);
      expect(wrongPwSettings.body.success).toBe(false);
      expect((await User.findById(primaryId).lean()).email).toBe('email-orig@example.com');

      // 5. Duplicate email rejected (409) and leaves email unchanged
      const dupEmailSettings = await agent
        .put('/api/settings')
        .set('Origin', trustedOrigin)
        .send({ email: 'TAKEN-EMAIL@example.com', currentPassword: 'Password123!' });
      expect(dupEmailSettings.status).toBe(409);
      expect(dupEmailSettings.body.success).toBe(false);
      expect((await User.findById(primaryId).lean()).email).toBe('email-orig@example.com');

      // 6. Valid email change with correct currentPassword succeeds, normalizes email, and invalidates prior JWTs
      const okEmailChange = await agent
        .put('/api/settings')
        .set('Origin', trustedOrigin)
        .send({ email: '  Email-Updated@Example.com ', currentPassword: 'Password123!' });
      expect(okEmailChange.status).toBe(200);
      expect(okEmailChange.body.success).toBe(true);
      expect(okEmailChange.body.data.email).toBe('email-updated@example.com');
      const rotatedCookie = (okEmailChange.headers['set-cookie'] || []).find((c) =>
        c.startsWith('token=')
      );
      expect(rotatedCookie).toBeTruthy();

      const updatedDoc = await User.findById(primaryId).lean();
      expect(updatedDoc.email).toBe('email-updated@example.com');
      expect(updatedDoc.tokenVersion).toBe(1);

      // Prior Bearer token is now revoked (401)
      const revokedTokenCheck = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${secondaryToken}`);
      expect(revokedTokenCheck.status).toBe(401);

      // Cookie-jar agent carries the rotated cookie and keeps working
      const rotatedSessionMe = await agent.get('/api/auth/me');
      expect(rotatedSessionMe.status).toBe(200);
      expect(rotatedSessionMe.body.data.email).toBe('email-updated@example.com');

      // Login works with new email and fails with old email
      const loginOldEmail = await request(app)
        .post('/api/auth/login')
        .send({ email: 'email-orig@example.com', password: 'Password123!' });
      expect(loginOldEmail.status).toBe(401);

      const loginNewEmail = await request(app)
        .post('/api/auth/login')
        .send({ email: 'email-updated@example.com', password: 'Password123!' });
      expect(loginNewEmail.status).toBe(200);

      // 7. Demo account email change blocked with 403 even with currentPassword
      const demoEmailChange = await request(app)
        .put('/api/settings')
        .set('Authorization', `Bearer ${demoToken}`)
        .send({ email: 'hijacked-demo@example.com', currentPassword: 'DemoPassword123!' });
      expect(demoEmailChange.status).toBe(403);
    } finally {
      await User.deleteMany({ _id: { $in: [primaryId, otherId] } });
    }
  });
});

describe('Endpoint-Specific Rate Limiting', () => {
  test('enforces per-user limits on password change, settings/email updates, and account deletion, plus IP limits on admin endpoints', async () => {
    const origEnable = process.env.ENABLE_RATE_LIMIT_TESTS;
    const hadCronSecret = Object.prototype.hasOwnProperty.call(process.env, 'CRON_SECRET');
    const origCronSecret = process.env.CRON_SECRET;

    await resetAllRateLimitersForTest();
    process.env.ENABLE_RATE_LIMIT_TESTS = 'true';
    process.env.CRON_SECRET = 'rate-limit-test-cron-secret-32chars!';

    const reg1 = await request(app).post('/api/auth/register').send({
      name: 'Rate User One',
      email: 'rate1@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      domain: 'mern',
    });
    expect(reg1.status).toBe(201);
    const user1Id = reg1.body.data._id;
    const user1Token = reg1.body.data.token;

    const reg2 = await request(app).post('/api/auth/register').send({
      name: 'Rate User Two',
      email: 'rate2@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      domain: 'mern',
    });
    expect(reg2.status).toBe(201);
    const user2Id = reg2.body.data._id;
    const user2Token = reg2.body.data.token;

    const reg3 = await request(app).post('/api/auth/register').send({
      name: 'Rate User Three',
      email: 'rate3@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      domain: 'mern',
    });
    expect(reg3.status).toBe(201);
    const user3Id = reg3.body.data._id;
    const user3Token = reg3.body.data.token;

    try {
      // 1. Password change limiter (max 10 per user): failed attempts count and 11th returns 429
      for (let i = 0; i < RATE_LIMIT_CONFIG.passwordChange.max; i++) {
        const res = await request(app)
          .put('/api/settings')
          .set('Authorization', `Bearer ${user1Token}`)
          .send({ currentPassword: 'WrongPassword!', newPassword: 'NewPassword456!' });
        expect(res.status).toBe(400);
      }
      const blockedPasswordRes = await request(app)
        .put('/api/settings')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ currentPassword: 'Password123!', newPassword: 'NewPassword456!' });
      expect(blockedPasswordRes.status).toBe(429);
      expect(blockedPasswordRes.body.success).toBe(false);
      expect(blockedPasswordRes.body.message).toBe(RATE_LIMIT_CONFIG.passwordChange.message);

      // Unrelated operations for User 1 (GET /api/settings, PATCH /api/me bio, PUT /api/settings name-only) remain unblocked
      const user1GetSettings = await request(app)
        .get('/api/settings')
        .set('Authorization', `Bearer ${user1Token}`);
      expect(user1GetSettings.status).toBe(200);

      const user1NameSettings = await request(app)
        .put('/api/settings')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ name: 'Rate User One Still Works' });
      expect(user1NameSettings.status).toBe(200);

      const user1MeBio = await request(app)
        .patch('/api/me')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ bio: 'Unrelated profile update works' });
      expect(user1MeBio.status).toBe(200);

      // Different user (User 2) from same IP is completely isolated for password changes
      const user2PasswordOk = await request(app)
        .put('/api/settings')
        .set('Authorization', `Bearer ${user2Token}`)
        .send({ currentPassword: 'Password123!', newPassword: 'User2NewPass123!' });
      expect(user2PasswordOk.status).toBe(200);
      const user2FreshToken = user2PasswordOk.body.data.token;

      // 2. Settings/email limiter (max 20 per user across PUT /settings & email-bearing /me or /profile)
      for (let i = 0; i < RATE_LIMIT_CONFIG.settingsUpdate.max; i++) {
        const res =
          i % 2 === 0
            ? await request(app)
                .put('/api/settings')
                .set('Authorization', `Bearer ${user3Token}`)
                .send({ email: `rate3-next-${i}@example.com`, currentPassword: 'WrongPassword!' })
            : await request(app)
                .patch('/api/me')
                .set('Authorization', `Bearer ${user3Token}`)
                .send({ email: `rate3-next-${i}@example.com`, currentPassword: 'WrongPassword!' });
        expect(res.status).toBe(400);
      }
      const blockedSettingsRes = await request(app)
        .put('/api/settings')
        .set('Authorization', `Bearer ${user3Token}`)
        .send({ name: 'Blocked After 20' });
      expect(blockedSettingsRes.status).toBe(429);
      expect(blockedSettingsRes.body.success).toBe(false);
      expect(blockedSettingsRes.body.message).toBe(RATE_LIMIT_CONFIG.settingsUpdate.message);

      // User 2 can still update settings while User 3 is limited
      const user2SettingsOk = await request(app)
        .put('/api/settings')
        .set('Authorization', `Bearer ${user2FreshToken}`)
        .send({ name: 'Rate User Two Unblocked' });
      expect(user2SettingsOk.status).toBe(200);

      // 3. CSRF protection remains enforced before per-user limiters on cookie-authenticated mutations
      const user2Login = await request(app).post('/api/auth/login').send({
        email: 'rate2@example.com',
        password: 'User2NewPass123!',
      });
      const user2Cookie = (user2Login.headers['set-cookie'] || [])
        .find((c) => c.startsWith('token='))
        ?.split(';')[0];
      expect(user2Cookie).toBeTruthy();

      const csrfMissingOrigin = await request(app)
        .put('/api/settings')
        .set('Cookie', user2Cookie)
        .send({ name: 'CSRF Must Block' });
      expect(csrfMissingOrigin.status).toBe(403);

      // 4. Account deletion limiter (max 5 per user): failed password attempts count and 6th returns 429
      for (let i = 0; i < RATE_LIMIT_CONFIG.accountDelete.max; i++) {
        const res = await request(app)
          .delete('/api/me')
          .set('Authorization', `Bearer ${user1Token}`)
          .send({ password: 'WrongPassword!' });
        expect(res.status).toBe(401);
      }
      const blockedDeleteRes = await request(app)
        .delete('/api/me')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ password: 'Password123!' });
      expect(blockedDeleteRes.status).toBe(429);
      expect(blockedDeleteRes.body.success).toBe(false);
      expect(blockedDeleteRes.body.message).toBe(RATE_LIMIT_CONFIG.accountDelete.message);

      // User 2 (isolated user) can still delete their account normally
      const user2DeleteOk = await request(app)
        .delete('/api/me')
        .set('Authorization', `Bearer ${user2FreshToken}`)
        .send({ password: 'User2NewPass123!' });
      expect(user2DeleteOk.status).toBe(200);

      // 5. Sensitive admin endpoints IP-based limiter (max 15): failed x-cron-secret attempts count, 16th gets 429 even with valid secret
      for (let i = 0; i < RATE_LIMIT_CONFIG.admin.max; i++) {
        const endpoint = i % 2 === 0 ? '/api/admin/reset-demo' : '/api/admin/refresh-jobs';
        const res = await request(app)
          .post(endpoint)
          .set('x-cron-secret', 'wrong-secret');
        expect(res.status).toBe(401);
      }
      const blockedAdminRes = await request(app)
        .post('/api/admin/reset-demo')
        .set('x-cron-secret', process.env.CRON_SECRET);
      expect(blockedAdminRes.status).toBe(429);
      expect(blockedAdminRes.body.success).toBe(false);
      expect(blockedAdminRes.body.message).toBe(RATE_LIMIT_CONFIG.admin.message);
    } finally {
      await resetAllRateLimitersForTest();
      if (origEnable === undefined) delete process.env.ENABLE_RATE_LIMIT_TESTS;
      else process.env.ENABLE_RATE_LIMIT_TESTS = origEnable;
      if (!hadCronSecret) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = origCronSecret;
      await User.deleteMany({ _id: { $in: [user1Id, user2Id, user3Id] } });
    }
  });
});

describe('Mongoose 9 Compatibility Regression Tests', () => {
  test('verifies parameterless pre-save hooks on User, ScoreSnapshot, WeeklyGoal and returnDocument:"after" updates', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Hook Regression User',
      email: 'hook-regression@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
      domain: 'mern',
    });
    expect(reg.status).toBe(201);
    const userId = reg.body.data._id;
    const token = reg.body.data.token;

    try {
      // 1. User pre('save'): hashes initial password and preserves hash when password is unchanged
      const userDoc = await User.findById(userId);
      const initialHash = userDoc.password;
      expect(initialHash).not.toBe('Password123!');
      expect(await userDoc.matchPassword('Password123!')).toBe(true);

      userDoc.name = 'Hook Regression Renamed';
      await userDoc.save();
      const afterNameSave = await User.findById(userId);
      expect(afterNameSave.password).toBe(initialHash);
      expect(await afterNameSave.matchPassword('Password123!')).toBe(true);

      afterNameSave.password = 'NewPassword999!';
      await afterNameSave.save();
      expect(afterNameSave.password).not.toBe(initialHash);
      expect(await afterNameSave.matchPassword('NewPassword999!')).toBe(true);

      // 2. ScoreSnapshot pre('save'): normalizes non-midnight UTC timestamp to midnight UTC
      const nonMidnight = new Date('2026-11-05T18:45:12.123Z');
      const snap = await ScoreSnapshot.create({
        userId,
        date: nonMidnight,
        score: 77,
        breakdown: { dsa: 70, projects: 80, applications: 75, skills: 82 },
      });
      expect(snap.date.toISOString()).toBe('2026-11-05T00:00:00.000Z');

      // takeSnapshotForUser uses returnDocument:'after' and returns created snapshot
      const upsertedSnap = await takeSnapshotForUser(userId, {
        readiness: {
          overallReadiness: 64,
          skillsScore: 70,
          breakdown: { practice: 60, projects: 70, applications: 50, skills: 70 },
        },
      });
      expect(upsertedSnap.snapshot).toBeTruthy();
      expect(upsertedSnap.snapshot.score).toBe(64);

      // 3. WeeklyGoal pre('save'): syncs weekStart/weekEnd <-> startDate/endDate when omitted/null
      const wStart = new Date('2026-11-02T00:00:00.000Z');
      const wEnd = new Date('2026-11-08T23:59:59.999Z');
      const goalFromWeek = await WeeklyGoal.create({
        userId,
        title: 'Sync from weekStart',
        kind: 'task',
        metric: 'custom',
        target: 1,
        startDate: null,
        weekStart: wStart,
        weekEnd: wEnd,
      });
      expect(goalFromWeek.startDate.toISOString()).toBe(wStart.toISOString());
      expect(goalFromWeek.endDate.toISOString()).toBe(wEnd.toISOString());

      const goalFromStart = await WeeklyGoal.create({
        userId,
        title: 'Sync from startDate',
        kind: 'task',
        metric: 'custom',
        target: 1,
        startDate: wStart,
        endDate: wEnd,
        weekStart: null,
        weekEnd: wEnd,
      });
      expect(goalFromStart.weekStart.toISOString()).toBe(wStart.toISOString());
      expect(goalFromStart.weekEnd.toISOString()).toBe(wEnd.toISOString());

      // 4. CatalogJob.findOneAndUpdate with returnDocument:'after' returns updated brokenReports & hasReported
      const jobId = seededCatalogJob._id;
      const report1 = await request(app)
        .post(`/api/jobs/catalog/${jobId}/report-broken`)
        .set('Authorization', `Bearer ${token}`)
        .send({ reason: 'broken_link' });
      expect(report1.status).toBe(200);
      expect(report1.body.data.brokenReports).toBe(1);
      expect(report1.body.data.isBroken).toBe(false);
      expect(report1.body.data.hasReported).toBe(true);
      expect(report1.body.data.lastReportedAt).toBeTruthy();

      const report2 = await request(app)
        .post(`/api/jobs/catalog/${jobId}/report-broken`)
        .set('Authorization', `Bearer ${token}`);
      expect(report2.status).toBe(409);
      expect(report2.body.alreadyReported).toBe(true);
    } finally {
      await CatalogJob.updateOne(
        { _id: seededCatalogJob._id },
        { $set: { brokenReports: 0, reportedBy: [], isBroken: false, lastReportedAt: null } }
      );
      await ScoreSnapshot.deleteMany({ userId });
      await WeeklyGoal.deleteMany({ userId });
      await User.deleteOne({ _id: userId });
    }
  });
});

describe('HTTP Caching Security Headers (Cache-Control: no-store & No ETag)', () => {
  const assertNoStoreNoEtag = (res) => {
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers.etag).toBeUndefined();
  };

  test('enforces Cache-Control: no-store and omits ETag across public, auth, authenticated, admin, and pre-route error responses', async () => {
    const origEnable = process.env.ENABLE_RATE_LIMIT_TESTS;
    const hadCronSecret = Object.prototype.hasOwnProperty.call(process.env, 'CRON_SECRET');
    const origCronSecret = process.env.CRON_SECRET;

    let userId;
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => [],
    });

    try {
      // 1. Public endpoints
      const healthRes = await request(app).get('/api/health');
      expect(healthRes.status).toBe(200);
      assertNoStoreNoEtag(healthRes);

      const domainsRes = await request(app).get('/api/profile/domains');
      expect(domainsRes.status).toBe(200);
      assertNoStoreNoEtag(domainsRes);

      // 2. Auth lifecycle (register, login, me, logout)
      const regRes = await request(app).post('/api/auth/register').send({
        name: 'Cache Header User',
        email: 'cache-headers@example.com',
        password: 'Password123!',
        confirmPassword: 'Password123!',
        domain: 'mern',
      });
      expect(regRes.status).toBe(201);
      assertNoStoreNoEtag(regRes);
      userId = regRes.body.data._id;

      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'cache-headers@example.com',
        password: 'Password123!',
      });
      expect(loginRes.status).toBe(200);
      assertNoStoreNoEtag(loginRes);
      const token = loginRes.body.data.token;
      const cookie = (loginRes.headers['set-cookie'] || [])
        .find((c) => c.startsWith('token='))
        ?.split(';')[0];
      expect(cookie).toBeTruthy();

      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);
      expect(meRes.status).toBe(200);
      assertNoStoreNoEtag(meRes);

      // 3. Authenticated user resource endpoints (including data export)
      const authenticatedGets = [
        '/api/profile',
        '/api/settings',
        '/api/me/export',
        '/api/dashboard',
        '/api/analytics',
        '/api/applications',
        '/api/dsa',
        '/api/goals',
        '/api/skills',
        '/api/readiness',
      ];
      for (const path of authenticatedGets) {
        const res = await request(app)
          .get(path)
          .set('Authorization', `Bearer ${token}`);
        expect(res.status).toBe(200);
        assertNoStoreNoEtag(res);
      }

      // 4. Admin endpoint (200 with valid CRON_SECRET and 401 when missing secret)
      process.env.CRON_SECRET = 'cache-test-cron-secret-32chars!!';
      const adminOk = await request(app)
        .post('/api/admin/refresh-jobs?domain=mern')
        .set('x-cron-secret', process.env.CRON_SECRET);
      expect(adminOk.status).toBe(200);
      assertNoStoreNoEtag(adminOk);

      const adminUnauth = await request(app).post('/api/admin/refresh-jobs?domain=mern');
      expect(adminUnauth.status).toBe(401);
      assertNoStoreNoEtag(adminUnauth);

      // 5. 401, 403 (CSRF + CORS), 404, malformed JSON (400), and oversized payload (413)
      const unauthRes = await request(app).get('/api/auth/me');
      expect(unauthRes.status).toBe(401);
      assertNoStoreNoEtag(unauthRes);

      const csrf403Res = await request(app)
        .put('/api/settings')
        .set('Cookie', cookie)
        .send({ name: 'No Origin' });
      expect(csrf403Res.status).toBe(403);
      assertNoStoreNoEtag(csrf403Res);

      const cors403Res = await request(app)
        .get('/api/health')
        .set('Origin', 'https://untrusted.example.com');
      expect(cors403Res.status).toBe(403);
      assertNoStoreNoEtag(cors403Res);

      const notFoundRes = await request(app).get('/api/nonexistent-endpoint-check');
      expect(notFoundRes.status).toBe(404);
      assertNoStoreNoEtag(notFoundRes);

      const badJsonRes = await request(app)
        .post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .send('{"invalidJson":');
      expect(badJsonRes.status).toBe(400);
      assertNoStoreNoEtag(badJsonRes);

      const tooLargeRes = await request(app)
        .post('/api/auth/login')
        .send({ email: 'cache-headers@example.com', password: 'x'.repeat(110 * 1024) });
      expect(tooLargeRes.status).toBe(413);
      assertNoStoreNoEtag(tooLargeRes);

      // Logout also carries Cache-Control: no-store and omits ETag
      const logoutRes = await request(app).post('/api/auth/logout');
      expect(logoutRes.status).toBe(200);
      assertNoStoreNoEtag(logoutRes);

      // 6. Rate-limit (429) response carries Cache-Control: no-store and omits ETag
      await resetAllRateLimitersForTest();
      process.env.ENABLE_RATE_LIMIT_TESTS = 'true';
      for (let i = 0; i < RATE_LIMIT_CONFIG.auth.max; i++) {
        await request(app).post('/api/auth/login').send({});
      }
      const rateLimitRes = await request(app).post('/api/auth/login').send({});
      expect(rateLimitRes.status).toBe(429);
      assertNoStoreNoEtag(rateLimitRes);
    } finally {
      fetchSpy.mockRestore();
      await resetAllRateLimitersForTest();
      if (origEnable === undefined) delete process.env.ENABLE_RATE_LIMIT_TESTS;
      else process.env.ENABLE_RATE_LIMIT_TESTS = origEnable;
      if (!hadCronSecret) delete process.env.CRON_SECRET;
      else process.env.CRON_SECRET = origCronSecret;
      if (userId) {
        await User.deleteOne({ _id: userId });
      }
    }
  });
});

describe('Graceful Shutdown Request Guard (503 & Connection: close)', () => {
  test('returns 503 with Connection: close and Cache-Control: no-store when shutting down while keeping normal app active', async () => {
    let draining = false;
    const drainingApp = createApp({ isShuttingDown: () => draining });

    const activeHealth = await request(drainingApp).get('/api/health');
    expect(activeHealth.status).toBe(200);
    expect(activeHealth.body.status).toBe('ok');

    draining = true;

    const drainHealth = await request(drainingApp).get('/api/health');
    expect(drainHealth.status).toBe(503);
    expect(drainHealth.headers.connection).toBe('close');
    expect(drainHealth.headers['cache-control']).toBe('no-store');
    expect(drainHealth.body).toEqual({
      success: false,
      status: 'shutting_down',
      message: 'Server is shutting down',
    });

    const drainApi = await request(drainingApp).get('/api/auth/me');
    expect(drainApi.status).toBe(503);
    expect(drainApi.headers.connection).toBe('close');
    expect(drainApi.headers['cache-control']).toBe('no-store');
    expect(drainApi.body.success).toBe(false);
    expect(drainApi.body.status).toBe('shutting_down');

    // Original app without shutdown guard remains unaffected
    const mainAppHealth = await request(app).get('/api/health');
    expect(mainAppHealth.status).toBe(200);
  });
});

describe('Shared Catalog Job Reporting Abuse Protections', () => {
  test('enforces auth, strict validation, per-user deduplication, concurrency safety, threshold promotion, privacy, and rate limits', async () => {
    const origEnable = process.env.ENABLE_RATE_LIMIT_TESTS;
    const regUser = async (name, email) => {
      const r = await request(app).post('/api/auth/register').send({
        name,
        email,
        password: 'Password123!',
        confirmPassword: 'Password123!',
        domain: 'mern',
      });
      expect(r.status).toBe(201);
      return { id: r.body.data._id, token: r.body.data.token };
    };

    const u1 = await regUser('Job Abuse One', 'job-abuse-1@example.com');
    const u2 = await regUser('Job Abuse Two', 'job-abuse-2@example.com');
    const u3 = await regUser('Job Abuse Three', 'job-abuse-3@example.com');
    const u4 = await regUser('Job Abuse Observer', 'job-abuse-4@example.com');

    const inactiveJob = await CatalogJob.create({
      company: 'Example Corp Hidden',
      slug: 'example-corp-inactive-report-test',
      title: 'Inactive Role',
      domain: 'mern',
      active: false,
      order: 99,
    });

    try {
      const jobId = String(seededCatalogJob._id);

      // 1. Anonymous user blocked (401)
      const anonRes = await request(app).post(`/api/jobs/catalog/${jobId}/report-broken`);
      expect(anonRes.status).toBe(401);

      // 2. Invalid ObjectId and nonexistent/inactive jobs
      const badIdRes = await request(app)
        .post('/api/jobs/catalog/not-an-id/report-broken')
        .set('Authorization', `Bearer ${u1.token}`);
      expect(badIdRes.status).toBe(400);

      const missingId = new mongoose.Types.ObjectId();
      const missingRes = await request(app)
        .post(`/api/jobs/catalog/${missingId}/report-broken`)
        .set('Authorization', `Bearer ${u1.token}`);
      expect(missingRes.status).toBe(404);

      const inactiveRes = await request(app)
        .post(`/api/jobs/catalog/${inactiveJob._id}/report-broken`)
        .set('Authorization', `Bearer ${u1.token}`);
      expect(inactiveRes.status).toBe(404);

      // 3. Rejects arbitrary/admin fields & invalid reasons (mass assignment / oversized data)
      for (const badPayload of [
        { isBroken: false },
        { brokenReports: 999 },
        { reportedBy: [] },
        { active: false },
        { reason: 'broken_link', extraField: 'x'.repeat(200) },
        { reason: 'arbitrary_invalid_reason' },
      ]) {
        const invalidBodyRes = await request(app)
          .post(`/api/jobs/catalog/${jobId}/report-broken`)
          .set('Authorization', `Bearer ${u1.token}`)
          .send(badPayload);
        expect(invalidBodyRes.status).toBe(400);
      }

      // 4. First valid report by u1: increments to 1, does NOT globally flip isBroken yet
      const r1 = await request(app)
        .post(`/api/jobs/catalog/${jobId}/report-broken`)
        .set('Authorization', `Bearer ${u1.token}`)
        .send({ reason: 'broken_link' });
      expect(r1.status).toBe(200);
      expect(r1.body.data.brokenReports).toBe(1);
      expect(r1.body.data.isBroken).toBe(false);
      expect(r1.body.data.hasReported).toBe(true);
      expect(r1.body.data.reportedBy).toBeUndefined();

      // Repeat report by u1 is rejected (409) and counter remains 1
      const r1Dup = await request(app)
        .post(`/api/jobs/catalog/${jobId}/report-broken`)
        .set('Authorization', `Bearer ${u1.token}`)
        .send({ reason: 'expired' });
      expect(r1Dup.status).toBe(409);
      expect(r1Dup.body.alreadyReported).toBe(true);

      // 5. Concurrent duplicate submissions by u2 -> exactly 1 succeeds, others 409, count becomes 2
      const parallelU2 = await Promise.all(
        Array.from({ length: 5 }, () =>
          request(app)
            .post(`/api/jobs/catalog/${jobId}/report-broken`)
            .set('Authorization', `Bearer ${u2.token}`)
            .send({})
        )
      );
      const u2Statuses = parallelU2.map((r) => r.status).sort();
      expect(u2Statuses).toEqual([200, 409, 409, 409, 409]);

      const afterU2 = await CatalogJob.findById(jobId).lean();
      expect(afterU2.brokenReports).toBe(2);
      expect(afterU2.isBroken).toBe(false);
      expect(afterU2.reportedBy.length).toBe(2);

      // 6. 3rd distinct user report promotes isBroken=true globally at threshold (3)
      const r3 = await request(app)
        .post(`/api/jobs/catalog/${jobId}/report-broken`)
        .set('Authorization', `Bearer ${u3.token}`)
        .send({ reason: 'broken_link' });
      expect(r3.status).toBe(200);
      expect(r3.body.data.brokenReports).toBe(3);
      expect(r3.body.data.isBroken).toBe(true);
      expect(r3.body.data.hasReported).toBe(true);

      // 7. GET /api/jobs/catalog strips reportedBy (no PII/userId leak) & reflects per-user hasReported
      const catU1 = await request(app)
        .get('/api/jobs/catalog?domain=mern')
        .set('Authorization', `Bearer ${u1.token}`);
      expect(catU1.status).toBe(200);
      const jobItemU1 = catU1.body.data.find((j) => String(j._id) === jobId);
      expect(jobItemU1).toBeTruthy();
      expect(jobItemU1.reportedBy).toBeUndefined();
      expect(jobItemU1.hasReported).toBe(true);
      expect(jobItemU1.isBroken).toBe(true);

      const catObserver = await request(app)
        .get('/api/jobs/catalog?domain=mern')
        .set('Authorization', `Bearer ${u4.token}`);
      expect(catObserver.status).toBe(200);
      const jobItemObserver = catObserver.body.data.find((j) => String(j._id) === jobId);
      expect(jobItemObserver.reportedBy).toBeUndefined();
      expect(jobItemObserver.hasReported).toBe(false);

      // 8. Dedicated per-user rate limit (max 15 per 15m) returns 429 for u1 while leaving u2 unblocked
      await resetAllRateLimitersForTest();
      process.env.ENABLE_RATE_LIMIT_TESTS = 'true';
      for (let i = 0; i < RATE_LIMIT_CONFIG.jobReport.max; i++) {
        const res = await request(app)
          .post(`/api/jobs/catalog/${jobId}/report-broken`)
          .set('Authorization', `Bearer ${u1.token}`)
          .send({});
        expect(res.status).toBe(409);
      }
      const blockedReport = await request(app)
        .post(`/api/jobs/catalog/${jobId}/report-broken`)
        .set('Authorization', `Bearer ${u1.token}`)
        .send({});
      expect(blockedReport.status).toBe(429);
      expect(blockedReport.body.message).toBe(RATE_LIMIT_CONFIG.jobReport.message);

      const u2StillAllowed = await request(app)
        .post(`/api/jobs/catalog/${jobId}/report-broken`)
        .set('Authorization', `Bearer ${u2.token}`)
        .send({});
      expect(u2StillAllowed.status).toBe(409);
    } finally {
      await resetAllRateLimitersForTest();
      if (origEnable === undefined) delete process.env.ENABLE_RATE_LIMIT_TESTS;
      else process.env.ENABLE_RATE_LIMIT_TESTS = origEnable;

      await CatalogJob.updateOne(
        { _id: seededCatalogJob._id },
        { $set: { brokenReports: 0, reportedBy: [], isBroken: false, lastReportedAt: null } }
      );
      await CatalogJob.deleteOne({ _id: inactiveJob._id });
      await User.deleteMany({ _id: { $in: [u1.id, u2.id, u3.id, u4.id] } });
    }
  });
});

describe('Resume Vault CRUD, Domain Defaults, PDF Serving, Application Linking & Isolation', () => {
  it('stores PDF and link resumes per domain, enforces single default per domain, serves PDFs safely, links to applications, and isolates users', async () => {
    const regUser = async (name, email, domain) => {
      const r = await request(app).post('/api/auth/register').send({
        name,
        email,
        password: 'Password123!',
        confirmPassword: 'Password123!',
        domain,
      });
      expect(r.status).toBe(201);
      return { id: r.body.data._id, token: r.body.data.token };
    };

    const u1 = await regUser('Vault User 1', 'vault-user-1@example.com', 'mern');
    const u2 = await regUser('Vault User 2', 'vault-user-2@example.com', 'data_analyst');

    const samplePdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF', 'ascii');
    const samplePdfDataUrl = `data:application/pdf;base64,${samplePdfBytes.toString('base64')}`;
    const spoofedB64 = Buffer.from('<html><script>alert(1)</script></html>').toString('base64');

    try {
      // 1. Spoofed non-PDF binary content is rejected with 400
      const spoofedRes = await request(app)
        .post('/api/resumes')
        .set('Authorization', `Bearer ${u1.token}`)
        .send({
          title: 'Malicious Fake PDF',
          domain: 'mern',
          storageType: 'pdf',
          fileName: 'evil.pdf',
          dataBase64: spoofedB64,
        });
      expect(spoofedRes.status).toBe(400);

      // 2. First MERN link resume auto-defaults
      const createLinkRes = await request(app)
        .post('/api/resumes')
        .set('Authorization', `Bearer ${u1.token}`)
        .send({
          title: 'MERN Drive Resume v1',
          domain: 'mern',
          storageType: 'link',
          fileUrl: 'https://drive.google.com/file/d/mern-v1',
          versionLabel: 'v1',
          tags: 'React, Node.js',
        });
      expect(createLinkRes.status).toBe(201);
      expect(createLinkRes.body.data.isDefault).toBe(true);
      const linkId = createLinkRes.body.data._id;

      // 3. Second MERN PDF upload with isDefault: true demotes first in same domain
      const createMernPdfRes = await request(app)
        .post('/api/resumes')
        .set('Authorization', `Bearer ${u1.token}`)
        .send({
          title: 'MERN SDE Resume v2',
          domain: 'mern',
          storageType: 'pdf',
          fileName: 'mern_sde_v2.pdf',
          dataBase64: samplePdfDataUrl,
          versionLabel: 'v2',
          isDefault: true,
        });
      expect(createMernPdfRes.status).toBe(201);
      expect(createMernPdfRes.body.data.isDefault).toBe(true);
      expect(createMernPdfRes.body.data.fileData).toBeUndefined();
      const mernPdfId = createMernPdfRes.body.data._id;

      // 4. Data Analyst resume gets its own independent default
      const createAnalystPdfRes = await request(app)
        .post('/api/resumes')
        .set('Authorization', `Bearer ${u1.token}`)
        .send({
          title: 'Data Analyst SQL Resume',
          domain: 'data_analyst',
          storageType: 'pdf',
          fileName: 'analyst_sql.pdf',
          dataBase64: samplePdfDataUrl,
          versionLabel: 'v1',
        });
      expect(createAnalystPdfRes.status).toBe(201);
      expect(createAnalystPdfRes.body.data.isDefault).toBe(true);
      const analystPdfId = createAnalystPdfRes.body.data._id;

      // Verify MERN v1 link was demoted while MERN v2 and Data Analyst v1 remain default
      const listAll = await request(app)
        .get('/api/resumes')
        .set('Authorization', `Bearer ${u1.token}`);
      expect(listAll.status).toBe(200);
      expect(listAll.body.data).toHaveLength(3);
      for (const item of listAll.body.data) {
        expect(item.fileData).toBeUndefined();
      }
      expect(listAll.body.data.find((r) => r._id === linkId).isDefault).toBe(false);
      expect(listAll.body.data.find((r) => r._id === mernPdfId).isDefault).toBe(true);
      expect(listAll.body.data.find((r) => r._id === analystPdfId).isDefault).toBe(true);

      // 5. Filter by domain works
      const listAnalyst = await request(app)
        .get('/api/resumes?domain=data_analyst')
        .set('Authorization', `Bearer ${u1.token}`);
      expect(listAnalyst.status).toBe(200);
      expect(listAnalyst.body.data).toHaveLength(1);
      expect(listAnalyst.body.data[0].title).toBe('Data Analyst SQL Resume');

      // 6. Serve PDF inline + attachment with strict headers
      const serveInline = await request(app)
        .get(`/api/resumes/${mernPdfId}/file`)
        .set('Authorization', `Bearer ${u1.token}`);
      expect(serveInline.status).toBe(200);
      expect(serveInline.headers['content-type']).toContain('application/pdf');
      expect(serveInline.headers['x-content-type-options']).toBe('nosniff');
      expect(serveInline.headers['content-disposition']).toContain('inline; filename="mern_sde_v2.pdf"');
      expect(serveInline.headers['cache-control']).toBe('no-store');

      const serveDownload = await request(app)
        .get(`/api/resumes/${mernPdfId}/file?download=true`)
        .set('Authorization', `Bearer ${u1.token}`);
      expect(serveDownload.status).toBe(200);
      expect(serveDownload.headers['content-disposition']).toContain('attachment; filename="mern_sde_v2.pdf"');

      // 7. PATCH /default switches default back to linkId
      const patchDef = await request(app)
        .patch(`/api/resumes/${linkId}/default`)
        .set('Authorization', `Bearer ${u1.token}`);
      expect(patchDef.status).toBe(200);
      expect(patchDef.body.data.isDefault).toBe(true);

      // 7b. Run ATS Resume Checker on PDF and Link resumes, list analytics & verify user isolation
      const analyzePdfRes = await request(app)
        .post(`/api/resumes/${mernPdfId}/analyze`)
        .set('Authorization', `Bearer ${u1.token}`)
        .send({
          jobTitle: 'Full Stack Developer',
          jobDescription: 'React, Node.js, MongoDB, Express, TypeScript, Docker, and System Design.',
        });
      expect(analyzePdfRes.status).toBe(201);
      expect(analyzePdfRes.body.data.overallScore).toBeGreaterThanOrEqual(0);
      expect(analyzePdfRes.body.data.overallScore).toBeLessThanOrEqual(100);
      expect(Array.isArray(analyzePdfRes.body.data.matchedKeywords)).toBe(true);
      expect(Array.isArray(analyzePdfRes.body.data.missingKeywords)).toBe(true);
      expect(analyzePdfRes.body.data.qualityChecks.length).toBe(5);
      const analysisId = analyzePdfRes.body.data._id;

      const u2AnalyzeIdor = await request(app)
        .post(`/api/resumes/${mernPdfId}/analyze`)
        .set('Authorization', `Bearer ${u2.token}`)
        .send({ jobTitle: 'Blocked' });
      expect(u2AnalyzeIdor.status).toBe(404);

      const analysesList = await request(app)
        .get('/api/resumes/analyses?days=90')
        .set('Authorization', `Bearer ${u1.token}`);
      expect(analysesList.status).toBe(200);
      expect(analysesList.body.data).toHaveLength(1);
      expect(analysesList.body.summary.analyzedCount).toBe(1);
      expect(analysesList.body.summary.avgCompatibility).toBe(analyzePdfRes.body.data.overallScore);

      // u2 cannot delete u1's analysis
      const u2DeleteAnalysis = await request(app)
        .delete(`/api/resumes/analyses/${analysisId}`)
        .set('Authorization', `Bearer ${u2.token}`);
      expect(u2DeleteAnalysis.status).toBe(404);

      // 8. Link resume to Application & verify user isolation (u2 cannot link or access u1's resume)
      const linkedApp = await request(app)
        .post('/api/applications')
        .set('Authorization', `Bearer ${u1.token}`)
        .send({
          company: 'Razorpay',
          role: 'Full Stack Developer',
          status: 'Applied',
          resumeId: mernPdfId,
        });
      expect(linkedApp.status).toBe(201);
      expect(String(linkedApp.body.data.resumeId)).toBe(mernPdfId);
      expect(linkedApp.body.data.resumeTitle).toBe('MERN SDE Resume v2');

      const idorLinkApp = await request(app)
        .post('/api/applications')
        .set('Authorization', `Bearer ${u2.token}`)
        .send({
          company: 'Stripe',
          role: 'Analyst',
          status: 'Applied',
          resumeId: mernPdfId,
        });
      expect(idorLinkApp.status).toBe(404);

      const u2FileAccess = await request(app)
        .get(`/api/resumes/${mernPdfId}/file`)
        .set('Authorization', `Bearer ${u2.token}`);
      expect(u2FileAccess.status).toBe(404);

      // 9. Deleting mernPdfId clears resumeId/resumeTitle on linked application
      const delRes = await request(app)
        .delete(`/api/resumes/${mernPdfId}`)
        .set('Authorization', `Bearer ${u1.token}`);
      expect(delRes.status).toBe(200);

      const appAfterDelete = await Application.findById(linkedApp.body.data._id).lean();
      expect(appAfterDelete.resumeId).toBeNull();
      expect(appAfterDelete.resumeTitle).toBe('');

      // 10. Export includes remaining resumes without exposing fileData, and deleting mernPdfId cleared its analyses
      const remainingAnalyses = await request(app)
        .get('/api/resumes/analyses?days=90')
        .set('Authorization', `Bearer ${u1.token}`);
      expect(remainingAnalyses.status).toBe(200);
      expect(remainingAnalyses.body.data).toHaveLength(0);

      const exportRes = await request(app)
        .get('/api/me/export')
        .set('Authorization', `Bearer ${u1.token}`);
      expect(exportRes.status).toBe(200);
      expect(exportRes.body.data.resumes).toHaveLength(2);
      for (const r of exportRes.body.data.resumes) {
        expect(r.fileData).toBeUndefined();
      }
    } finally {
      await Application.deleteMany({ userId: { $in: [u1.id, u2.id] } });
      await ResumeAnalysis.deleteMany({ userId: { $in: [u1.id, u2.id] } });
      await Resume.deleteMany({ userId: { $in: [u1.id, u2.id] } });
      await User.deleteMany({ _id: { $in: [u1.id, u2.id] } });
    }
  });
});
