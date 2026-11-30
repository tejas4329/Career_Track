import { getDomain } from '../config/domains.js';
import { computeRevisionSchedule } from './interviewService.js';

export const MOCK_PRESETS = {
  quick_10: {
    preset: 'quick_10',
    label: 'Quick 10',
    description: '10 mixed questions in 15 minutes for a fast readiness check.',
    questionCount: 10,
    durationMinutes: 15,
    difficultyMix: { easy: 0.4, medium: 0.4, hard: 0.2 },
    negativeMarking: false,
    negativePenalty: 0.25,
  },
  standard_30: {
    preset: 'standard_30',
    label: 'Standard 30 in 40 minutes',
    description: '30 mixed questions in 40 minutes simulating a full screening test.',
    questionCount: 30,
    durationMinutes: 40,
    difficultyMix: { easy: 0.3, medium: 0.5, hard: 0.2 },
    negativeMarking: false,
    negativePenalty: 0.25,
  },
  domain_mix: {
    preset: 'domain_mix',
    label: 'Domain Mix',
    description: 'Balanced 15-question mix across every core topic in your domain.',
    questionCount: 15,
    durationMinutes: 25,
    difficultyMix: { easy: 0.3, medium: 0.5, hard: 0.2 },
    negativeMarking: false,
    negativePenalty: 0.25,
  },
};

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Normalizes and fills mock test configuration from preset defaults and request overrides.
 */
export function resolveMockConfig(raw = {}, domainKey = 'mern') {
  const domainCfg = getDomain(domainKey);
  const allTopics = Array.isArray(domainCfg.questionTopics) ? domainCfg.questionTopics : [];
  const basePreset = MOCK_PRESETS[raw.preset] || MOCK_PRESETS.quick_10;

  const requestedTopics = Array.isArray(raw.topics) && raw.topics.length > 0
    ? raw.topics.map((t) => String(t).trim()).filter(Boolean)
    : allTopics;

  const questionCount = Math.min(Math.max(Number(raw.questionCount) || basePreset.questionCount, 1), 50);
  const durationMinutes = Math.min(Math.max(Number(raw.durationMinutes) || basePreset.durationMinutes, 1), 180);

  const rawMix = raw.difficultyMix || basePreset.difficultyMix;
  const easy = Math.max(0, Number(rawMix.easy ?? 0.3));
  const medium = Math.max(0, Number(rawMix.medium ?? 0.5));
  const hard = Math.max(0, Number(rawMix.hard ?? 0.2));
  const sum = easy + medium + hard;
  const difficultyMix = sum > 0
    ? { easy: easy / sum, medium: medium / sum, hard: hard / sum }
    : { easy: 0.3, medium: 0.5, hard: 0.2 };

  const negativeMarking = Boolean(raw.negativeMarking);
  const negativePenaltyRaw = Number(raw.negativePenalty);
  const negativePenalty =
    Number.isFinite(negativePenaltyRaw) && negativePenaltyRaw > 0 && negativePenaltyRaw <= 1
      ? negativePenaltyRaw
      : basePreset.negativePenalty;

  return {
    preset: MOCK_PRESETS[raw.preset] ? raw.preset : raw.preset || basePreset.preset,
    questionCount,
    durationMinutes,
    topics: requestedTopics,
    difficultyMix,
    negativeMarking,
    negativePenalty,
    sourceLabel: typeof raw.sourceLabel === 'string' ? raw.sourceLabel.trim() : '',
  };
}

/**
 * Selects unique questions balancing topics and difficulty mix with zero duplicates.
 */
