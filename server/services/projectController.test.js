import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Project from '../models/Project.js';
import Activity from '../models/Activity.js';
import { createProjectBodySchema, updateProjectBodySchema } from '../validators/schemas.js';
import { createProject, updateProject } from '../controllers/projectController.js';
import { evaluateRuleCondition, generateSuggestions } from './suggestionEngine.js';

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

test('Zod project schemas validate optional checklist cleanly without weakening existing fields', () => {
  const validCreate = createProjectBodySchema.safeParse({
    name: 'Portfolio API',
    description: 'REST API with tests and deployment',
    checklist: ['  deployed  ', 'auth', 'tests'],
  });
  assert.equal(validCreate.success, true);
  assert.deepEqual(validCreate.data.checklist, ['deployed', 'auth', 'tests']);

  const validUpdateOmitted = updateProjectBodySchema.safeParse({
    name: 'Updated Name',
  });
  assert.equal(validUpdateOmitted.success, true);
  assert.equal(validUpdateOmitted.data.checklist, undefined);

  const validUpdateClear = updateProjectBodySchema.safeParse({
    checklist: [],
  });
  assert.equal(validUpdateClear.success, true);
  assert.deepEqual(validUpdateClear.data.checklist, []);

  // Rejects non-array, oversized items, or >20 items
  assert.equal(
    createProjectBodySchema.safeParse({
      name: 'App',
      description: 'Desc',
      checklist: 'deployed',
    }).success,
    false
  );
  assert.equal(
    createProjectBodySchema.safeParse({
      name: 'App',
      description: 'Desc',
      checklist: ['x'.repeat(81)],
    }).success,
    false
  );
  assert.equal(
    createProjectBodySchema.safeParse({
      name: 'App',
      description: 'Desc',
      checklist: Array.from({ length: 21 }, (_, i) => `item-${i}`),
    }).success,
    false
  );

  // Existing required field validation remains strict
  assert.equal(
    createProjectBodySchema.safeParse({
      name: '',
      description: 'Desc',
    }).success,
    false
  );
});

test('Project Mongoose schema defaults checklist to [] for new and legacy documents', () => {
  const userId = new mongoose.Types.ObjectId();
  const legacyDoc = new Project({
    userId,
    name: 'Legacy Project',
    description: 'Created before checklist field existed',
  });
  assert.deepEqual(Array.from(legacyDoc.checklist), []);

  const docWithChecklist = new Project({
    userId,
    name: 'Modern Project',
    description: 'Includes checklist items',
    checklist: ['deployed', 'auth'],
  });
  assert.deepEqual(Array.from(docWithChecklist.checklist), ['deployed', 'auth']);
});

