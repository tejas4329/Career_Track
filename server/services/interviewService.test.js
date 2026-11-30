import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Question from '../models/Question.js';
import QuestionProgress from '../models/QuestionProgress.js';
import TestAttempt from '../models/TestAttempt.js';
import Activity from '../models/Activity.js';
import {
  validateQuestionRecords,
  computeRevisionSchedule,
  sanitizeQuestionForUser,
  gradeQuizAttempt,
  buildInterviewSummary,
} from './interviewService.js';
import {
  getQuestions,
  startQuiz,
  submitQuiz,
} from '../controllers/interviewController.js';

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

test('validateQuestionRecords warns on invalid mcq correctIndex and invalid topic', () => {
  const { valid, warnings } = validateQuestionRecords([
    {
      key: 'ok-1',
      domain: 'mern',
      topic: 'React',
      difficulty: 'easy',
      type: 'mcq',
      prompt: 'What triggers re-render?',
      options: ['State change', 'CSS hover'],
      correctIndex: 0,
    },
    {
      key: 'bad-index',
      domain: 'mern',
      topic: 'React',
      difficulty: 'easy',
      type: 'mcq',
      prompt: 'Out of bounds',
      options: ['A', 'B'],
      correctIndex: 5,
    },
    {
      key: 'bad-topic',
      domain: 'data_analyst',
      topic: 'React',
      difficulty: 'easy',
      type: 'explain',
      prompt: 'Explain window functions',
      modelAnswer: 'OVER() calculates across partitions.',
    },
  ]);

  assert.equal(valid.length, 2); // bad-index skipped, bad-topic warned
  assert.ok(warnings.some((w) => w.includes('bad-index') && w.includes('correctIndex')));
  assert.ok(warnings.some((w) => w.includes('bad-topic') && w.includes('topic')));
});

test('sanitizeQuestionForUser hides answers until answered and always hides during active quiz', () => {
  const sampleQ = {
    _id: new mongoose.Types.ObjectId(),
    key: 'mern-js-sample-1',
    domain: 'mern',
    topic: 'JavaScript',
    difficulty: 'easy',
    type: 'mcq',
    prompt: 'What is typeof null?',
    options: ['object', 'null', 'undefined'],
    correctIndex: 0,
    modelAnswer: '',
    explanation: 'Legacy JS behavior returns object.',
  };

  const hidden = sanitizeQuestionForUser(sampleQ, null);
  assert.equal(hidden.answered, false);
  assert.equal(hidden.correctIndex, null);
  assert.equal(hidden.modelAnswer, null);
  assert.equal(hidden.explanation, null);

  const answeredProgress = { status: 'practiced', attempts: 1, correctCount: 1, bookmarked: false };
  const revealed = sanitizeQuestionForUser(sampleQ, answeredProgress);
  assert.equal(revealed.answered, true);
  assert.equal(revealed.correctIndex, 0);
  assert.equal(revealed.explanation, 'Legacy JS behavior returns object.');

  // Active quiz must hide answers even if previously answered in question bank
  const forcedHidden = sanitizeQuestionForUser(sampleQ, answeredProgress, { forceHideAnswer: true });
  assert.equal(forcedHidden.correctIndex, null);
  assert.equal(forcedHidden.explanation, null);
});

test('gradeQuizAttempt grades server-side and computes score & topic breakdown', () => {
  const q1Id = new mongoose.Types.ObjectId();
  const q2Id = new mongoose.Types.ObjectId();
  const q3Id = new mongoose.Types.ObjectId();

  const questions = [
    {
      _id: q1Id,
      key: 'q1',
      topic: 'SQL',
      difficulty: 'easy',
      type: 'mcq',
      prompt: 'SQL filter',
      options: ['WHERE', 'GROUP BY'],
      correctIndex: 0,
      explanation: 'WHERE filters rows before grouping.',
    },
    {
      _id: q2Id,
      key: 'q2',
      topic: 'SQL',
      difficulty: 'medium',
      type: 'mcq',
      prompt: 'Aggregate filter',
      options: ['WHERE', 'HAVING'],
      correctIndex: 1,
      explanation: 'HAVING filters grouped rows.',
    },
    {
      _id: q3Id,
      key: 'q3',
      topic: 'Statistics',
      difficulty: 'medium',
      type: 'explain',
      prompt: 'Define median',
      modelAnswer: 'Middle value when sorted.',
      explanation: 'Robust against outliers.',
    },
  ];

  const graded = gradeQuizAttempt(questions, [
    { questionId: String(q1Id), selectedIndex: 0 }, // correct
    { questionId: String(q2Id), selectedIndex: 0 }, // wrong
    { questionId: String(q3Id), textAnswer: 'Middle sorted value', selfRatedConfidence: 4 }, // correct
  ]);

  assert.equal(graded.correctCount, 2);
  assert.equal(graded.totalQuestions, 3);
  assert.equal(graded.score, 67);

  const sqlBreakdown = graded.topicBreakdown.find((t) => t.topic === 'SQL');
  const statsBreakdown = graded.topicBreakdown.find((t) => t.topic === 'Statistics');
  assert.equal(sqlBreakdown.correct, 1);
  assert.equal(sqlBreakdown.total, 2);
  assert.equal(sqlBreakdown.accuracy, 50);
  assert.equal(statsBreakdown.accuracy, 100);
  assert.equal(graded.results[1].correctIndex, 1);
  assert.equal(graded.results[1].isCorrect, false);
});

