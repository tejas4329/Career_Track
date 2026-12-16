import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import GoalTemplate from '../models/GoalTemplate.js';
import WeeklyGoal from '../models/WeeklyGoal.js';
import { DOMAINS, getDomain, normalizeSkillName } from '../config/domains.js';
import { calculateSkillLevels } from './skillCalculator.js';
import { calculateGoalProgress } from './goalProgressService.js';
import { logActivity } from '../utils/createActivity.js';
import { parseCatalogFileData } from './catalogService.js';
import { USER_RESOURCE_LIMITS } from '../config/limits.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_GOALS_DIR = path.join(__dirname, '../data/goals');
const DEFAULT_CATALOG_PATH = path.join(__dirname, '../data/catalog.json');

const MS_PER_DAY = 86400000;

/**
 * Return Monday 00:00:00.000 UTC .. Sunday 23:59:59.999 UTC for the week containing refDate.
 */
export const getWeekBounds = (refInput = new Date()) => {
  const ref = new Date(refInput);
  const d = Number.isNaN(ref.getTime()) ? new Date() : ref;
  const utcDay = d.getUTCDay(); // 0 = Sun, 1 = Mon, ...
  const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay;

  const weekStart = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + diffToMonday, 0, 0, 0, 0)
  );
  const weekEnd = new Date(weekStart.getTime() + 6 * MS_PER_DAY);
  weekEnd.setUTCHours(23, 59, 59, 999);

  return { weekStart, weekEnd };
};

export const resolveWeekBounds = (weekParam = 'current', now = new Date()) => {
  const current = getWeekBounds(now);
  const param = String(weekParam || 'current').trim().toLowerCase();

  if (!param || param === 'current') return current;
  if (param === 'last' || param === 'previous') {
    return getWeekBounds(new Date(current.weekStart.getTime() - MS_PER_DAY));
  }
  if (param === 'next') {
    return getWeekBounds(new Date(current.weekEnd.getTime() + MS_PER_DAY));
  }

  const parsed = new Date(weekParam);
  if (!Number.isNaN(parsed.getTime())) {
    return getWeekBounds(parsed);
  }
  return current;
};

const toUtcDayTs = (dateVal) => {
  if (!dateVal) return null;
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return null;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};

export const doesGoalOverlapWeek = (goal, weekStart, weekEnd) => {
  const startDay = toUtcDayTs(goal.weekStart || goal.startDate || goal.createdAt);
  const endDay = toUtcDayTs(goal.weekEnd || goal.endDate || goal.weekStart || goal.startDate);
  const winStart = toUtcDayTs(weekStart);
  const winEnd = toUtcDayTs(weekEnd);

  if (startDay === null || endDay === null || winStart === null || winEnd === null) {
    return false;
  }
  return startDay <= winEnd && endDay >= winStart;
};

export const inferGoalCategory = (item = {}) => {
  if (item.category && ['DSA', 'Applications', 'Skills', 'Projects', 'Learning', 'Other'].includes(item.category)) {
    return item.category;
  }
  if (item.metric === 'problems_solved' || item.metric === 'sheet_topic_solved') return 'DSA';
  if (item.metric === 'applications_added' || item.metric === 'rounds_completed') return 'Applications';
  if (item.metric === 'projects_completed') return 'Projects';
  if (item.metric === 'mock_tests_completed' || item.metric === 'questions_answered') return 'Learning';
  if (item.kind === 'task') {
    return /interview|mock/i.test(item.title || '') ? 'Learning' : 'Skills';
  }
  return 'Other';
};

/**
 * Validate goal templates against domain skills and catalog sheet topics.
 * Returns { templates, warnings }.
 */
