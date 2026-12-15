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
import { resetDemoData } from '../controllers/settingsController.js';
import { DEMO_EMAIL, ANALYST_DEMO_EMAIL } from '../services/seedService.js';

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
  const models = [DSAProblem, Project, Application, WeeklyGoal, Activity, ScoreSnapshot];
  const origDelete = models.map((m) => m.deleteMany);
  const origInsert = models.map((m) => m.insertMany);

  const insertedProblems = {};
  const savedUsers = {};

  try {
    CatalogProblem.find = () => ({ lean: async () => [] });
    models.forEach((m) => {
      m.deleteMany = async () => ({ deletedCount: 0 });
      m.insertMany = async (docs) => {
        if (m === DSAProblem) {
          for (const d of docs) {
            const key = String(d.userId);
            if (!insertedProblems[key]) insertedProblems[key] = [];
            insertedProblems[key].push(d);
          }
        }
        return docs;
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
    models.forEach((m, idx) => {
      m.deleteMany = origDelete[idx];
      m.insertMany = origInsert[idx];
    });
  }
});
