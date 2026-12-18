import mongoose from 'mongoose';
import Question from '../models/Question.js';
import QuestionProgress from '../models/QuestionProgress.js';
import TestAttempt from '../models/TestAttempt.js';
import { getDomain } from '../config/domains.js';
import { logActivity } from '../utils/createActivity.js';
import {
  computeRevisionSchedule,
  sanitizeQuestionForUser,
  gradeQuizAttempt,
  fetchUserInterviewSummary,
} from '../services/interviewService.js';
import { buildInterviewTrend } from '../services/mockTestService.js';

/**
 * GET /api/questions?topic=&difficulty=&status=&bookmarked=
 * Lists active questions for the authenticated user's domain (or explicit domain param).
 * Hides correctIndex, modelAnswer, and explanation until the user has answered/revealed.
 */
export const getQuestions = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const domain = req.query.domain || req.user.domain || 'mern';
    const { topic, difficulty, status, bookmarked } = req.query;

    const filter = { domain, active: true };
    if (topic && topic !== 'all') filter.topic = topic;
    if (difficulty && difficulty !== 'all') filter.difficulty = difficulty;

    const questions = await Question.find(filter).sort({ topic: 1, difficulty: 1, key: 1 }).lean();
    const questionIds = questions.map((q) => q._id);

    const progressDocs = questionIds.length > 0
      ? await QuestionProgress.find({ userId, questionId: { $in: questionIds } }).lean()
      : [];
    const progressMap = new Map(progressDocs.map((p) => [String(p.questionId), p]));

    let sanitized = questions.map((q) =>
      sanitizeQuestionForUser(q, progressMap.get(String(q._id)) || null)
    );

    if (status && status !== 'all') {
      sanitized = sanitized.filter((q) => q.progress.status === status);
    }

    if (bookmarked === 'true' || bookmarked === true) {
      sanitized = sanitized.filter((q) => q.progress.bookmarked === true);
    }

    const domainCfg = getDomain(domain);
    res.json({
      success: true,
      data: sanitized,
      meta: {
        domain,
        topics: domainCfg.questionTopics || [],
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/questions/:id/progress
 * Updates bookmark, confidence, status ("needs revision"), or grades/reveals a Question Bank attempt.
 */
export const updateQuestionProgress = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid question ID.' });
    }

    const question = await Question.findById(id).lean();
    if (!question || !question.active) {
      return res.status(404).json({ success: false, message: 'Question not found.' });
    }

    const { bookmarked, confidence, status, selectedIndex, understood, reveal } = req.body || {};

    let progress = await QuestionProgress.findOne({ userId, questionId: question._id });
    if (!progress) {
      progress = new QuestionProgress({ userId, questionId: question._id });
    }

    if (typeof bookmarked === 'boolean') {
      progress.bookmarked = bookmarked;
    }

    let isCorrect = null;
    const isAnsweringMcq =
      question.type === 'mcq' &&
      selectedIndex !== undefined &&
      selectedIndex !== null &&
      selectedIndex !== '';
    const isAnsweringExplain = question.type === 'explain' && typeof understood === 'boolean';
    const isRevealing = reveal === true;

    const now = new Date();

    if (isAnsweringMcq) {
      const idx = Number(selectedIndex);
      isCorrect = Number.isInteger(idx) && idx === question.correctIndex;
      progress.attempts += 1;
      if (isCorrect) progress.correctCount += 1;
      progress.lastAttemptAt = now;
    } else if (isAnsweringExplain) {
      isCorrect = understood;
      progress.attempts += 1;
      if (isCorrect) progress.correctCount += 1;
      progress.lastAttemptAt = now;
    } else if (isRevealing) {
      if (progress.attempts === 0) {
        progress.attempts = 1;
        progress.lastAttemptAt = now;
        if (progress.status === 'not_started') {
          progress.status = 'practiced';
        }
      }
    }

    if (confidence !== undefined && confidence !== null) {
      const conf = Number(confidence);
      if (!Number.isInteger(conf) || conf < 1 || conf > 5) {
        return res.status(400).json({ success: false, message: 'Confidence must be an integer between 1 and 5.' });
      }
      progress.confidence = conf;
    }

    if (isAnsweringMcq || isAnsweringExplain || confidence !== undefined || status !== undefined) {
      const schedule = computeRevisionSchedule({
        isCorrect,
        confidence: confidence !== undefined ? Number(confidence) : progress.confidence,
        requestedStatus: status,
        now,
      });
      progress.status = schedule.status;
      progress.nextReviewDate = schedule.nextReviewDate;
    }

    await progress.save();

    res.json({
      success: true,
      data: sanitizeQuestionForUser(question, progress.toObject()),
      lastCheck: isAnsweringMcq || isAnsweringExplain ? { isCorrect } : null,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/quizzes
 * Starts a timed topic quiz attempt for the authenticated user and returns questions without answers.
 */
export const startQuiz = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const domain = req.user.domain || 'mern';
    const { topic = 'all', count = 5, difficulty = 'all' } = req.body || {};

    const limit = Math.min(Math.max(Number(count) || 5, 1), 25);

    const filter = { domain, active: true };
    if (topic && topic !== 'all') filter.topic = topic;
    if (difficulty && difficulty !== 'all') filter.difficulty = difficulty;

    const candidates = await Question.find(filter).lean();
    if (candidates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No questions match the selected topic and difficulty filters.',
      });
    }

    // Prioritize needs-revision & less-attempted questions with light shuffle
    const progressDocs = await QuestionProgress.find({
      userId,
      questionId: { $in: candidates.map((q) => q._id) },
    }).lean();
    const progressMap = new Map(progressDocs.map((p) => [String(p.questionId), p]));

    const weighted = candidates.map((q) => {
      const p = progressMap.get(String(q._id));
      let priority = 1;
      if (!p || p.attempts === 0) priority = 2;
      if (p?.status === 'needs revision') priority = 3;
      return { q, sortKey: priority + Math.random() };
    });

    weighted.sort((a, b) => b.sortKey - a.sortKey);
    const selected = weighted.slice(0, limit).map((item) => item.q);

    const attempt = await TestAttempt.create({
      userId,
      type: 'topic_quiz',
      domain,
      topic: topic && topic !== 'all' ? topic : 'All topics',
      difficulty: difficulty && difficulty !== 'all' ? difficulty : 'all',
      questionIds: selected.map((q) => q._id),
      totalQuestions: selected.length,
      startedAt: new Date(),
    });

    res.status(201).json({
      success: true,
      data: {
        attemptId: attempt._id,
        domain,
        topic: attempt.topic,
        difficulty: attempt.difficulty,
        startedAt: attempt.startedAt,
        questions: selected.map((q) =>
          sanitizeQuestionForUser(q, progressMap.get(String(q._id)) || null, { forceHideAnswer: true })
        ),
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/quizzes/:id/submit
 * Grades a started quiz on the server, updates QuestionProgress & revision schedule,
 * saves TestAttempt, and logs user activity.
 */
export const submitQuiz = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { id } = req.params;
    const { answers = [] } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid quiz attempt ID.' });
    }

    const attempt = await TestAttempt.findOne({ _id: id, userId });
    if (!attempt) {
      return res.status(404).json({ success: false, message: 'Quiz attempt not found.' });
    }

    if (attempt.submittedAt) {
      return res.status(400).json({ success: false, message: 'This quiz attempt has already been submitted.' });
    }

    const questions = await Question.find({ _id: { $in: attempt.questionIds } }).lean();
    const byId = new Map(questions.map((q) => [String(q._id), q]));
    const orderedQuestions = attempt.questionIds
      .map((qId) => byId.get(String(qId)))
      .filter(Boolean);

    const graded = gradeQuizAttempt(orderedQuestions, answers);
    const now = new Date();

    attempt.answers = graded.results.map((r) => ({
      questionId: r.questionId,
      selectedIndex: r.selectedIndex,
      textAnswer: r.textAnswer,
      selfRatedConfidence: r.selfRatedConfidence,
      isCorrect: r.isCorrect,
    }));
    attempt.status = 'submitted';
    attempt.score = graded.score;
    attempt.accuracy = graded.score;
    attempt.correctCount = graded.correctCount;
    attempt.totalQuestions = graded.totalQuestions;
    attempt.topicBreakdown = graded.topicBreakdown;
    attempt.submittedAt = now;
    await attempt.save();

    // Batch-load existing progress records, then update & save in parallel
    const resultQuestionIds = graded.results.map((r) => r.questionId);
    const existingProgressDocs = await QuestionProgress.find({
      userId,
      questionId: { $in: resultQuestionIds },
    });
    const progressByQuestionId = new Map(
      existingProgressDocs.map((doc) => [String(doc.questionId), doc])
    );

    await Promise.all(
      graded.results.map((r) => {
        let progress = progressByQuestionId.get(String(r.questionId));
        if (!progress) {
          progress = new QuestionProgress({ userId, questionId: r.questionId });
        }
        progress.attempts += 1;
        if (r.isCorrect) progress.correctCount += 1;
        progress.lastAttemptAt = now;

        if (r.selfRatedConfidence !== null) {
          progress.confidence = r.selfRatedConfidence;
        }

        const schedule = computeRevisionSchedule({
          isCorrect: r.isCorrect,
          confidence: r.selfRatedConfidence ?? progress.confidence,
          now,
        });
        progress.status = schedule.status;
        progress.nextReviewDate = schedule.nextReviewDate;
        return progress.save();
      })
    );

    await logActivity(
      userId,
      'quiz',
      'completed',
      `Completed ${attempt.topic} quiz (${graded.score}% • ${graded.correctCount}/${graded.totalQuestions})`
    );

    res.json({
      success: true,
      data: {
        attemptId: attempt._id,
        domain: attempt.domain,
        topic: attempt.topic,
        difficulty: attempt.difficulty,
        startedAt: attempt.startedAt,
        submittedAt: attempt.submittedAt,
        score: graded.score,
        correctCount: graded.correctCount,
        totalQuestions: graded.totalQuestions,
        topicBreakdown: graded.topicBreakdown,
        results: graded.results,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/interview/summary
 * Returns topic accuracy, recent quiz attempts, and weakest topics for the user's domain.
 */
export const getInterviewSummary = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const domain = req.user.domain || 'mern';
    const summary = await fetchUserInterviewSummary(userId, domain);
    res.json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/interview/trend
 * Returns score trend over the last 10 attempts and topic accuracy progression over time.
 */
export const getInterviewTrend = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const domain = req.user.domain || 'mern';
    const attempts = await TestAttempt.find({
      userId,
      domain,
      submittedAt: { $ne: null },
    })
      .sort({ submittedAt: -1 })
      .limit(25)
      .lean();

    const trend = buildInterviewTrend({ attempts, domainKey: domain });
    res.json({ success: true, data: trend });
  } catch (err) {
    next(err);
  }
};

