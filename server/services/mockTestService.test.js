import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Question from '../models/Question.js';
import QuestionProgress from '../models/QuestionProgress.js';
import TestAttempt from '../models/TestAttempt.js';
import Activity from '../models/Activity.js';
import {
  selectMockQuestions,
  selectDailyFiveQuestions,
  gradeMockAttempt,
  buildInterviewTrend,
} from './mockTestService.js';
import {
  getMockState,
  autosaveMockAnswer,
  submitMockTest,
} from '../controllers/mockController.js';
import { calculateGoalProgress } from './goalProgressService.js';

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

function makeSampleQuestions(count = 6) {
  const topics = ['JavaScript', 'React', 'Node.js', 'Express', 'MongoDB', 'REST'];
  const diffs = ['easy', 'medium', 'hard'];
  return Array.from({ length: count }, (_, i) => ({
    _id: new mongoose.Types.ObjectId(),
    key: `q-${i + 1}`,
    domain: 'mern',
    topic: topics[i % topics.length],
    difficulty: diffs[i % diffs.length],
    type: 'mcq',
    prompt: `Question ${i + 1}?`,
    options: ['Option A', 'Option B', 'Option C'],
    correctIndex: 0,
    explanation: `Explanation ${i + 1}`,
    active: true,
  }));
}

test('selectMockQuestions and selectDailyFiveQuestions return unique questions without repeats', () => {
  const pool = makeSampleQuestions(6);

  // Even when asking for 30 questions from a 6-question pool, never repeat any ID
  const selectedMock = selectMockQuestions(pool, {
    questionCount: 30,
    topics: ['JavaScript', 'React', 'Node.js'],
    difficultyMix: { easy: 0.4, medium: 0.4, hard: 0.2 },
  });

  const mockIds = selectedMock.map((q) => String(q._id));
  assert.equal(new Set(mockIds).size, mockIds.length);
  assert.equal(mockIds.length, 3);
  assert.ok(selectedMock.every((q) => ['JavaScript', 'React', 'Node.js'].includes(q.topic)));

  const dailyFive = selectDailyFiveQuestions(pool, {
    weakestTopics: [{ topic: 'MongoDB' }],
  });
  const dailyIds = dailyFive.map((q) => String(q._id));
  assert.equal(dailyFive.length, 5);
  assert.equal(new Set(dailyIds).size, 5);
  assert.ok(dailyFive.some((q) => q.topic === 'MongoDB'));
});

test('gradeMockAttempt computes standard and negative marking scores plus slowest questions', () => {
  const questions = makeSampleQuestions(4);
  const answers = [
    { questionId: questions[0]._id, selectedIndex: 0, timeSpentSeconds: 12 }, // correct (+1)
    { questionId: questions[1]._id, selectedIndex: 0, timeSpentSeconds: 45 }, // correct (+1)
    { questionId: questions[2]._id, selectedIndex: 1, timeSpentSeconds: 80, flagged: true }, // wrong (-0.25 if neg)
    { questionId: questions[3]._id, selectedIndex: null, timeSpentSeconds: 15 }, // unanswered (0)
  ];

  const standard = gradeMockAttempt(questions, answers, { negativeMarking: false });
  assert.equal(standard.correctCount, 2);
  assert.equal(standard.accuracy, 50);
  assert.equal(standard.score, 50);
  assert.equal(standard.rawScore, 2);
  assert.equal(standard.flaggedCount, 1);
  assert.equal(String(standard.slowestQuestions[0].questionId), String(questions[2]._id));
  assert.equal(standard.slowestQuestions[0].timeSpentSeconds, 80);

  const negative = gradeMockAttempt(questions, answers, {
    negativeMarking: true,
    negativePenalty: 0.25,
  });
  assert.equal(negative.correctCount, 2);
  assert.equal(negative.accuracy, 50);
  assert.equal(negative.rawScore, 1.75); // 2 - 0.25
  assert.equal(negative.score, 44); // Math.round((1.75 / 4) * 100)
});

