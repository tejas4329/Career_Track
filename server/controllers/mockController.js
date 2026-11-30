import mongoose from 'mongoose';
import Question from '../models/Question.js';
import QuestionProgress from '../models/QuestionProgress.js';
import TestAttempt from '../models/TestAttempt.js';
import { logActivity } from '../utils/createActivity.js';
import { sanitizeQuestionForUser, fetchUserInterviewSummary } from '../services/interviewService.js';
import {
  MOCK_PRESETS,
  resolveMockConfig,
  selectMockQuestions,
  selectDailyFiveQuestions,
  computeRemainingSeconds,
  gradeMockAttempt,
  buildRevisionUpdateForResult,
} from '../services/mockTestService.js';

function formatStatePayload(attempt, orderedQuestions) {
  const hideAnswers = attempt.status === 'in_progress';
  const remainingSeconds = attempt.deadline
    ? computeRemainingSeconds(attempt.deadline)
    : 0;

  return {
    attemptId: attempt._id,
    type: attempt.type,
    domain: attempt.domain,
    status: attempt.status,
    config: attempt.config,
    startedAt: attempt.startedAt,
    deadline: attempt.deadline,
    submittedAt: attempt.submittedAt,
    remainingSeconds,
    isExpired: attempt.status === 'expired' || (attempt.deadline ? remainingSeconds <= 0 : false),
    questions: orderedQuestions.map((q) =>
      sanitizeQuestionForUser(q, null, { forceHideAnswer: hideAnswers })
    ),
    answers: (attempt.answers || []).map((a) => ({
      questionId: a.questionId,
      topic: a.topic || '',
      selectedIndex: a.selectedIndex ?? null,
      textAnswer: a.textAnswer || '',
      selfRatedConfidence: a.selfRatedConfidence ?? null,
      flagged: Boolean(a.flagged),
      timeSpentSeconds: a.timeSpentSeconds || 0,
      answeredAt: a.answeredAt || null,
    })),
  };
}

/**
 * POST /api/mocks
 * Creates a timed mock test attempt with server-computed deadline and strips answers.
 */