export const validateGoalTemplates = (templates = [], catalogTopicsByDomain = {}) => {
  const warnings = [];
  const seenKeys = new Set();
  const validTemplates = [];

  for (const tpl of templates) {
    if (!tpl || !tpl.key || !tpl.domain || !tpl.title || !tpl.kind) {
      warnings.push(`Skipped invalid template missing required fields: ${JSON.stringify(tpl)}`);
      continue;
    }

    const key = String(tpl.key).trim().toLowerCase();
    if (seenKeys.has(key)) {
      warnings.push(`Duplicate template key "${key}" detected`);
    }
    seenKeys.add(key);

    const domainKey = String(tpl.domain).trim();
    const domainCfg = DOMAINS[domainKey];

    if (!domainCfg) {
      warnings.push(
        `Template "${key}": domain "${domainKey}" is not registered in domains.js — skipping skill/topic validation`
      );
    } else {
      const validSkills = new Set(
        (domainCfg.skills || []).map((s) => normalizeSkillName(s.name).toLowerCase())
      );
      for (const skill of tpl.focusSkills || []) {
        const normLower = normalizeSkillName(skill).toLowerCase();
        if (!validSkills.has(normLower)) {
          warnings.push(
            `Template "${key}": skill "${skill}" does not exist in domain "${domainKey}" config`
          );
        }
      }

      if (tpl.metric === 'sheet_topic_solved' || tpl.topic) {
        const allowedTopics = catalogTopicsByDomain[domainKey];
        if (allowedTopics && tpl.topic && !allowedTopics.has(String(tpl.topic).trim())) {
          warnings.push(
            `Template "${key}": topic "${tpl.topic}" does not exist in domain "${domainKey}" catalog sheet`
          );
        }
      }
    }

    validTemplates.push({
      key,
      domain: domainKey,
      title: String(tpl.title).trim(),
      description: String(tpl.description || '').trim(),
      kind: tpl.kind === 'auto' ? 'auto' : 'task',
      metric: tpl.kind === 'auto' ? tpl.metric || 'problems_solved' : null,
      target: Math.max(1, Number(tpl.target) || 1),
      minTarget: Math.max(1, Number(tpl.minTarget) || 1),
      maxTarget: Math.max(1, Number(tpl.maxTarget) || 50),
      topic: String(tpl.topic || '').trim(),
      level: ['beginner', 'intermediate', 'advanced', 'all'].includes(
        String(tpl.level || '').toLowerCase()
      )
        ? String(tpl.level).toLowerCase()
        : 'beginner',
      focusSkills: Array.isArray(tpl.focusSkills)
        ? tpl.focusSkills.map((s) => String(s).trim()).filter(Boolean)
        : [],
      priority: ['high', 'medium', 'low'].includes(String(tpl.priority || '').toLowerCase())
        ? String(tpl.priority).toLowerCase()
        : 'medium',
      estimatedMinutes: Math.max(0, Number(tpl.estimatedMinutes) || 30),
      active: tpl.active !== false,
    });
  }

  return { templates: validTemplates, warnings };
};

export const loadCatalogTopicsByDomain = async (catalogPath = DEFAULT_CATALOG_PATH) => {
  try {
    const raw = JSON.parse(await fs.readFile(catalogPath, 'utf-8'));
    const entries = parseCatalogFileData(raw);
    const map = {};
    for (const entry of entries) {
      if (!map[entry.domain]) map[entry.domain] = new Set();
      map[entry.domain].add(entry.topic);
    }
    return map;
  } catch {
    return {};
  }
};

/**
 * Seed all JSON files from server/data/goals/ into GoalTemplate collection by key.
 * Validates skills & topics, logs warnings, and never touches user data.
 */
export const seedGoalTemplatesFromDir = async (
  goalsDir = DEFAULT_GOALS_DIR,
  catalogPath = DEFAULT_CATALOG_PATH
) => {
  const files = (await fs.readdir(goalsDir)).filter((f) => f.endsWith('.json')).sort();
  const catalogTopicsByDomain = await loadCatalogTopicsByDomain(catalogPath);

  const allRaw = [];
  for (const file of files) {
    const content = await fs.readFile(path.join(goalsDir, file), 'utf-8');
    const parsed = JSON.parse(content);
    if (Array.isArray(parsed)) {
      allRaw.push(...parsed);
    }
  }

  const { templates, warnings } = validateGoalTemplates(allRaw, catalogTopicsByDomain);

  if (templates.length === 0) {
    return { total: 0, upsertedCount: 0, modifiedCount: 0, matchedCount: 0, warnings, files };
  }

  const ops = templates.map((tpl) => ({
    updateOne: {
      filter: { key: tpl.key },
      update: { $set: tpl },
      upsert: true,
    },
  }));

  const result = await GoalTemplate.bulkWrite(ops, { ordered: false });

  return {
    total: templates.length,
    upsertedCount: result.upsertedCount || 0,
    modifiedCount: result.modifiedCount || 0,
    matchedCount: result.matchedCount || 0,
    warnings,
    files,
  };
};