test('createProject and updateProject persist, normalize, deduplicate, preserve, and clear checklist', async () => {
  const origCountDocuments = Project.countDocuments;
  const origCreate = Project.create;
  const origFindOne = Project.findOne;
  const origActivityCreate = Activity.create;

  const userId = new mongoose.Types.ObjectId();
  const storedProjects = new Map();

  try {
    Project.countDocuments = async () => storedProjects.size;
    Activity.create = async () => ({});

    Project.create = async (payload) => {
      const doc = new Project({
        _id: new mongoose.Types.ObjectId(),
        ...payload,
      });
      doc.save = async function save() {
        storedProjects.set(String(this._id), this);
        return this;
      };
      storedProjects.set(String(doc._id), doc);
      return doc;
    };

    Project.findOne = async ({ _id, userId: ownerId }) => {
      const doc = storedProjects.get(String(_id));
      if (!doc || String(doc.userId) !== String(ownerId)) return null;
      return doc;
    };

    // 1. Create with checklist (including whitespace, case differences, blanks, duplicates)
    const createRes = createMockRes();
    await createProject(
      {
        user: { _id: userId },
        body: {
          name: 'CareerTrack Clone',
          description: 'Full-stack MERN tracker',
          technologies: ['React', 'Node.js'],
          checklist: [' Deployed ', 'auth', 'deployed', '', 'Database'],
        },
      },
      createRes,
      (err) => {
        throw err;
      }
    );
    assert.equal(createRes.statusCode, 201);
    assert.deepEqual(Array.from(createRes.body.data.checklist), ['deployed', 'auth', 'database']);
    const projectId = createRes.body.data._id;

    // 2. Update with checklist omitted -> preserves existing checklist
    const omitRes = createMockRes();
    await updateProject(
      {
        params: { id: String(projectId) },
        user: { _id: userId },
        body: {
          name: 'CareerTrack v2',
        },
      },
      omitRes,
      (err) => {
        throw err;
      }
    );
    assert.equal(omitRes.statusCode, 200);
    assert.equal(omitRes.body.data.name, 'CareerTrack v2');
    assert.deepEqual(Array.from(omitRes.body.data.checklist), ['deployed', 'auth', 'database']);

    // 3. Update with new checklist items -> updates and deduplicates
    const replaceRes = createMockRes();
    await updateProject(
      {
        params: { id: String(projectId) },
        user: { _id: userId },
        body: {
          checklist: ['tests', '  TESTS ', 'auth'],
        },
      },
      replaceRes,
      (err) => {
        throw err;
      }
    );
    assert.equal(replaceRes.statusCode, 200);
    assert.deepEqual(Array.from(replaceRes.body.data.checklist), ['tests', 'auth']);

    // 4. Explicit empty array -> clears checklist
    const clearRes = createMockRes();
    await updateProject(
      {
        params: { id: String(projectId) },
        user: { _id: userId },
        body: {
          checklist: [],
        },
      },
      clearRes,
      (err) => {
        throw err;
      }
    );
    assert.equal(clearRes.statusCode, 200);
    assert.deepEqual(Array.from(clearRes.body.data.checklist), []);

    // 5. Ownership check preserved for non-owner
    const otherRes = createMockRes();
    await updateProject(
      {
        params: { id: String(projectId) },
        user: { _id: new mongoose.Types.ObjectId() },
        body: { checklist: ['deployed'] },
      },
      otherRes,
      (err) => {
        throw err;
      }
    );
    assert.equal(otherRes.statusCode, 404);
  } finally {
    Project.countDocuments = origCountDocuments;
    Project.create = origCreate;
    Project.findOne = origFindOne;
    Activity.create = origActivityCreate;
  }
});

test('suggestionEngine evaluates persisted project.checklist and safely handles projects without checklist', () => {
  // Missing checklist on In Progress project without liveUrl -> noDeployedProject is true
  assert.equal(
    evaluateRuleCondition('noDeployedProject', {
      projects: [{ name: 'Legacy App', status: 'In Progress', liveUrl: '' }],
    }),
    true
  );

  // MERN checklist 'deployed' satisfies noDeployedProject even without liveUrl or Completed status
  assert.equal(
    evaluateRuleCondition('noDeployedProject', {
      projects: [
        { name: 'MERN App', status: 'In Progress', liveUrl: '', checklist: ['deployed', 'auth'] },
      ],
    }),
    false
  );

  // Data Analyst checklist 'published link' satisfies noDeployedProject
  assert.equal(
    evaluateRuleCondition('noDeployedProject', {
      projects: [
        {
          name: 'BI Dashboard',
          status: 'In Progress',
          liveUrl: '',
          checklist: ['data cleaning', 'published link'],
        },
      ],
    }),
    false
  );

  // End-to-end generateSuggestions omits mern-no-deployed when checklist has 'deployed'
  const mernUser = {
    domain: 'mern',
    targetRole: 'MERN Developer',
    skills: [],
    githubUrl: 'https://github.com/test',
    resumeUrl: 'https://example.com/resume.pdf',
  };
  const withChecklist = generateSuggestions(
    mernUser,
    [],
    [{ name: 'API', status: 'In Progress', liveUrl: '', checklist: ['deployed'] }],
    [{ status: 'Applied' }],
    []
  );
  assert.equal(withChecklist.some((s) => s.id === 'mern-no-deployed'), false);

  const withoutChecklist = generateSuggestions(
    mernUser,
    [],
    [{ name: 'API', status: 'In Progress', liveUrl: '' }],
    [{ status: 'Applied' }],
    []
  );
  assert.equal(withoutChecklist.some((s) => s.id === 'mern-no-deployed'), true);
});