export function selectMockQuestions(candidates = [], config = {}) {
  const limit = Math.max(1, Number(config.questionCount) || 10);
  const allowedTopics = Array.isArray(config.topics) && config.topics.length > 0
    ? new Set(config.topics)
    : null;

  const pool = candidates.filter(
    (q) => q && q.active !== false && (!allowedTopics || allowedTopics.has(q.topic))
  );
  if (pool.length === 0) return [];

  const mix = config.difficultyMix || { easy: 0.3, medium: 0.5, hard: 0.2 };
  const targetCounts = {
    easy: Math.round(limit * (mix.easy ?? 0.3)),
    medium: Math.round(limit * (mix.medium ?? 0.5)),
    hard: Math.max(0, limit - Math.round(limit * (mix.easy ?? 0.3)) - Math.round(limit * (mix.medium ?? 0.5))),
  };

  const selected = [];
  const usedIds = new Set();

  const pickRoundRobinFromPool = (subset, countNeeded) => {
    if (countNeeded <= 0 || subset.length === 0) return;
    const byTopic = new Map();
    for (const q of shuffleArray(subset)) {
      if (usedIds.has(String(q._id))) continue;
      const list = byTopic.get(q.topic) || [];
      list.push(q);
      byTopic.set(q.topic, list);
    }

    const topicKeys = shuffleArray(Array.from(byTopic.keys()));
    let added = 0;
    let madeProgress = true;
    while (added < countNeeded && selected.length < limit && madeProgress) {
      madeProgress = false;
      for (const topic of topicKeys) {
        if (added >= countNeeded || selected.length >= limit) break;
        const list = byTopic.get(topic);
        if (list && list.length > 0) {
          const picked = list.shift();
          const idStr = String(picked._id);
          if (!usedIds.has(idStr)) {
            usedIds.add(idStr);
            selected.push(picked);
            added += 1;
            madeProgress = true;
          }
        }
      }
    }
  };

  for (const diff of ['easy', 'medium', 'hard']) {
    const bucket = pool.filter((q) => (q.difficulty || 'medium') === diff);
    pickRoundRobinFromPool(bucket, targetCounts[diff]);
  }

  // Fill any remaining capacity from unused pool items without repeats
  if (selected.length < limit && selected.length < pool.length) {
    pickRoundRobinFromPool(pool, limit - selected.length);
  }

  return selected.slice(0, limit);
}

/**
 * Picks up to 5 distinct questions prioritizing weakest topics and revision-queued items.
 */
export function selectDailyFiveQuestions(candidates = [], { weakestTopics = [], progressList = [] } = {}) {
  const activePool = candidates.filter((q) => q && q.active !== false);
  if (activePool.length === 0) return [];

  const weakNames = new Set((weakestTopics || []).map((w) => (typeof w === 'string' ? w : w.topic)));
  const progressMap = new Map(progressList.map((p) => [String(p.questionId), p]));

  const prioritized = [];
  const fallback = [];

  for (const q of shuffleArray(activePool)) {
    const p = progressMap.get(String(q._id));
    const isWeak = weakNames.has(q.topic);
    const needsRevision = p?.status === 'needs revision';
    if (isWeak || needsRevision) {
      prioritized.push({ q, weight: (isWeak ? 2 : 0) + (needsRevision ? 1 : 0) });
    } else {
      fallback.push(q);
    }
  }

  prioritized.sort((a, b) => b.weight - a.weight);

  const selected = [];
  const usedIds = new Set();

  for (const item of prioritized) {
    if (selected.length >= 5) break;
    const idStr = String(item.q._id);
    if (!usedIds.has(idStr)) {
      usedIds.add(idStr);
      selected.push(item.q);
    }
  }

  for (const q of fallback) {
    if (selected.length >= 5) break;
    const idStr = String(q._id);
    if (!usedIds.has(idStr)) {
      usedIds.add(idStr);
      selected.push(q);
    }
  }

  return selected;
}

/**
 * Computes integer remaining seconds before server deadline.
 */
export function computeRemainingSeconds(deadline, now = new Date()) {
  if (!deadline) return 0;
  const diffMs = new Date(deadline).getTime() - new Date(now).getTime();
  return Math.max(0, Math.floor(diffMs / 1000));
}

/**
 * Grades saved answers for a timed mock test or daily-five attempt on the server,
 * supporting optional negative marking, per-question time tracking, and slowest questions.
 */