export const startMockTest = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const domain = req.user.domain || 'mern';
    const config = resolveMockConfig(req.body || {}, domain);

    const candidates = await Question.find({ domain, active: true }).lean();
    const selected = selectMockQuestions(candidates, config);

    if (selected.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No questions available for the selected domain topics.',
      });
    }

    const startedAt = new Date();
    const deadline = new Date(startedAt.getTime() + config.durationMinutes * 60 * 1000);
    const topicLabel = config.sourceLabel
      ? config.sourceLabel
      : config.topics.length === 1
      ? config.topics[0]
      : 'Mock Test';

    const initialAnswers = selected.map((q) => ({
      questionId: q._id,
      topic: q.topic,
      selectedIndex: null,
      textAnswer: '',
      selfRatedConfidence: null,
      flagged: false,
      timeSpentSeconds: 0,
      answeredAt: null,
    }));

    const attempt = await TestAttempt.create({
      userId,
      type: 'mock_test',
      status: 'in_progress',
      config: {
        ...config,
        questionCount: selected.length,
      },
      domain,
      topic: topicLabel,
      difficulty: 'mixed',
      questionIds: selected.map((q) => q._id),
      startedAt,
      deadline,
      answers: initialAnswers,
      totalQuestions: selected.length,
    });

    res.status(201).json({
      success: true,
      presets: MOCK_PRESETS,
      data: formatStatePayload(attempt, selected),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/mocks/daily-five
 * Starts a quick 5-question practice mock focusing on the user's weakest topics.
 */
export const startDailyFive = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const domain = req.user.domain || 'mern';

    const [candidates, summary] = await Promise.all([
      Question.find({ domain, active: true }).lean(),
      fetchUserInterviewSummary(userId, domain),
    ]);

    const questionIds = candidates.map((q) => q._id);
    const progressList = questionIds.length > 0
      ? await QuestionProgress.find({ userId, questionId: { $in: questionIds } }).lean()
      : [];

    const selected = selectDailyFiveQuestions(candidates, {
      weakestTopics: summary.weakestTopics || [],
      progressList,
    });

    if (selected.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No questions available in your domain yet.',
      });
    }

    const startedAt = new Date();
    const durationMinutes = 10;
    const deadline = new Date(startedAt.getTime() + durationMinutes * 60 * 1000);
    const topicsCovered = Array.from(new Set(selected.map((q) => q.topic)));

    const initialAnswers = selected.map((q) => ({
      questionId: q._id,
      topic: q.topic,
      selectedIndex: null,
      textAnswer: '',
      selfRatedConfidence: null,
      flagged: false,
      timeSpentSeconds: 0,
      answeredAt: null,
    }));

    const attempt = await TestAttempt.create({
      userId,
      type: 'daily_five',
      status: 'in_progress',
      config: {
        preset: 'daily_five',
        questionCount: selected.length,
        durationMinutes,
        topics: topicsCovered,
        difficultyMix: { easy: 0.3, medium: 0.5, hard: 0.2 },
        negativeMarking: false,
        negativePenalty: 0.25,
        sourceLabel: 'Daily 5',
      },
      domain,
      topic: 'Daily 5',
      difficulty: 'mixed',
      questionIds: selected.map((q) => q._id),
      startedAt,
      deadline,
      answers: initialAnswers,
      totalQuestions: selected.length,
    });

    res.status(201).json({
      success: true,
      data: formatStatePayload(attempt, selected),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/mocks/:id/state
 * Resumes an in-progress (or fetches a completed) mock test with saved answers & remaining time.
 */
export const getMockState = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid mock test ID.' });
    }

    const attempt = await TestAttempt.findOne({ _id: id, userId }).lean();
    if (!attempt) {
      return res.status(404).json({ success: false, message: 'Mock test not found.' });
    }

    const questions = await Question.find({ _id: { $in: attempt.questionIds } }).lean();
    const byId = new Map(questions.map((q) => [String(q._id), q]));
    const orderedQuestions = attempt.questionIds
      .map((qId) => byId.get(String(qId)))
      .filter(Boolean);

    res.json({
      success: true,
      data: formatStatePayload(attempt, orderedQuestions),
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/mocks/:id/answer
 * Autosaves a single question answer, flag, or timeSpentSeconds. Rejects updates after deadline.
 */
export const autosaveMockAnswer = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { id } = req.params;
    const {
      questionId,
      selectedIndex,
      textAnswer,
      selfRatedConfidence,
      flagged,
      timeSpentSeconds,
    } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid mock test ID.' });
    }

    const attempt = await TestAttempt.findOne({ _id: id, userId });
    if (!attempt) {
      return res.status(404).json({ success: false, message: 'Mock test not found.' });
    }

    if (attempt.status !== 'in_progress' || attempt.submittedAt) {
      return res.status(400).json({
        success: false,
        message: 'Mock test has already been submitted.',
      });
    }

    const now = new Date();
    if (attempt.deadline && now.getTime() > new Date(attempt.deadline).getTime()) {
      return res.status(400).json({
        success: false,
        expired: true,
        message: 'Mock test deadline has passed. Changes are locked; submit to view results.',
      });
    }

    if (!questionId || !attempt.questionIds.some((qId) => String(qId) === String(questionId))) {
      return res.status(400).json({
        success: false,
        message: 'Question does not belong to this mock test.',
      });
    }

    let entry = attempt.answers.find((a) => String(a.questionId) === String(questionId));
    if (!entry) {
      attempt.answers.push({ questionId });
      entry = attempt.answers[attempt.answers.length - 1];
    }

    let touchedAnswer = false;
    if (selectedIndex !== undefined) {
      entry.selectedIndex =
        selectedIndex === null || selectedIndex === '' ? null : Number(selectedIndex);
      touchedAnswer = true;
    }
    if (textAnswer !== undefined) {
      entry.textAnswer = String(textAnswer);
      touchedAnswer = true;
    }
    if (selfRatedConfidence !== undefined) {
      const conf = Number(selfRatedConfidence);
      entry.selfRatedConfidence =
        selfRatedConfidence === null || selfRatedConfidence === ''
          ? null
          : Number.isFinite(conf) && conf >= 1 && conf <= 5
          ? conf
          : entry.selfRatedConfidence;
      touchedAnswer = true;
    }
    if (touchedAnswer) {
      entry.answeredAt = now;
    }
    if (typeof flagged === 'boolean') {
      entry.flagged = flagged;
    }
    if (Number.isFinite(Number(timeSpentSeconds)) && Number(timeSpentSeconds) >= 0) {
      entry.timeSpentSeconds = Math.round(Number(timeSpentSeconds));
    }

    await attempt.save();

    res.json({
      success: true,
      data: {
        questionId: entry.questionId,
        answer: entry,
        remainingSeconds: computeRemainingSeconds(attempt.deadline, now),
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/mocks/:id/submit
 * Grades mock test on server. If deadline passed, grades only saved answers and sets status "expired".
 */
export const submitMockTest = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid mock test ID.' });
    }

    const attempt = await TestAttempt.findOne({ _id: id, userId });
    if (!attempt) {
      return res.status(404).json({ success: false, message: 'Mock test not found.' });
    }

    const questions = await Question.find({ _id: { $in: attempt.questionIds } }).lean();
    const byId = new Map(questions.map((q) => [String(q._id), q]));
    const orderedQuestions = attempt.questionIds
      .map((qId) => byId.get(String(qId)))
      .filter(Boolean);

    if (attempt.submittedAt && attempt.status !== 'in_progress') {
      const existingGraded = gradeMockAttempt(
        orderedQuestions,
        attempt.answers || [],
        attempt.config || {},
        {
          startedAt: attempt.startedAt,
          submittedAt: attempt.submittedAt,
          hasPassedDeadline: attempt.status === 'expired',
        }
      );
      return res.json({
        success: true,
        alreadySubmitted: true,
        data: {
          attemptId: attempt._id,
          type: attempt.type,
          status: attempt.status,
          domain: attempt.domain,
          config: attempt.config,
          startedAt: attempt.startedAt,
          deadline: attempt.deadline,
          submittedAt: attempt.submittedAt,
          ...existingGraded,
        },
      });
    }

    const now = new Date();
    const hasPassedDeadline = Boolean(
      attempt.deadline && now.getTime() > new Date(attempt.deadline).getTime()
    );

    // Only merge client-submitted answers if submitted within deadline;
    // after deadline, grade strictly what was already autosaved before expiry.
    if (!hasPassedDeadline && Array.isArray(req.body?.answers)) {
      for (const incoming of req.body.answers) {
        if (!incoming?.questionId) continue;
        const entry = attempt.answers.find(
          (a) => String(a.questionId) === String(incoming.questionId)
        );
        if (!entry) continue;
        if (incoming.selectedIndex !== undefined) {
          entry.selectedIndex =
            incoming.selectedIndex === null || incoming.selectedIndex === ''
              ? null
              : Number(incoming.selectedIndex);
        }
        if (incoming.textAnswer !== undefined) {
          entry.textAnswer = String(incoming.textAnswer);
        }
        if (incoming.selfRatedConfidence !== undefined) {
          entry.selfRatedConfidence = incoming.selfRatedConfidence;
        }
        if (typeof incoming.flagged === 'boolean') {
          entry.flagged = incoming.flagged;
        }
        if (Number.isFinite(Number(incoming.timeSpentSeconds))) {
          entry.timeSpentSeconds = Math.max(0, Math.round(Number(incoming.timeSpentSeconds)));
        }
        if (!entry.answeredAt && (entry.selectedIndex !== null || entry.textAnswer)) {
          entry.answeredAt = now;
        }
      }
    }

    const graded = gradeMockAttempt(
      orderedQuestions,
      attempt.answers || [],
      attempt.config || {},
      {
        startedAt: attempt.startedAt,
        submittedAt: now,
        hasPassedDeadline,
      }
    );

    attempt.status = hasPassedDeadline ? 'expired' : 'submitted';
    attempt.submittedAt = now;
    attempt.score = graded.score;
    attempt.accuracy = graded.accuracy;
    attempt.rawScore = graded.rawScore;
    attempt.maxScore = graded.maxScore;
    attempt.correctCount = graded.correctCount;
    attempt.totalQuestions = graded.totalQuestions;
    attempt.timeUsedSeconds = graded.timeUsedSeconds;
    attempt.topicBreakdown = graded.topicBreakdown;
    attempt.answers = graded.results.map((r) => ({
      questionId: r.questionId,
      topic: r.topic,
      selectedIndex: r.selectedIndex,
      textAnswer: r.textAnswer,
      selfRatedConfidence: r.selfRatedConfidence,
      isCorrect: r.isCorrect,
      flagged: r.flagged,
      timeSpentSeconds: r.timeSpentSeconds,
      answeredAt: r.answeredAt,
    }));

    await attempt.save();

    // Feed wrong answers & attempted items into QuestionProgress / revision queue
    for (const r of graded.results) {
      if (!r.isAttempted && !hasPassedDeadline) {
        // Unanswered questions in a mock test also benefit from revision if wrong/skipped
      }
      let progress = await QuestionProgress.findOne({ userId, questionId: r.questionId });
      if (!progress) {
        progress = new QuestionProgress({ userId, questionId: r.questionId });
      }
      progress.attempts += 1;
      if (r.isCorrect) progress.correctCount += 1;
      progress.lastAttemptAt = now;
      if (r.selfRatedConfidence !== null) {
        progress.confidence = r.selfRatedConfidence;
      }

      const schedule = buildRevisionUpdateForResult(r, progress, now);
      progress.status = schedule.status;
      progress.nextReviewDate = schedule.nextReviewDate;
      await progress.save();
    }

    const label = attempt.type === 'daily_five'
      ? 'Daily 5'
      : attempt.config?.sourceLabel || attempt.topic || 'Mock Test';
    await logActivity(
      userId,
      'quiz',
      'completed',
      `Completed ${label} (${graded.score}% score • ${graded.correctCount}/${graded.totalQuestions})`
    );

    res.json({
      success: true,
      data: {
        attemptId: attempt._id,
        type: attempt.type,
        status: attempt.status,
        domain: attempt.domain,
        config: attempt.config,
        startedAt: attempt.startedAt,
        deadline: attempt.deadline,
        submittedAt: attempt.submittedAt,
        ...graded,
      },
    });
  } catch (err) {
    next(err);
  }
};

