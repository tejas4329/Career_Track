import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Application from '../models/Application.js';
import DSAProblem from '../models/DSAProblem.js';
import Project from '../models/Project.js';
import { getAnalytics } from '../controllers/analyticsController.js';

function createMockRes() {
  return {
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
}

async function runAnalyticsWithRecords(recordsByUser, targetUserId) {
  const origUserFindById = User.findById;
  const origAppFind = Application.find;
  const origDsaFind = DSAProblem.find;
  const origProjectFind = Project.find;

  try {
    User.findById = async (id) => ({ _id: id, domain: 'mern' });
    Application.find = async (query) => {
      assert.ok(query && query.userId, 'Application.find must filter by userId');
      return recordsByUser.get(String(query.userId)) || [];
    };
    DSAProblem.find = async () => [];
    Project.find = async () => [];

    const res = createMockRes();
    await getAnalytics(
      { user: { _id: targetUserId } },
      res,
      (err) => {
        throw err;
      }
    );
    return res;
  } finally {
    User.findById = origUserFindById;
    Application.find = origAppFind;
    DSAProblem.find = origDsaFind;
    Project.find = origProjectFind;
  }
}

test('getAnalytics handles zero applications without divide-by-zero or NaN', async () => {
  const userId = new mongoose.Types.ObjectId();
  const store = new Map([[String(userId), []]]);

  const res = await runAnalyticsWithRecords(store, userId);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.success, true);
  assert.deepEqual(res.body.data.applicationMetrics, {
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
});

test('getAnalytics excludes Saved-only applications from conversion denominators', async () => {
  const userId = new mongoose.Types.ObjectId();
  const store = new Map([
    [
      String(userId),
      [
        { status: 'Saved' },
        { status: 'Saved' },
        { status: 'Saved' },
        { status: 'Saved' },
        { status: 'Saved' },
      ],
    ],
  ]);

  const res = await runAnalyticsWithRecords(store, userId);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.data.applicationMetrics, {
    total: 5,
    saved: 5,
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
});

test('getAnalytics computes rounded rates on mixed submitted statuses without Saved or Withdrawn', async () => {
  const userId = new mongoose.Types.ObjectId();
  // Submitted non-withdrawn = 6: Applied(2) + OA(1) + Interview(1) + Selected(1) + Rejected(1)
  // interviewRate = Math.round(((1 + 1) / 6) * 100) = 33
  // selectionRate = Math.round((1 / 6) * 100) = 17
  // conversionRate = Math.round((1 / 6) * 100) = 17
  const store = new Map([
    [
      String(userId),
      [
        { status: 'Applied' },
        { status: 'Applied' },
        { status: 'Online Assessment' },
        { status: 'Interview' },
        { status: 'Selected' },
        { status: 'Rejected' },
      ],
    ],
  ]);

  const res = await runAnalyticsWithRecords(store, userId);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.data.applicationMetrics, {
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
});

test('getAnalytics excludes Saved from denominators and separates selectionRate vs conversionRate for Withdrawn', async () => {
  const userId = new mongoose.Types.ObjectId();
  // Saved(4) + Applied(2) + OA(1) + Interview(1) + Selected(1) + Rejected(1) + Withdrawn(2) = total 12
  // nonWithdrawnSubmitted = 6 -> interviewRate = round(2/6*100) = 33, selectionRate = round(1/6*100) = 17
  // allSubmitted (with Withdrawn, without Saved) = 8 -> conversionRate = round(1/8*100) = 13
  const store = new Map([
    [
      String(userId),
      [
        { status: 'Saved' },
        { status: 'Saved' },
        { status: 'Saved' },
        { status: 'Saved' },
        { status: 'Applied' },
        { status: 'Applied' },
        { status: 'Online Assessment' },
        { status: 'Interview' },
        { status: 'Selected' },
        { status: 'Rejected' },
        { status: 'Withdrawn' },
        { status: 'Withdrawn' },
      ],
    ],
  ]);

  const res = await runAnalyticsWithRecords(store, userId);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.data.applicationMetrics, {
    total: 12,
    saved: 4,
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
});

test('getAnalytics enforces user isolation across application metrics', async () => {
  const userAId = new mongoose.Types.ObjectId();
  const userBId = new mongoose.Types.ObjectId();

  const store = new Map([
    [
      String(userAId),
      [
        { status: 'Saved' },
        { status: 'Applied' },
        { status: 'Withdrawn' },
      ],
    ],
    [
      String(userBId),
      [
        { status: 'Selected' },
        { status: 'Interview' },
        { status: 'Selected' },
      ],
    ],
  ]);

  const resA = await runAnalyticsWithRecords(store, userAId);
  assert.equal(resA.statusCode, 200);
  assert.deepEqual(resA.body.data.applicationMetrics, {
    total: 3,
    saved: 1,
    applied: 1,
    onlineAssessment: 0,
    interview: 0,
    selected: 0,
    rejected: 0,
    withdrawn: 1,
    interviewRate: 0,
    selectionRate: 0,
    conversionRate: 0,
  });
});