export function gradeMockAttempt(
  questions = [],
  savedAnswers = [],
  config = {},
  timing = {}
) {
  const answerMap = new Map();
  for (const ans of savedAnswers) {
    if (ans && ans.questionId) {
      answerMap.set(String(ans.questionId), ans);
    }
  }

  const negativeMarking = Boolean(config?.negativeMarking);
  const negativePenalty =
    Number.isFinite(Number(config?.negativePenalty)) && Number(config.negativePenalty) > 0
      ? Number(config.negativePenalty)
      : 0.25;

  const topicStats = new Map();
  const results = [];
  let correctCount = 0;
  let attemptedCount = 0;
  let flaggedCount = 0;
  let rawPoints = 0;

  for (const q of questions) {
    const qId = String(q._id);
    const saved = answerMap.get(qId) || {};
    const flagged = Boolean(saved.flagged);
    if (flagged) flaggedCount += 1;

    const timeSpentSeconds = Math.max(0, Number(saved.timeSpentSeconds) || 0);
    let selectedIndex = null;
    let textAnswer = '';
    let selfRatedConfidence = null;
    let isAttempted = false;
    let isCorrect = false;

    if (q.type === 'mcq') {
      const hasIdx =
        saved.selectedIndex !== null &&
        saved.selectedIndex !== undefined &&
        saved.selectedIndex !== '' &&
        Number.isInteger(Number(saved.selectedIndex));
      if (hasIdx) {
        selectedIndex = Number(saved.selectedIndex);
        isAttempted = true;
        isCorrect = selectedIndex === q.correctIndex;
      }
    } else {
      textAnswer = typeof saved.textAnswer === 'string' ? saved.textAnswer.trim() : '';
      const conf = Number(saved.selfRatedConfidence);
      selfRatedConfidence = Number.isFinite(conf) && conf >= 1 && conf <= 5 ? conf : null;
      if (textAnswer.length > 0 || selfRatedConfidence !== null) {
        isAttempted = true;
        if (selfRatedConfidence !== null) {
          isCorrect = selfRatedConfidence >= 3;
        } else {
          isCorrect = textAnswer.length > 0;
        }
      }
    }

    if (isAttempted) attemptedCount += 1;
    if (isCorrect) {
      correctCount += 1;
      rawPoints += 1;
    } else if (isAttempted && negativeMarking) {
      rawPoints -= negativePenalty;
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
      flagged,
      timeSpentSeconds,
      answeredAt: saved.answeredAt || null,
      isAttempted,
      isCorrect,
    });
  }

  const totalQuestions = questions.length;
  const maxScore = totalQuestions;
  const rawScore = Number(rawPoints.toFixed(2));
  const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const score = totalQuestions > 0
    ? Math.max(0, Math.min(100, Math.round(((negativeMarking ? rawPoints : correctCount) / totalQuestions) * 100)))
    : 0;

  const topicBreakdown = Array.from(topicStats.values()).map((entry) => ({
    topic: entry.topic,
    total: entry.total,
    correct: entry.correct,
    accuracy: entry.total > 0 ? Math.round((entry.correct / entry.total) * 100) : 0,
  }));

  const slowestQuestions = [...results]
    .sort((a, b) => b.timeSpentSeconds - a.timeSpentSeconds)
    .slice(0, 3)
    .map((r) => ({
      questionId: r.questionId,
      prompt: r.prompt,
      topic: r.topic,
      timeSpentSeconds: r.timeSpentSeconds,
      isCorrect: r.isCorrect,
    }));

  const startedAtMs = timing.startedAt ? new Date(timing.startedAt).getTime() : null;
  const submittedAtMs = timing.submittedAt ? new Date(timing.submittedAt).getTime() : Date.now();
  const durationLimitSec = (Number(config?.durationMinutes) || 0) * 60;
  let timeUsedSeconds = 0;

  if (startedAtMs !== null) {
    const elapsed = Math.max(0, Math.round((submittedAtMs - startedAtMs) / 1000));
    if (timing.hasPassedDeadline && durationLimitSec > 0) {
      timeUsedSeconds = durationLimitSec;
    } else if (durationLimitSec > 0) {
      timeUsedSeconds = Math.min(elapsed, durationLimitSec);
    } else {
      timeUsedSeconds = elapsed;
    }
  } else {
    timeUsedSeconds = results.reduce((sum, r) => sum + r.timeSpentSeconds, 0);
  }

  return {
    score,
    accuracy,
    rawScore,
    maxScore,
    correctCount,
    attemptedCount,
    flaggedCount,
    totalQuestions,
    timeUsedSeconds,
    topicBreakdown,
    slowestQuestions,
    results,
  };
}

