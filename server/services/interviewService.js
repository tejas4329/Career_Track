import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Question from '../models/Question.js';
import QuestionProgress from '../models/QuestionProgress.js';
import TestAttempt from '../models/TestAttempt.js';
import { DOMAINS, getDomain } from '../config/domains.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const QUESTIONS_DATA_DIR = path.resolve(__dirname, '../data/questions');

const VALID_TYPES = new Set(['mcq', 'explain']);
const VALID_DIFFICULTIES = new Set(['easy', 'medium', 'hard']);
const REVISION_STATUSES = new Set(['not_started', 'practiced', 'mastered', 'needs revision']);

/**
 * Adds a number of UTC days to a base Date and normalizes to midnight UTC.
 */
function addDaysUtc(baseDate, days) {
  const d = new Date(baseDate);
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

/**
 * Validates raw question records against domain topics and MCQ index bounds.
 * Returns normalized valid entries and non-fatal warning strings.
 */
export function validateQuestionRecords(rawQuestions = [], domainsMap = DOMAINS) {
  const valid = [];
  const warnings = [];
  const seenKeys = new Set();

  for (let i = 0; i < rawQuestions.length; i += 1) {
    const item = rawQuestions[i];
    const label = item?.key || `#${i + 1}`;

    if (!item || typeof item !== 'object') {
      warnings.push(`Question ${label}: invalid object entry, skipped.`);
      continue;
    }

    const key = typeof item.key === 'string' ? item.key.trim() : '';
    const domain = typeof item.domain === 'string' ? item.domain.trim() : '';
    const topic = typeof item.topic === 'string' ? item.topic.trim() : '';
    const type = typeof item.type === 'string' ? item.type.trim() : 'mcq';
    const difficulty = typeof item.difficulty === 'string' ? item.difficulty.trim().toLowerCase() : 'medium';
    const prompt = typeof item.prompt === 'string' ? item.prompt.trim() : '';

    if (!key || !domain || !topic || !prompt) {
      warnings.push(`Question ${label}: missing required field (key, domain, topic, or prompt), skipped.`);
      continue;
    }

    if (seenKeys.has(key)) {
      warnings.push(`Question ${key}: duplicate key in dataset, skipped.`);
      continue;
    }
    seenKeys.add(key);

    const domainCfg = domainsMap[domain];
    if (!domainCfg) {
      warnings.push(`Question ${key}: unknown domain "${domain}", skipped.`);
      continue;
    }

    const validTopics = Array.isArray(domainCfg.questionTopics) ? domainCfg.questionTopics : [];
    if (!validTopics.includes(topic)) {
      warnings.push(`Question ${key}: topic "${topic}" not found in domain "${domain}" questionTopics (${validTopics.join(', ')}).`);
    }

    if (!VALID_TYPES.has(type)) {
      warnings.push(`Question ${key}: unsupported type "${type}", skipped.`);
      continue;
    }

    const options = Array.isArray(item.options) ? item.options.map((o) => String(o).trim()).filter(Boolean) : [];
    let correctIndex = null;

    if (type === 'mcq') {
      const idx = item.correctIndex;
      if (!Number.isInteger(idx) || idx < 0 || idx >= options.length) {
        warnings.push(`Question ${key}: invalid mcq correctIndex (${idx}) for ${options.length} options, skipped.`);
        continue;
      }
      correctIndex = idx;
    }

    valid.push({
      key,
      domain,
      topic,
      difficulty: VALID_DIFFICULTIES.has(difficulty) ? difficulty : 'medium',
      type,
      prompt,
      options,
      correctIndex,
      modelAnswer: typeof item.modelAnswer === 'string' ? item.modelAnswer.trim() : '',
      explanation: typeof item.explanation === 'string' ? item.explanation.trim() : '',
      tags: Array.isArray(item.tags) ? item.tags.map((t) => String(t).trim()).filter(Boolean) : [],
      active: item.active !== false,
    });
  }

  return { valid, warnings };
}

/**
 * Reads all JSON question files in server/data/questions, validates them, and
 * upserts by unique key without modifying any user progress or quiz attempts.
 */
export async function seedQuestionsFromDir(dataDir = QUESTIONS_DATA_DIR, { QuestionModel = Question } = {}) {
  if (!fs.existsSync(dataDir)) {
    return { inserted: 0, updated: 0, warnings: [`Questions directory not found: ${dataDir}`], total: 0 };
  }

  const files = fs.readdirSync(dataDir).filter((f) => f.endsWith('.json')).sort();
  const rawRecords = [];

  for (const file of files) {
    const filePath = path.join(dataDir, file);
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    if (Array.isArray(parsed)) {
      rawRecords.push(...parsed);
    }
  }

  const { valid, warnings } = validateQuestionRecords(rawRecords);
  let inserted = 0;
  let updated = 0;

  for (const doc of valid) {
    const existing = await QuestionModel.findOne({ key: doc.key }).select('_id').lean();
    await QuestionModel.updateOne(
      { key: doc.key },
      { $set: doc },
      { upsert: true }
    );
    if (existing) {
      updated += 1;
    } else {
      inserted += 1;
    }
  }

  return { inserted, updated, warnings, total: valid.length };
}

/**
 * Computes next revision status and review date.
 * Wrong answers or low confidence (1-2) always schedule "needs revision" for tomorrow.
 */
export function computeRevisionSchedule({ isCorrect, confidence, requestedStatus, now = new Date() }) {
  const hasConfidence = Number.isFinite(Number(confidence)) && Number(confidence) >= 1 && Number(confidence) <= 5;
  const confValue = hasConfidence ? Number(confidence) : null;

  if (requestedStatus === 'needs revision' || isCorrect === false || (confValue !== null && confValue <= 2)) {
    return {
      status: 'needs revision',
      nextReviewDate: addDaysUtc(now, 1),
    };
  }

  if (requestedStatus && REVISION_STATUSES.has(requestedStatus)) {
    const days = requestedStatus === 'mastered' ? 7 : requestedStatus === 'practiced' ? 3 : 1;
    return {
      status: requestedStatus,
      nextReviewDate: requestedStatus === 'not_started' ? null : addDaysUtc(now, days),
    };
  }

  if (confValue !== null && confValue >= 4) {
    return {
      status: 'mastered',
      nextReviewDate: addDaysUtc(now, 7),
    };
  }

  if (isCorrect === true || confValue === 3) {
    return {
      status: 'practiced',
      nextReviewDate: addDaysUtc(now, 3),
    };
  }

  return {
    status: 'practiced',
    nextReviewDate: addDaysUtc(now, 3),
  };
}

/**
 * Returns a client-safe question representation.
 * Hides correctIndex, modelAnswer, and explanation unless already answered or explicitly revealed.
 */
export function sanitizeQuestionForUser(question, progress = null, { forceHideAnswer = false } = {}) {
  const plain = typeof question?.toObject === 'function' ? question.toObject() : { ...question };
  const hasAnswered = Boolean(progress && (progress.attempts > 0 || progress.status !== 'not_started'));
  const showAnswer = !forceHideAnswer && hasAnswered;

  return {
    _id: plain._id,
    key: plain.key,
    domain: plain.domain,
    topic: plain.topic,
    difficulty: plain.difficulty,
    type: plain.type,
    prompt: plain.prompt,
    options: Array.isArray(plain.options) ? plain.options : [],
    tags: Array.isArray(plain.tags) ? plain.tags : [],
    answered: hasAnswered,
    correctIndex: showAnswer ? plain.correctIndex : null,
    modelAnswer: showAnswer ? plain.modelAnswer : null,
    explanation: showAnswer ? plain.explanation : null,
    progress: progress
      ? {
          status: progress.status || 'not_started',
          bookmarked: Boolean(progress.bookmarked),
          confidence: progress.confidence ?? null,
          attempts: progress.attempts || 0,
          correctCount: progress.correctCount || 0,
          lastAttemptAt: progress.lastAttemptAt || null,
          nextReviewDate: progress.nextReviewDate || null,
        }
      : {
          status: 'not_started',
          bookmarked: false,
          confidence: null,
          attempts: 0,
          correctCount: 0,
          lastAttemptAt: null,
          nextReviewDate: null,
        },
  };
}

/**
 * Grades submitted quiz answers on the server and computes per-question results
 * plus per-topic accuracy breakdown.
 */
export function gradeQuizAttempt(questions = [], submittedAnswers = []) {
  const answerMap = new Map();
  for (const ans of submittedAnswers) {
    if (ans && ans.questionId) {
      answerMap.set(String(ans.questionId), ans);
    }
  }

  const results = [];
  const topicStats = new Map();
  let correctCount = 0;

  for (const q of questions) {
    const qId = String(q._id);
    const submitted = answerMap.get(qId) || {};
    let isCorrect = false;
    let selectedIndex = null;
    let textAnswer = '';
    let selfRatedConfidence = null;

    if (q.type === 'mcq') {
      selectedIndex = Number.isInteger(Number(submitted.selectedIndex)) && submitted.selectedIndex !== null && submitted.selectedIndex !== ''
        ? Number(submitted.selectedIndex)
        : null;
      isCorrect = selectedIndex !== null && selectedIndex === q.correctIndex;
    } else {
      textAnswer = typeof submitted.textAnswer === 'string' ? submitted.textAnswer.trim() : '';
      const conf = Number(submitted.selfRatedConfidence);
      selfRatedConfidence = Number.isFinite(conf) && conf >= 1 && conf <= 5 ? conf : null;
      if (typeof submitted.understood === 'boolean') {
        isCorrect = submitted.understood;
      } else if (selfRatedConfidence !== null) {
        isCorrect = selfRatedConfidence >= 3;
      } else {
        isCorrect = textAnswer.length > 0;
      }
    }

    if (isCorrect) {
      correctCount += 1;
    }

    const topicEntry = topicStats.get(q.topic) || { topic: q.topic, total: 0, correct: 0 };
    topicEntry.total += 1;
    if (isCorrect) topicEntry.correct += 1;
    topicStats.set(q.topic, topicEntry);

    results.push({
      questionId: q._id,
      key: q.key,
      topic: q.topic,
      difficulty: q.difficulty,
      type: q.type,
      prompt: q.prompt,
      options: q.options || [],
      selectedIndex,
      correctIndex: q.correctIndex ?? null,
      textAnswer,
      modelAnswer: q.modelAnswer || '',
      explanation: q.explanation || '',
      selfRatedConfidence,
      isCorrect,
    });
  }

  const totalQuestions = questions.length;
  const score = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const topicBreakdown = Array.from(topicStats.values()).map((entry) => ({
    topic: entry.topic,
    total: entry.total,
    correct: entry.correct,
    accuracy: entry.total > 0 ? Math.round((entry.correct / entry.total) * 100) : 0,
  }));

  return {
    score,
    correctCount,
    totalQuestions,
    topicBreakdown,
    results,
  };
}

/**
 * Aggregates question bank progress and quiz attempts into topic accuracy and weakest topics.
 */
export function buildInterviewSummary({
  domainKey,
  questions = [],
  progressList = [],
  attempts = [],
}) {
  const domainCfg = getDomain(domainKey);
  const configuredTopics = Array.isArray(domainCfg.questionTopics) ? domainCfg.questionTopics : [];

  const questionById = new Map(questions.map((q) => [String(q._id), q]));
  const topicMap = new Map();

  for (const topic of configuredTopics) {
    topicMap.set(topic, {
      topic,
      questionCount: 0,
      practicedCount: 0,
      needsRevisionCount: 0,
      attempts: 0,
      correctCount: 0,
      accuracy: null,
    });
  }

  for (const q of questions) {
    if (!topicMap.has(q.topic)) {
      topicMap.set(q.topic, {
        topic: q.topic,
        questionCount: 0,
        practicedCount: 0,
        needsRevisionCount: 0,
        attempts: 0,
        correctCount: 0,
        accuracy: null,
      });
    }
    topicMap.get(q.topic).questionCount += 1;
  }

  let totalBookmarked = 0;
  let needsRevisionTotal = 0;
  let practicedTotal = 0;

  for (const p of progressList) {
    if (p.bookmarked) totalBookmarked += 1;
    if (p.status === 'needs revision') needsRevisionTotal += 1;
    if (p.attempts > 0 || (p.status && p.status !== 'not_started')) practicedTotal += 1;

    const q = questionById.get(String(p.questionId));
    if (!q) continue;
    const entry = topicMap.get(q.topic);
    if (!entry) continue;

    if (p.attempts > 0 || (p.status && p.status !== 'not_started')) {
      entry.practicedCount += 1;
    }
    if (p.status === 'needs revision') {
      entry.needsRevisionCount += 1;
    }
    entry.attempts += p.attempts || 0;
    entry.correctCount += p.correctCount || 0;
  }

  const accuracyByTopic = Array.from(topicMap.values()).map((entry) => ({
    ...entry,
    accuracy: entry.attempts > 0 ? Math.round((entry.correctCount / entry.attempts) * 100) : null,
  }));

  // Weakest topics: topics with attempts sorted by lowest accuracy first,
  // or unpracticed topics needing coverage when questions exist.
  const attemptedTopics = accuracyByTopic
    .filter((t) => t.attempts > 0)
    .sort((a, b) => (a.accuracy ?? 0) - (b.accuracy ?? 0) || b.needsRevisionCount - a.needsRevisionCount);

  const unattemptedWithQuestions = accuracyByTopic
    .filter((t) => t.attempts === 0 && t.questionCount > 0);

  const weakestTopics = [
    ...attemptedTopics.filter((t) => (t.accuracy ?? 100) < 80 || t.needsRevisionCount > 0),
    ...unattemptedWithQuestions,
  ].slice(0, 3);

  // Fallback: if all attempted topics >= 80%, still surface lowest-scoring topic
  if (weakestTopics.length === 0 && attemptedTopics.length > 0) {
    weakestTopics.push(attemptedTopics[0]);
  }

  const submittedAttempts = attempts.filter((a) => Boolean(a.submittedAt));
  const avgQuizScore = submittedAttempts.length > 0
    ? Math.round(submittedAttempts.reduce((sum, a) => sum + (a.score || 0), 0) / submittedAttempts.length)
    : null;

  return {
    domain: domainKey,
    totalQuestions: questions.length,
    practicedCount: practicedTotal,
    needsRevisionCount: needsRevisionTotal,
    bookmarkedCount: totalBookmarked,
    quizAttemptCount: submittedAttempts.length,
    averageQuizScore: avgQuizScore,
    accuracyByTopic,
    weakestTopics,
    recentAttempts: submittedAttempts.slice(0, 10).map((a) => ({
      _id: a._id,
      type: a.type || 'topic_quiz',
      status: a.status || 'submitted',
      topic: a.topic || 'All topics',
      difficulty: a.difficulty || 'all',
      score: a.score,
      accuracy: a.accuracy ?? a.score,
      correctCount: a.correctCount,
      totalQuestions: a.totalQuestions,
      timeUsedSeconds: a.timeUsedSeconds || 0,
      startedAt: a.startedAt,
      submittedAt: a.submittedAt,
      topicBreakdown: a.topicBreakdown || [],
    })),
  };
}

/**
 * Fetches domain questions, user progress, and user quiz attempts to build summary.
 */
export async function fetchUserInterviewSummary(userId, domainKey) {
  const [questions, attempts] = await Promise.all([
    Question.find({ domain: domainKey, active: true }).lean(),
    TestAttempt.find({ userId, domain: domainKey, submittedAt: { $ne: null } })
      .sort({ submittedAt: -1 })
      .limit(20)
      .lean(),
  ]);

  const questionIds = questions.map((q) => q._id);
  const progressList = questionIds.length > 0
    ? await QuestionProgress.find({ userId, questionId: { $in: questionIds } }).lean()
    : [];

  return buildInterviewSummary({ domainKey, questions, progressList, attempts });
}