test('computeRevisionSchedule marks wrong answers and confidence 1-2 as needs revision tomorrow', () => {
  const now = new Date('2026-11-30T10:15:00.000Z');

  const wrongSchedule = computeRevisionSchedule({ isCorrect: false, confidence: 4, now });
  assert.equal(wrongSchedule.status, 'needs revision');
  assert.equal(wrongSchedule.nextReviewDate.toISOString(), '2026-12-01T00:00:00.000Z');

  const lowConfSchedule = computeRevisionSchedule({ isCorrect: true, confidence: 2, now });
  assert.equal(lowConfSchedule.status, 'needs revision');
  assert.equal(lowConfSchedule.nextReviewDate.toISOString(), '2026-12-01T00:00:00.000Z');

  const highConfSchedule = computeRevisionSchedule({ isCorrect: true, confidence: 5, now });
  assert.equal(highConfSchedule.status, 'mastered');
});

test('buildInterviewSummary calculates topic accuracy and weakest topics accurately', () => {
  const q1Id = new mongoose.Types.ObjectId();
  const q2Id = new mongoose.Types.ObjectId();
  const questions = [
    { _id: q1Id, topic: 'JavaScript' },
    { _id: q2Id, topic: 'React' },
  ];
  const progressList = [
    { questionId: q1Id, status: 'mastered', attempts: 4, correctCount: 4, bookmarked: true },
    { questionId: q2Id, status: 'needs revision', attempts: 4, correctCount: 1, bookmarked: false },
  ];

  const summary = buildInterviewSummary({
    domainKey: 'mern',
    questions,
    progressList,
    attempts: [],
  });

  const jsTopic = summary.accuracyByTopic.find((t) => t.topic === 'JavaScript');
  const reactTopic = summary.accuracyByTopic.find((t) => t.topic === 'React');
  assert.equal(jsTopic.accuracy, 100);
  assert.equal(reactTopic.accuracy, 25);
  assert.equal(summary.weakestTopics[0].topic, 'React');
  assert.equal(summary.needsRevisionCount, 1);
  assert.equal(summary.bookmarkedCount, 1);
});

test('controller enforces domain filtering, hidden answers before submit, and user isolation', async () => {
  const origQFind = Question.find;
  const origPFind = QuestionProgress.find;
  const origACreate = TestAttempt.create;
  const origAFindOne = TestAttempt.findOne;
  const origActivityCreate = Activity.create;

  const userA = new mongoose.Types.ObjectId();
  const userB = new mongoose.Types.ObjectId();
  const qId = new mongoose.Types.ObjectId();

  let capturedQuestionFilter = null;
  let capturedAttemptQuery = null;

  try {
    Question.find = (filter) => {
      capturedQuestionFilter = filter;
      const rows = [
        {
          _id: qId,
          key: 'da-sql-1',
          domain: 'data_analyst',
          topic: 'SQL',
          difficulty: 'easy',
          type: 'mcq',
          prompt: 'Which clause filters rows?',
          options: ['WHERE', 'ORDER BY'],
          correctIndex: 0,
          explanation: 'WHERE filters rows.',
          active: true,
        },
      ];
      return {
        sort() {
          return this;
        },
        lean: async () => rows,
      };
    };

    QuestionProgress.find = () => ({
      lean: async () => [],
    });

    // 1. Domain filtering on GET /api/questions
    const reqGet = {
      user: { _id: userA, domain: 'data_analyst' },
      query: {},
    };
    const resGet = createMockRes();
    await getQuestions(reqGet, resGet, (err) => { throw err; });

    assert.equal(capturedQuestionFilter.domain, 'data_analyst');
    assert.equal(resGet.body.data[0].correctIndex, null); // answer hidden initially

    // 2. startQuiz stores startedAt and hides answers
    let createdAttemptPayload = null;
    TestAttempt.create = async (doc) => {
      createdAttemptPayload = doc;
      return {
        _id: new mongoose.Types.ObjectId(),
        ...doc,
      };
    };

    const reqStart = {
      user: { _id: userA, domain: 'data_analyst' },
      body: { topic: 'SQL', count: 5, difficulty: 'easy' },
    };
    const resStart = createMockRes();
    await startQuiz(reqStart, resStart, (err) => { throw err; });

    assert.equal(resStart.statusCode, 201);
    assert.ok(createdAttemptPayload.startedAt instanceof Date);
    assert.equal(resStart.body.data.questions[0].correctIndex, null);

    // 3. submitQuiz scopes query strictly to req.user._id -> userB gets 404
    TestAttempt.findOne = async (query) => {
      capturedAttemptQuery = query;
      return null;
    };
    Activity.create = async () => ({});

    const reqOtherUser = {
      user: { _id: userB, domain: 'data_analyst' },
      params: { id: String(new mongoose.Types.ObjectId()) },
      body: { answers: [] },
    };
    const resOtherUser = createMockRes();
    await submitQuiz(reqOtherUser, resOtherUser, (err) => { throw err; });

    assert.equal(String(capturedAttemptQuery.userId), String(userB));
    assert.equal(resOtherUser.statusCode, 404);
  } finally {
    Question.find = origQFind;
    QuestionProgress.find = origPFind;
    TestAttempt.create = origACreate;
    TestAttempt.findOne = origAFindOne;
    Activity.create = origActivityCreate;
  }
});