/**
 * Generate suggested weekly plan (max 6 items) for the user's domain from rules:
 * 1. Practice goal sized to 4-week avg pace + 20% (clamped to template minTarget/maxTarget)
 * 2. Task for weakest core skill
 * 3. Applications goal if no applications in 14 days
 * 4. Prep task if an interview round is within 7 days
 * 5. Up to 2 unfinished items from last week, marked carriedOver
 * 6. Never repeat a template already active this week
 */
export const generateWeeklyPlan = ({
  user = {},
  templates = [],
  existingGoals = [],
  dsaProblems = [],
  applications = [],
  projects = [],
  now = new Date(),
  week = 'current',
} = {}) => {
  const domainKey =
    user?.domain || (user?.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern');
  const domainConfig = getDomain(domainKey);

  const { weekStart, weekEnd } = resolveWeekBounds(week, now);
  const nowDate = new Date(now);
  const nowTs = nowDate.getTime();

  const domainTemplates = (templates || []).filter(
    (t) => t.domain === domainKey && t.active !== false
  );

  // Goals active in the target week
  const activeWeekGoals = (existingGoals || []).filter((g) =>
    doesGoalOverlapWeek(g, weekStart, weekEnd)
  );
  const usedKeys = new Set(activeWeekGoals.map((g) => g.templateKey).filter(Boolean));
  const usedTitles = new Set(
    activeWeekGoals.map((g) => String(g.title || '').trim().toLowerCase()).filter(Boolean)
  );

  const plan = [];
  const pushTemplate = (tpl, overrides = {}) => {
    if (!tpl || !tpl.key || usedKeys.has(tpl.key)) return false;
    usedKeys.add(tpl.key);
    usedTitles.add(String(overrides.title || tpl.title).trim().toLowerCase());
    plan.push({
      templateKey: tpl.key,
      domain: domainKey,
      title: tpl.title,
      description: tpl.description || '',
      kind: tpl.kind,
      metric: tpl.metric || (tpl.kind === 'auto' ? 'problems_solved' : 'custom'),
      target: tpl.target,
      minTarget: tpl.minTarget || 1,
      maxTarget: tpl.maxTarget || 50,
      topic: tpl.topic || '',
      level: tpl.level || 'beginner',
      focusSkills: tpl.focusSkills || [],
      priority: tpl.priority || 'medium',
      estimatedMinutes: tpl.estimatedMinutes || 30,
      carriedOver: false,
      category: inferGoalCategory(tpl),
      ...overrides,
    });
    return true;
  };

  // Rule 1: Practice goal sized to 4-week average pace + 20%
  const fourWeeksAgoTs = nowTs - 28 * MS_PER_DAY;
  const solvedLast4Weeks = (dsaProblems || []).filter((p) => {
    if ((p.status || '').toLowerCase() !== 'solved') return false;
    const d = new Date(p.solvedDate || p.createdAt || 0);
    if (Number.isNaN(d.getTime())) return false;
    const ts = d.getTime();
    return ts >= fourWeeksAgoTs && ts <= nowTs;
  });

  const practiceTpl = domainTemplates.find(
    (t) => t.kind === 'auto' && t.metric === 'problems_solved'
  );
  if (practiceTpl) {
    const avgWeeklyPace = solvedLast4Weeks.length / 4;
    const minT = Math.max(1, Number(practiceTpl.minTarget) || 1);
    const maxT = Math.max(minT, Number(practiceTpl.maxTarget) || 50);
    const rawTarget =
      solvedLast4Weeks.length > 0
        ? Math.ceil(avgWeeklyPace * 1.2)
        : Number(practiceTpl.target) || minT;
    const sizedTarget = Math.min(maxT, Math.max(minT, rawTarget));
    const reason =
      solvedLast4Weeks.length > 0
        ? `Your 4-week pace: ${avgWeeklyPace.toFixed(1)}/week (+20% stretch)`
        : `Starter practice target (minimum ${minT}/week)`;

    pushTemplate(practiceTpl, { target: sizedTarget, reason });
  }

  // Rule 2: One task for the weakest core skill (by skill level)
  const calculatedSkills = calculateSkillLevels(
    user,
    projects,
    dsaProblems,
    user?.certifications || [],
    domainConfig
  );
  const coreSkillsSorted = (domainConfig.skills || [])
    .filter((s) => s.core)
    .map((s, idx) => ({
      name: s.name,
      level: calculatedSkills[s.name]?.calculatedLevel ?? 0,
      idx,
    }))
    .sort((a, b) => a.level - b.level || a.idx - b.idx);

  for (const weakSkill of coreSkillsSorted) {
    const skillLower = weakSkill.name.toLowerCase();
    const candidates = domainTemplates.filter(
      (t) =>
        t.kind === 'task' &&
        !usedKeys.has(t.key) &&
        (t.focusSkills || []).some((fs) => fs.toLowerCase() === skillLower)
    );
    const nonInterviewTask = candidates.find((t) => !t.key.includes('interview'));
    const chosenTask = nonInterviewTask || candidates[0];
    if (chosenTask) {
      pushTemplate(chosenTask, {
        reason: `Weakest skill: ${weakSkill.name} (${weakSkill.level}%)`,
      });
      break;
    }
  }

  // Rule 3: Applications goal if no applications in 14 days
  const fourteenDaysAgoTs = nowTs - 14 * MS_PER_DAY;
  const hasRecentApp = (applications || []).some((a) => {
    const ref = a.dateApplied || a.createdAt;
    if (!ref) return false;
    const ts = new Date(ref).getTime();
    return !Number.isNaN(ts) && ts >= fourteenDaysAgoTs && ts <= nowTs;
  });

  if (!hasRecentApp) {
    const appsTpl = domainTemplates.find(
      (t) => t.kind === 'auto' && t.metric === 'applications_added'
    );
    if (appsTpl) {
      pushTemplate(appsTpl, {
        reason: 'No applications logged in the last 14 days',
      });
    }
  }

  // Rule 4: One prep task if an interview round is within 7 days
  const todayStartTs = Date.UTC(
    nowDate.getUTCFullYear(),
    nowDate.getUTCMonth(),
    nowDate.getUTCDate()
  );
  const sevenDaysEndTs = todayStartTs + 7 * MS_PER_DAY + (MS_PER_DAY - 1);

  const upcomingRounds = [];
  for (const app of applications || []) {
    const rounds = app.rounds || app.interviewRounds || [];
    for (const r of rounds) {
      const statusLower = String(r.status || '').toLowerCase();
      if (statusLower !== 'upcoming' && statusLower !== 'scheduled') continue;
      const rDate = r.date ? new Date(r.date) : null;
      if (!rDate || Number.isNaN(rDate.getTime())) continue;
      const rTs = Date.UTC(rDate.getUTCFullYear(), rDate.getUTCMonth(), rDate.getUTCDate());
      if (rTs >= todayStartTs && rTs <= sevenDaysEndTs) {
        upcomingRounds.push({
          company: app.company || 'Company',
          roundName: r.roundName || 'Interview',
          dateTs: rTs,
        });
      }
    }
  }
  upcomingRounds.sort((a, b) => a.dateTs - b.dateTs);

  if (upcomingRounds.length > 0) {
    const soonest = upcomingRounds[0];
    const prepTpl =
      domainTemplates.find(
        (t) =>
          t.kind === 'task' &&
          !usedKeys.has(t.key) &&
          (t.key.includes('interview') || /interview|mock/i.test(t.title))
      ) || domainTemplates.find((t) => t.kind === 'task' && !usedKeys.has(t.key));

    if (prepTpl) {
      pushTemplate(prepTpl, {
        reason: `Upcoming interview at ${soonest.company} within 7 days`,
      });
    }
  }

  // Rule 5: Up to 2 unfinished items from last week, marked carriedOver
  const winStartDay = toUtcDayTs(weekStart);
  const unfinishedPrevious = (existingGoals || [])
    .filter((g) => {
      const endDay = toUtcDayTs(g.weekEnd || g.endDate);
      if (endDay === null || winStartDay === null) return false;
      if (endDay >= winStartDay) return false;

      const computedProg =
        g.metric && g.metric !== 'custom'
          ? calculateGoalProgress(g, { dsaProblems, applications, projects })
          : Number(g.currentProgress) || 0;

      const isCompleted = g.status === 'Completed' || computedProg >= (g.target || 1);
      if (isCompleted) return false;

      if (g.templateKey && usedKeys.has(g.templateKey)) return false;
      const titleLower = String(g.title || '').trim().toLowerCase();
      if (titleLower && usedTitles.has(titleLower)) return false;

      return true;
    })
    .sort((a, b) => new Date(b.weekEnd || b.endDate || 0) - new Date(a.weekEnd || a.endDate || 0));

  let carriedCount = 0;
  for (const prevGoal of unfinishedPrevious) {
    if (carriedCount >= 2 || plan.length >= 6) break;
    const titleLower = String(prevGoal.title || '').trim().toLowerCase();
    if (prevGoal.templateKey && usedKeys.has(prevGoal.templateKey)) continue;
    if (titleLower && usedTitles.has(titleLower)) continue;

    if (prevGoal.templateKey) usedKeys.add(prevGoal.templateKey);
    if (titleLower) usedTitles.add(titleLower);

    const prevProg =
      prevGoal.metric && prevGoal.metric !== 'custom'
        ? calculateGoalProgress(prevGoal, { dsaProblems, applications, projects })
        : Number(prevGoal.currentProgress) || 0;

    plan.push({
      templateKey: prevGoal.templateKey || null,
      domain: domainKey,
      title: prevGoal.title,
      description: prevGoal.description || '',
      kind:
        prevGoal.kind ||
        (prevGoal.metric && prevGoal.metric !== 'custom' ? 'auto' : 'task'),
      metric: prevGoal.metric || 'custom',
      target: Math.max(1, Number(prevGoal.target) || 1),
      topic: prevGoal.topic || '',
      focusSkills: prevGoal.focusSkills || [],
      estimatedMinutes: prevGoal.estimatedMinutes || 30,
      carriedOver: true,
      sourceGoalId: prevGoal._id || null,
      category: inferGoalCategory(prevGoal),
      reason: `Carried over from last week (${prevProg}/${prevGoal.target})`,
    });
    carriedCount++;
  }

  return {
    domain: domainKey,
    weekStart,
    weekEnd,
    items: plan.slice(0, 6),
  };
};

// In-process per-user mutex to serialize concurrent plan acceptance calls
const userGoalLocks = new Map();

const withUserGoalLock = async (userId, fn) => {
  const lockKey = String(userId);
  const previous = userGoalLocks.get(lockKey) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => current);
  userGoalLocks.set(lockKey, chained);

  await previous;
  try {
    return await fn();
  } finally {
    release();
    if (userGoalLocks.get(lockKey) === chained) {
      userGoalLocks.delete(lockKey);
    }
  }
};