test('deadline enforcement rejects late PATCH answer and marks expired submit using saved answers only', async () => {
  const origFindOneAttempt = TestAttempt.findOne;
  const origFindQuestions = Question.find;
  const origFindOneProgress = QuestionProgress.findOne;
  const origActivityCreate = Activity.create;

  const userId = new mongoose.Types.ObjectId();
  const questions = makeSampleQuestions(2);
  const pastDeadline = new Date(Date.now() - 60 * 1000);
  const startedAt = new Date(Date.now() - 16 * 60 * 1000);

  const savedAttemptDoc = {
    _id: new mongoose.Types.ObjectId(),
    userId,
    type: 'mock_test',
    status: 'in_progress',
    domain: 'mern',
    topic: 'Mock Test',
    config: {
      preset: 'quick_10',
      questionCount: 2,
      durationMinutes: 15,
      negativeMarking: false,
      negativePenalty: 0.25,
    },
    questionIds: questions.map((q) => q._id),
    startedAt,
    deadline: pastDeadline,
    submittedAt: null,
    answers: [
      {
        questionId: questions[0]._id,
        topic: questions[0].topic,
        selectedIndex: 0, // already autosaved correct answer
        flagged: false,
        timeSpentSeconds: 20,
      },
      {
        questionId: questions[1]._id,
        topic: questions[1].topic,
        selectedIndex: null, // unanswered before deadline
        flagged: true,
        timeSpentSeconds: 10,
      },
    ],
    async save() {
      return this;
    },
  };

  try {
    TestAttempt.findOne = async () => savedAttemptDoc;
    Question.find = () => ({ lean: async () => questions });
    QuestionProgress.findOne = async () => null;
    const origProgressSave = QuestionProgress.prototype.save;
    QuestionProgress.prototype.save = async function saveStub() {
      return this;
    };
    Activity.create = async () => ({});

    // 1. Late autosave PATCH after deadline must be rejected
    const patchReq = {
      user: { _id: userId, domain: 'mern' },
      params: { id: String(savedAttemptDoc._id) },
      body: { questionId: String(questions[1]._id), selectedIndex: 0 },
    };
    const patchRes = createMockRes();
    await autosaveMockAnswer(patchReq, patchRes, (e) => { throw e; });

    assert.equal(patchRes.statusCode, 400);
    assert.equal(patchRes.body.expired, true);

    // 2. Submitting after deadline ignores late body.answers, grades only saved answers, marks "expired"
    const submitReq = {
      user: { _id: userId, domain: 'mern' },
      params: { id: String(savedAttemptDoc._id) },
      body: {
        answers: [
          { questionId: String(questions[0]._id), selectedIndex: 0 },
          { questionId: String(questions[1]._id), selectedIndex: 0 }, // late answer must be ignored!
        ],
      },
    };
    const submitRes = createMockRes();
    await submitMockTest(submitReq, submitRes, (e) => { throw e; });

    assert.equal(submitRes.statusCode, 200);
    assert.equal(submitRes.body.data.status, 'expired');
    assert.equal(submitRes.body.data.correctCount, 1); // only Q1 counted, not late Q2
    assert.equal(submitRes.body.data.score, 50);

    QuestionProgress.prototype.save = origProgressSave;
  } finally {
    TestAttempt.findOne = origFindOneAttempt;
    Question.find = origFindQuestions;
    QuestionProgress.findOne = origFindOneProgress;
    Activity.create = origActivityCreate;
  }
});

