import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import User from '../models/User.js';
import DSAProblem from '../models/DSAProblem.js';
import Project from '../models/Project.js';
import Application from '../models/Application.js';
import WeeklyGoal from '../models/WeeklyGoal.js';
import Activity from '../models/Activity.js';
import ScoreSnapshot from '../models/ScoreSnapshot.js';
import CatalogProblem from '../models/CatalogProblem.js';
import Resume from '../models/Resume.js';
import ResumeAnalysis from '../models/ResumeAnalysis.js';
import { resetDemoData, updateSettings } from '../controllers/settingsController.js';
import { DEMO_EMAIL, ANALYST_DEMO_EMAIL } from '../services/seedService.js';
import jwt from 'jsonwebtoken';

function createMockRes() {
  const res = {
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
  return res;
}

test('resetDemoData rejects normal user with 403 and routes MERN/Analyst demo users to their respective seeders', async () => {
  const origUserFindById = User.findById;
  const origCatalogFind = CatalogProblem.find;
  const origResumeUpdateOne = Resume.updateOne;
  const models = [DSAProblem, Project, Application, WeeklyGoal, Activity, ScoreSnapshot, Resume, ResumeAnalysis];
  const origDelete = models.map((m) => m.deleteMany);
  const origInsert = models.map((m) => m.insertMany);

  const insertedProblems = {};
  const insertedResumes = {};
  const savedUsers = {};

  try {
    CatalogProblem.find = () => ({ lean: async () => [] });
    Resume.updateOne = async () => ({ modifiedCount: 1 });
    models.forEach((m) => {
      m.deleteMany = async () => ({ deletedCount: 0 });
      m.insertMany = async (docs) => {
        const docsWithIds = docs.map((d) => ({
          _id: d._id || new mongoose.Types.ObjectId(),
          ...d,
        }));
        if (m === DSAProblem) {
          for (const d of docsWithIds) {
            const key = String(d.userId);
            if (!insertedProblems[key]) insertedProblems[key] = [];
            insertedProblems[key].push(d);
          }
        }
        if (m === Resume) {
          for (const d of docsWithIds) {
            const key = String(d.userId);
            if (!insertedResumes[key]) insertedResumes[key] = [];
            insertedResumes[key].push(d);
          }
        }
        return docsWithIds;
      };
    });

    User.findById = async (id) => {
      const key = String(id);
      if (!savedUsers[key]) {
        savedUsers[key] = {
          _id: id,
          save: async function save() {
            return this;
          },
        };
      }
      return savedUsers[key];
    };

    // 1. Normal registered user -> 403 Forbidden
    const normalId = new mongoose.Types.ObjectId();
    const resNormal = createMockRes();
    await resetDemoData(
      { user: { _id: normalId, email: 'alice@example.com' } },
      resNormal,
      (err) => { throw err; }
    );
    assert.equal(resNormal.statusCode, 403);
    assert.equal(resNormal.body.success, false);
    assert.equal(savedUsers[String(normalId)], undefined);

    // 2. MERN demo account -> seedUserData()
    const demoId = new mongoose.Types.ObjectId();
    const resMern = createMockRes();
    await resetDemoData(
      { user: { _id: demoId, email: DEMO_EMAIL } },
      resMern,
      (err) => { throw err; }
    );
    assert.equal(resMern.statusCode, 200);
    assert.equal(resMern.body.success, true);
    assert.equal(savedUsers[String(demoId)].domain, 'mern');
    assert.equal(savedUsers[String(demoId)].targetRole, 'MERN Developer');
    assert.ok(
      insertedProblems[String(demoId)].some((p) => p.problemName === 'Two Sum'),
      'Expected MERN demo problems from seedUserData'
    );
    assert.equal(insertedResumes[String(demoId)].length, 4);

    // 3. Analyst demo account -> seedAnalystData()
    const analystId = new mongoose.Types.ObjectId();
    const resAnalyst = createMockRes();
    await resetDemoData(
      { user: { _id: analystId, email: ANALYST_DEMO_EMAIL } },
      resAnalyst,
      (err) => { throw err; }
    );
    assert.equal(resAnalyst.statusCode, 200);
    assert.equal(resAnalyst.body.success, true);
    assert.equal(savedUsers[String(analystId)].domain, 'data_analyst');
    assert.equal(savedUsers[String(analystId)].targetRole, 'Data Analyst');
    assert.ok(
      insertedProblems[String(analystId)].some(
        (p) => p.problemName === 'Department Top Three Salaries' && p.type === 'sql'
      ),
      'Expected Analyst SQL problems from seedAnalystData'
    );
    assert.equal(
      insertedProblems[String(analystId)].some((p) => p.problemName === 'Two Sum'),
      false
    );
  } finally {
    User.findById = origUserFindById;
    CatalogProblem.find = origCatalogFind;
    Resume.updateOne = origResumeUpdateOne;
    models.forEach((m, idx) => {
      m.deleteMany = origDelete[idx];
      m.insertMany = origInsert[idx];
    });
  }
});

test('updateSettings requires currentPassword for email change, enforces duplicate/demo rules, bumps tokenVersion, and allows name-only updates', async () => {
  const origFindById = User.findById;
  const origFindOne = User.findOne;
  const origJwtSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'unit-test-secret-at-least-32-chars!!';

  const createSettingsRes = () => ({
    statusCode: 200,
    body: null,
    cookies: [],
    status(code) {
      this.statusCode = code;
      return this;
    },
    cookie(name, val, options) {
      this.cookies.push({ name, val, options });
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  });

  const userId = new mongoose.Types.ObjectId();
  let saveCalls = 0;
  const mockUser = {
    _id: userId,
    name: 'Alice Dev',
    email: 'alice@example.com',
    domain: 'mern',
    targetRole: 'MERN Developer',
    tokenVersion: 0,
    async matchPassword(candidate) {
      return candidate === 'CorrectPass123!';
    },
    async save() {
      saveCalls += 1;
      return this;
    },
  };

  let duplicateMatch = null;
  User.findById = async (id) => (String(id) === String(userId) ? mockUser : null);
  User.findOne = (query) => ({
    lean: async () => (duplicateMatch && query.email === duplicateMatch ? { _id: new mongoose.Types.ObjectId() } : null),
  });

  try {
    // 1. Missing currentPassword on email change -> 400, email untouched
    {
      const res = createSettingsRes();
      await updateSettings(
        { user: { _id: userId }, body: { email: 'alice-new@example.com' } },
        res,
        (err) => { throw err; }
      );
      assert.equal(res.statusCode, 400);
      assert.equal(res.body.success, false);
      assert.equal(mockUser.email, 'alice@example.com');
      assert.equal(mockUser.tokenVersion, 0);
      assert.equal(saveCalls, 0);
    }

    // 2. Incorrect currentPassword on email change -> 400, email untouched
    {
      const res = createSettingsRes();
      await updateSettings(
        { user: { _id: userId }, body: { email: 'alice-new@example.com', currentPassword: 'WrongPassword!' } },
        res,
        (err) => { throw err; }
      );
      assert.equal(res.statusCode, 400);
      assert.equal(res.body.success, false);
      assert.equal(mockUser.email, 'alice@example.com');
      assert.equal(mockUser.tokenVersion, 0);
      assert.equal(saveCalls, 0);
    }

    // 3. Duplicate email with correct currentPassword -> 409, email untouched
    {
      duplicateMatch = 'taken@example.com';
      const res = createSettingsRes();
      await updateSettings(
        { user: { _id: userId }, body: { email: 'TAKEN@example.com', currentPassword: 'CorrectPass123!' } },
        res,
        (err) => { throw err; }
      );
      assert.equal(res.statusCode, 409);
      assert.equal(res.body.success, false);
      assert.equal(mockUser.email, 'alice@example.com');
      assert.equal(mockUser.tokenVersion, 0);
      assert.equal(saveCalls, 0);
      duplicateMatch = null;
    }

    // 4. Name-only update does NOT require currentPassword and does NOT bump tokenVersion
    {
      const res = createSettingsRes();
      await updateSettings(
        { user: { _id: userId }, body: { name: 'Alice Renamed' } },
        res,
        (err) => { throw err; }
      );
      assert.equal(res.statusCode, 200);
      assert.equal(res.body.data.name, 'Alice Renamed');
      assert.equal(res.body.data.token, undefined);
      assert.equal(res.cookies.length, 0);
      assert.equal(mockUser.tokenVersion, 0);
      assert.equal(saveCalls, 1);
    }

    // 5. Email change with correct currentPassword normalizes email, bumps tokenVersion, rotates JWT & cookie
    {
      const res = createSettingsRes();
      await updateSettings(
        {
          user: { _id: userId },
          body: { email: '  Alice.Updated@Example.com ', currentPassword: 'CorrectPass123!' },
        },
        res,
        (err) => { throw err; }
      );
      assert.equal(res.statusCode, 200);
      assert.equal(mockUser.email, 'alice.updated@example.com');
      assert.equal(res.body.data.email, 'alice.updated@example.com');
      assert.equal(mockUser.tokenVersion, 1);
      assert.ok(res.body.data.token);
      assert.equal(jwt.verify(res.body.data.token, process.env.JWT_SECRET).tokenVersion, 1);
      assert.equal(res.cookies.length, 1);
      assert.equal(res.cookies[0].name, 'token');
      assert.equal(saveCalls, 2);
    }

    // 6. Demo account email change blocked with 403 even if currentPassword supplied
    {
      mockUser.email = DEMO_EMAIL;
      const res = createSettingsRes();
      await updateSettings(
        {
          user: { _id: userId },
          body: { email: 'hijack@example.com', currentPassword: 'CorrectPass123!' },
        },
        res,
        (err) => { throw err; }
      );
      assert.equal(res.statusCode, 403);
      assert.equal(mockUser.email, DEMO_EMAIL);
    }
  } finally {
    User.findById = origFindById;
    User.findOne = origFindOne;
    if (origJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = origJwtSecret;
  }
});