/**
 * Accept selected plan items/template keys into Goals for the target week (idempotent — no duplicates).
 */
export const acceptWeeklyPlanForUser = async (
  userId,
  { items = [], templateKeys = [], targets = {}, week = 'current', now = new Date(), userDomain = 'mern' } = {}
) => {
  return withUserGoalLock(userId, async () => {
    const { weekStart, weekEnd } = resolveWeekBounds(week, now);

    // Normalize requested items (supports either items[] or templateKeys[] + targets{})
    const requestedItems = [];
    if (Array.isArray(items) && items.length > 0) {
      for (const raw of items) {
        if (typeof raw === 'string') {
          requestedItems.push({ templateKey: raw, target: targets[raw] });
        } else if (raw && typeof raw === 'object') {
          requestedItems.push(raw);
        }
      }
    } else if (Array.isArray(templateKeys) && templateKeys.length > 0) {
      for (const key of templateKeys) {
        requestedItems.push({ templateKey: key, target: targets[key] });
      }
    }

    const keysToFetch = requestedItems
      .map((i) => (typeof i.templateKey === 'string' ? i.templateKey.trim() : ''))
      .filter(Boolean);
    const templates =
      keysToFetch.length > 0
        ? await GoalTemplate.find({ key: { $in: keysToFetch } }).lean()
        : [];
    const templateByKey = new Map(templates.map((t) => [t.key, t]));

    const userGoals = await WeeklyGoal.find({ userId });
    const existingWeekGoals = userGoals.filter((g) =>
      doesGoalOverlapWeek(g, weekStart, weekEnd)
    );

    const existingByKey = new Map();
    const existingByTitle = new Map();
    for (const g of existingWeekGoals) {
      if (g.templateKey) existingByKey.set(g.templateKey, g);
      const tLower = String(g.title || '').trim().toLowerCase();
      if (tLower) existingByTitle.set(tLower, g);
    }

    // Pass 1: Identify genuinely new goals and deduplicate against existing and in-batch items
    const toCreate = [];
    const existing = [];
    const plannedByKey = new Map();
    const plannedByTitle = new Map();
    const inBatchDuplicateIndices = [];

    for (const reqItem of requestedItems) {
      const rawKey = typeof reqItem.templateKey === 'string' ? reqItem.templateKey.trim() : '';
      const tpl = rawKey ? templateByKey.get(rawKey) : null;
      const title = String(reqItem.title || tpl?.title || '').trim();
      if (!title) continue;

      const templateKey = rawKey || tpl?.key || null;
      const titleLower = title.toLowerCase();

      const existingDup =
        (templateKey && existingByKey.get(templateKey)) ||
        existingByTitle.get(titleLower);

      if (existingDup) {
        existing.push(existingDup);
        continue;
      }

      const plannedIdx =
        (templateKey && plannedByKey.has(templateKey) ? plannedByKey.get(templateKey) : undefined) ??
        plannedByTitle.get(titleLower);

      if (plannedIdx !== undefined) {
        inBatchDuplicateIndices.push(plannedIdx);
        continue;
      }

      const kind = reqItem.kind || tpl?.kind || 'task';
      const metric =
        kind === 'auto'
          ? reqItem.metric || tpl?.metric || 'problems_solved'
          : reqItem.metric || tpl?.metric || 'custom';
      const target = Math.max(
        1,
        Number(reqItem.target ?? tpl?.target ?? 1) || 1
      );

      const batchIdx = toCreate.length;
      toCreate.push({
        templateKey,
        titleLower,
        doc: {
          userId,
          templateKey,
          kind,
          title,
          description: String(reqItem.description ?? tpl?.description ?? '').trim(),
          category: inferGoalCategory({ ...tpl, ...reqItem, kind, metric, title }),
          metric,
          topic: String(reqItem.topic ?? tpl?.topic ?? '').trim(),
          target,
          currentProgress: 0,
          startDate: weekStart,
          endDate: weekEnd,
          weekStart,
          weekEnd,
          status: 'In Progress',
          completedAt: null,
          carriedOver: Boolean(reqItem.carriedOver),
          estimatedMinutes: Number(reqItem.estimatedMinutes ?? tpl?.estimatedMinutes ?? 30) || 0,
          focusSkills: Array.isArray(reqItem.focusSkills)
            ? reqItem.focusSkills
            : tpl?.focusSkills || [],
        },
      });

      if (templateKey) plannedByKey.set(templateKey, batchIdx);
      plannedByTitle.set(titleLower, batchIdx);
    }

    // Return idempotently when no new goals remain, even if the user is at/above the limit
    if (toCreate.length === 0) {
      return {
        weekStart,
        weekEnd,
        createdCount: 0,
        skippedCount: existing.length,
        created: [],
        existing,
        goals: existing,
      };
    }

    // Enforce total stored goal limit atomically before creating any goal in this batch
    const maxGoals = USER_RESOURCE_LIMITS.goals;
    const remaining = Math.max(0, maxGoals - userGoals.length);
    if (userGoals.length + toCreate.length > maxGoals) {
      const err = new Error(
        remaining === 0
          ? `Limit reached: you can store up to ${maxGoals} weekly goals. Delete older items to add more.`
          : `Limit reached: accepting ${toCreate.length} new goal${toCreate.length === 1 ? '' : 's'} would exceed the limit of ${maxGoals} weekly goals (${remaining} remaining). Delete older items to add more.`
      );
      err.statusCode = 400;
      throw err;
    }

    // Pass 2: Persist new goals with duplicate-key recovery for cross-process races
    const created = [];
    const resolvedByBatchIndex = new Array(toCreate.length);

    for (let i = 0; i < toCreate.length; i++) {
      const item = toCreate[i];
      try {
        const newGoal = await WeeklyGoal.create(item.doc);
        if (newGoal.templateKey) existingByKey.set(newGoal.templateKey, newGoal);
        existingByTitle.set(item.titleLower, newGoal);
        created.push(newGoal);
        resolvedByBatchIndex[i] = newGoal;
      } catch (err) {
        if (err?.code === 11000 && item.templateKey) {
          const existingDup = await WeeklyGoal.findOne({
            userId,
            templateKey: item.templateKey,
            weekStart,
          });
          if (existingDup) {
            existingByKey.set(item.templateKey, existingDup);
            existingByTitle.set(item.titleLower, existingDup);
            existing.push(existingDup);
            resolvedByBatchIndex[i] = existingDup;
            continue;
          }
        }
        throw err;
      }
    }

    for (const batchIdx of inBatchDuplicateIndices) {
      if (resolvedByBatchIndex[batchIdx]) {
        existing.push(resolvedByBatchIndex[batchIdx]);
      }
    }

    if (created.length > 0) {
      await logActivity(
        userId,
        'goal',
        'created',
        `Added ${created.length} weekly goal${created.length === 1 ? '' : 's'} to ${userDomain} plan`
      );
    }

    return {
      weekStart,
      weekEnd,
      createdCount: created.length,
      skippedCount: existing.length,
      created,
      existing,
      goals: [...created, ...existing],
    };
  });
};