test('getMockState resumes saved answers/flags without leaking correct answers and enforces user isolation', async () => {
  const origFindOneAttempt = TestAttempt.findOne;
  const origFindQuestions = Question.find;

  const ownerId = new mongoose.Types.ObjectId();
  const otherUserId = new mongoose.Types.ObjectId();
  const questions = makeSampleQuestions(2);
  const futureDeadline = new Date(Date.now() + 10 * 60 * 1000);

  const attemptRecord = {
    _id: new mongoose.Types.ObjectId(),
    userId: ownerId,
    type: 'mock_test',
    status: 'in_progress',
    domain: 'mern',
    config: { preset: 'quick_10', questionCount: 2, durationMinutes: 15 },
    startedAt: new Date(),
    deadline: futureDeadline,
    submittedAt: null,
    questionIds: questions.map((q) => q._id),
    answers: [
      { questionId: questions[0]._id, selectedIndex: 1, flagged: true, timeSpentSeconds: 18 },
      { questionId: questions[1]._id, selectedIndex: null, flagged: false, timeSpentSeconds: 0 },
    ],
  };

  try {
    let queriedUserId = null;
    TestAttempt.findOne = (query) => {
      queriedUserId = query.userId;
      return {
        lean: async () => (String(query.userId) === String(ownerId) ? attemptRecord : null),
      };
    };
    Question.find = () => ({ lean: async () => questions });

    // Owner resumes state
    const resOwner = createMockRes();
    await getMockState(
      { user: { _id: ownerId }, params: { id: String(attemptRecord._id) } },
      resOwner,
      (e) => { throw e; }
    );
    assert.equal(resOwner.statusCode, 200);
    assert.ok(resOwner.body.data.remainingSeconds > 0);
    assert.equal(resOwner.body.data.answers[0].selectedIndex, 1);
    assert.equal(resOwner.body.data.answers[0].flagged, true);
    assert.equal(resOwner.body.data.questions[0].correctIndex, null); // answer still hidden!

    // Other user blocked with 404
    const resOther = createMockRes();
    await getMockState(
      { user: { _id: otherUserId }, params: { id: String(attemptRecord._id) } },
      resOther,
      (e) => { throw e; }
    );
    assert.equal(String(queriedUserId), String(otherUserId));
    assert.equal(resOther.statusCode, 404);
  } finally {
    TestAttempt.findOne = origFindOneAttempt;
    Question.find = origFindQuestions;
  }
});

test('calculateGoalProgress tracks mock_tests_completed and questions_answered without double counting', () => {
  const now = new Date();
  const weekStart = new Date(now.getTime() - 2 * 86400000);
  const weekEnd = new Date(now.getTime() + 5 * 86400000);
  const q1 = new mongoose.Types.ObjectId();
  const q2 = new mongoose.Types.ObjectId();
  const q3 = new mongoose.Types.ObjectId();

  const testAttempts = [
    {
      type: 'mock_test',
      status: 'submitted',
      submittedAt: now,
      answers: [
        { questionId: q1, selectedIndex: 0, answeredAt: now },
        { questionId: q2, selectedIndex: 1, answeredAt: now },
      ],
    },
    {
      type: 'mock_test',
      status: 'in_progress',
      submittedAt: null,
      answers: [],
    },
    {
      type: 'daily_five',
      status: 'submitted',
      submittedAt: now,
      answers: [{ questionId: q3, selectedIndex: 2, answeredAt: now }],
    },
  ];

  // QuestionProgress also overlaps q1 -> should not double-count q1!
  const questionProgress = [
    { questionId: q1, attempts: 2, lastAttemptAt: now },
  ];

  const mocksDone = calculateGoalProgress(
    { metric: 'mock_tests_completed', startDate: weekStart, endDate: weekEnd },
    { testAttempts, questionProgress }
  );
  assert.equal(mocksDone, 1);

  const questionsDone = calculateGoalProgress(
    { metric: 'questions_answered', startDate: weekStart, endDate: weekEnd },
    { testAttempts, questionProgress }
  );
  assert.equal(questionsDone, 3);
});

test('buildInterviewTrend limits score trend to last 10 attempts and tracks topic delta', () => {
  const attempts = Array.from({ length: 12 }, (_, idx) => ({
    _id: `a-${idx + 1}`,
    type: 'mock_test',
    status: 'submitted',
    score: 50 + idx * 3,
    accuracy: 50 + idx * 3,
    correctCount: 5,
    totalQuestions: 10,
    submittedAt: new Date(Date.now() - (12 - idx) * 86400000),
    topicBreakdown: [
      { topic: 'React', total: 5, correct: idx >= 10 ? 4 : 2, accuracy: idx >= 10 ? 80 : 40 },
    ],
  }));

  const trend = buildInterviewTrend({ attempts, domainKey: 'mern' });
  assert.equal(trend.attemptTrend.length, 10);
  assert.equal(trend.attemptTrend[0].score, 56); // trimmed first 2 oldest

  const reactTrend = trend.topicTrend.find((t) => t.topic === 'React');
  assert.equal(reactTrend.latestAccuracy, 80);
  assert.equal(reactTrend.points.length, 10);
});

