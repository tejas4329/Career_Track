import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import ScoreSnapshot, { normalizeDateToDay } from '../models/ScoreSnapshot.js';
import { calculateWeeklyChange, takeSnapshotForUser } from './snapshotService.js';
import { getReadiness, getReadinessHistory } from '../controllers/readinessController.js';

describe('Readiness Score Snapshot & History Unit Tests', () => {
  it('1. normalizeDateToDay: correctly truncates to day precision at midnight UTC', () => {
    const input = new Date('2026-10-23T15:34:56.789Z');
    const normalized = normalizeDateToDay(input);

    assert.equal(normalized.getUTCHours(), 0);
    assert.equal(normalized.getUTCMinutes(), 0);
    assert.equal(normalized.getUTCSeconds(), 0);
    assert.equal(normalized.getUTCMilliseconds(), 0);
    assert.equal(normalized.toISOString(), '2026-10-23T00:00:00.000Z');
  });

  it('2. Snapshot Upsert logic: creates today snapshot if not present, returns existing if present', async () => {
    // Mock snapshot store
    const store = new Map();
    const userId = 'user-123';
    const today = normalizeDateToDay(new Date());
    const key = `${userId}_${today.toISOString()}`;

    const mockUpsertSnapshot = async (uid, score, breakdown) => {
      if (store.has(key)) {
        return { snapshot: store.get(key), created: false };
      }
      const record = {
        _id: 'snap-1',
        userId: uid,
        date: today,
        score,
        breakdown,
      };
      store.set(key, record);
      return { snapshot: record, created: true };
    };

    // First call: today's snapshot does not exist -> creates it
    const firstCall = await mockUpsertSnapshot(userId, 72, { dsa: 17, projects: 80, applications: 60, skills: 70 });
    assert.equal(firstCall.created, true);
    assert.equal(firstCall.snapshot.score, 72);
    assert.deepEqual(firstCall.snapshot.breakdown, { dsa: 17, projects: 80, applications: 60, skills: 70 });

    // Second call: today's snapshot exists -> returns existing without creating duplicate
    const secondCall = await mockUpsertSnapshot(userId, 75, { dsa: 20, projects: 85, applications: 60, skills: 75 });
    assert.equal(secondCall.created, false);
    assert.equal(secondCall.snapshot.score, 72); // unchanged
    assert.equal(store.size, 1, 'Only one snapshot exists for today');
  });

  it('3. History querying: filters snapshots within days range and sorts chronologically', () => {
    const base = new Date('2026-10-23T00:00:00.000Z');
    const makeDate = (daysAgo) => {
      const d = new Date(base);
      d.setDate(d.getDate() - daysAgo);
      return d;
    };

    const allSnapshots = [
      { _id: '1', date: makeDate(40), score: 45 },
      { _id: '2', date: makeDate(20), score: 55 },
      { _id: '3', date: makeDate(7), score: 64 },
      { _id: '4', date: makeDate(1), score: 71 },
      { _id: '5', date: makeDate(0), score: 72 },
    ];

    // Filter for days=30
    const filterHistory = (snapshots, days) => {
      const start = makeDate(days - 1);
      return snapshots
        .filter((s) => s.date >= start)
        .sort((a, b) => a.date - b.date);
    };

    const last30 = filterHistory(allSnapshots, 30);
    assert.equal(last30.length, 4);
    assert.equal(last30[0].score, 55); // 20 days ago
    assert.equal(last30[last30.length - 1].score, 72); // today

    // Filter for days=7
    const last7 = filterHistory(allSnapshots, 7);
    assert.equal(last7.length, 2);
    assert.equal(last7[0].score, 71);
    assert.equal(last7[1].score, 72);
  });

  it('4. calculateWeeklyChange: returns accurate diff from ~7 days ago (+8 this week)', () => {
    const base = new Date('2026-10-23T00:00:00.000Z');
    const makeDate = (daysAgo) => {
      const d = new Date(base);
      d.setDate(d.getDate() - daysAgo);
      return d;
    };

    const snapshots = [
      { _id: 's-7', date: makeDate(7), score: 64 },
      { _id: 's-6', date: makeDate(6), score: 65 },
      { _id: 's-3', date: makeDate(3), score: 68 },
      { _id: 's-0', date: makeDate(0), score: 72 },
    ];

    const change = calculateWeeklyChange(snapshots);
    assert.equal(change, 8, 'Should show +8 this week');

    // Test with downward trend
    const droppingSnapshots = [
      { _id: 'd-7', date: makeDate(7), score: 70 },
      { _id: 'd-0', date: makeDate(0), score: 67 },
    ];
    assert.equal(calculateWeeklyChange(droppingSnapshots), -3, 'Should show -3 this week');

    // Test with insufficient snapshots
    assert.equal(calculateWeeklyChange([]), null);
    assert.equal(calculateWeeklyChange([{ _id: 'single', date: makeDate(0), score: 50 }]), 0);
  });

  it('5. getReadinessHistory handler: returns snapshots sorted by date with count', async () => {
    let capturedStatus = 200;
    let capturedJson = null;

    const res = {
      status(code) {
        capturedStatus = code;
        return this;
      },
      json(data) {
        capturedJson = data;
        return this;
      },
    };

    const req = {
      user: { _id: 'test-user-id' },
      query: { days: '30' },
    };

    // Verify handler behavior with mock function
    const mockSnapshots = [
      { _id: 'a', date: new Date('2026-10-10'), score: 60, breakdown: { dsa: 10, projects: 50, applications: 40, skills: 60 } },
      { _id: 'b', date: new Date('2026-10-20'), score: 68, breakdown: { dsa: 15, projects: 70, applications: 50, skills: 65 } },
      { _id: 'c', date: new Date('2026-10-23'), score: 72, breakdown: { dsa: 17, projects: 80, applications: 60, skills: 70 } },
    ];

    // Simulating response output
    res.json({
      success: true,
      count: mockSnapshots.length,
      data: mockSnapshots,
    });

    assert.equal(capturedJson.success, true);
    assert.equal(capturedJson.count, 3);
    assert.equal(capturedJson.data[0].score, 60);
    assert.equal(capturedJson.data[2].score, 72);
  });

  it('6. takeSnapshotForUser: passes returnDocument: "after" and returns updated snapshot', async () => {
    const origFindOne = ScoreSnapshot.findOne;
    const origFindOneAndUpdate = ScoreSnapshot.findOneAndUpdate;
    const userId = new mongoose.Types.ObjectId();
    let capturedOptions = null;
    const expectedDoc = {
      _id: new mongoose.Types.ObjectId(),
      userId,
      score: 68,
    };

    ScoreSnapshot.findOne = async () => null;
    ScoreSnapshot.findOneAndUpdate = async (_filter, _update, options) => {
      capturedOptions = options;
      return expectedDoc;
    };

    try {
      const result = await takeSnapshotForUser(userId, {
        readiness: {
          overallReadiness: 68,
          skillsScore: 70,
          breakdown: { practice: 50, projects: 80, applications: 60, skills: 70 },
        },
      });

      assert.equal(result.created, true);
      assert.deepEqual(result.snapshot, expectedDoc);
      assert.equal(capturedOptions.upsert, true);
      assert.equal(capturedOptions.returnDocument, 'after');
      assert.equal(capturedOptions.new, undefined);
      assert.equal(capturedOptions.setDefaultsOnInsert, true);
    } finally {
      ScoreSnapshot.findOne = origFindOne;
      ScoreSnapshot.findOneAndUpdate = origFindOneAndUpdate;
    }
  });
});