/**
 * Compute weekly summary (completed vs total) for a given week window.
 */
export const computeWeeklySummary = (
  goals = [],
  {
    dsaProblems = [],
    applications = [],
    projects = [],
    testAttempts = [],
    questionProgress = [],
    week = 'current',
    now = new Date(),
  } = {}
) => {
  const { weekStart, weekEnd } = resolveWeekBounds(week, now);
  const weekGoals = (goals || []).filter((g) => doesGoalOverlapWeek(g, weekStart, weekEnd));

  let completed = 0;
  const enriched = weekGoals.map((g) => {
    const obj = typeof g.toObject === 'function' ? g.toObject({ virtuals: true }) : { ...g };
    const progress =
      obj.metric && obj.metric !== 'custom'
        ? calculateGoalProgress(obj, {
            dsaProblems,
            applications,
            projects,
            testAttempts,
            questionProgress,
          })
        : Number(obj.currentProgress) || 0;
    const isDone = obj.status === 'Completed' || progress >= (obj.target || 1);
    if (isDone) completed++;
    return {
      ...obj,
      currentProgress: progress,
      status: isDone ? 'Completed' : obj.status || 'In Progress',
    };
  });

  const total = enriched.length;
  return {
    weekStart,
    weekEnd,
    total,
    completed,
    remaining: Math.max(0, total - completed),
    percentage: total > 0 ? Math.round((completed / total) * 100) : 0,
    goals: enriched,
  };
};