/**
 * Updates per-question revision schedule after a mock or daily-5 test.
 */
export function buildRevisionUpdateForResult(result, existingProgress = null, now = new Date()) {
  const isWrong = !result.isCorrect;
  const confidence = result.selfRatedConfidence ?? existingProgress?.confidence ?? null;

  // Unattempted or wrong answers feed into the revision queue tomorrow
  if (isWrong) {
    return computeRevisionSchedule({
      isCorrect: false,
      confidence,
      requestedStatus: 'needs revision',
      now,
    });
  }

  return computeRevisionSchedule({
    isCorrect: true,
    confidence,
    now,
  });
}

/**
 * Builds chronological score trend (last 10) and per-topic accuracy progression over time.
 */
export function buildInterviewTrend({ attempts = [], domainKey = 'mern' } = {}) {
  const domainCfg = getDomain(domainKey);
  const completed = (attempts || [])
    .filter((a) => Boolean(a.submittedAt))
    .sort((a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime());

  const recentTen = completed.slice(-10);

  const attemptTrend = recentTen.map((a, idx) => ({
    attemptId: a._id,
    index: idx + 1,
    type: a.type,
    label:
      a.config?.sourceLabel ||
      (a.type === 'mock_test'
        ? a.config?.preset === 'standard_30'
          ? 'Standard Mock'
          : a.config?.preset === 'domain_mix'
          ? 'Domain Mix Mock'
          : 'Mock Test'
        : a.type === 'daily_five'
        ? 'Daily 5'
        : a.topic || 'Topic Quiz'),
    score: a.score ?? 0,
    accuracy: a.accuracy ?? a.score ?? 0,
    correctCount: a.correctCount || 0,
    totalQuestions: a.totalQuestions || 0,
    timeUsedSeconds: a.timeUsedSeconds || 0,
    status: a.status || 'submitted',
    submittedAt: a.submittedAt,
  }));

  const topicMap = new Map();
  for (const t of domainCfg.questionTopics || []) {
    topicMap.set(t, []);
  }

  for (const attempt of completed) {
    for (const tb of attempt.topicBreakdown || []) {
      if (!topicMap.has(tb.topic)) topicMap.set(tb.topic, []);
      topicMap.get(tb.topic).push({
        attemptId: attempt._id,
        date: attempt.submittedAt,
        accuracy: tb.accuracy,
        correct: tb.correct,
        total: tb.total,
      });
    }
  }

  const topicTrend = Array.from(topicMap.entries()).map(([topic, points]) => {
    const trimmed = points.slice(-10);
    const latest = trimmed.length > 0 ? trimmed[trimmed.length - 1].accuracy : null;
    const prev = trimmed.length > 1 ? trimmed[trimmed.length - 2].accuracy : null;
    const avg = trimmed.length > 0
      ? Math.round(trimmed.reduce((s, p) => s + p.accuracy, 0) / trimmed.length)
      : null;

    return {
      topic,
      points: trimmed,
      attemptCount: points.length,
      latestAccuracy: latest,
      averageAccuracy: avg,
      delta: latest !== null && prev !== null ? latest - prev : null,
    };
  });

  return {
    domain: domainKey,
    attemptTrend,
    topicTrend,
  };
}

