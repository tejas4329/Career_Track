import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import Goals from './Goals';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';

vi.mock('../api/axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

const renderGoalsPage = () =>
  render(
    <ToastProvider>
      <Goals />
    </ToastProvider>
  );

const createDeferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const FUTURE_ISO = '2099-12-31T00:00:00.000Z';
const PAST_ISO = '2020-01-10T00:00:00.000Z';

const TARGET_AUTO_GOAL = {
  _id: 'goal-auto-1',
  title: 'Solve 10 Graph Problems',
  category: 'DSA',
  kind: 'auto',
  metric: 'problems_solved',
  topic: '',
  target: 10,
  currentProgress: 3,
  status: 'In Progress',
  carriedOver: true,
  endDate: FUTURE_ISO,
};

const TARGET_MANUAL_GOAL = {
  _id: 'goal-manual-1',
  title: 'Review System Design Notes',
  category: 'Learning',
  kind: 'custom',
  metric: 'custom',
  topic: '',
  target: 5,
  currentProgress: 2,
  status: 'In Progress',
  carriedOver: false,
  endDate: FUTURE_ISO,
};

const TARGET_NEAR_CAP_GOAL = {
  _id: 'goal-manual-cap',
  title: 'Complete Mock Whiteboard Drills',
  category: 'Learning',
  kind: 'custom',
  metric: 'custom',
  topic: '',
  target: 5,
  currentProgress: 4,
  status: 'In Progress',
  carriedOver: false,
  endDate: FUTURE_ISO,
};

const TARGET_COMPLETED_GOAL = {
  _id: 'goal-completed-1',
  title: 'Submit 5 Job Applications',
  category: 'Applications',
  kind: 'auto',
  metric: 'applications_added',
  topic: '',
  target: 5,
  currentProgress: 5,
  status: 'Completed',
  carriedOver: false,
  endDate: FUTURE_ISO,
};

const TARGET_EXPIRED_GOAL = {
  _id: 'goal-expired-1',
  title: 'Revise Dynamic Programming',
  category: 'DSA',
  kind: 'custom',
  metric: 'custom',
  topic: '',
  target: 4,
  currentProgress: 1,
  status: 'In Progress',
  carriedOver: false,
  endDate: PAST_ISO,
};

const TASK_OPEN_GOAL = {
  _id: 'goal-task-1',
  title: 'Refactor Express error middleware',
  description: 'Centralize async error handling across API routes.',
  category: 'Projects',
  kind: 'task',
  metric: 'custom',
  topic: '',
  target: 1,
  currentProgress: 0,
  status: 'In Progress',
  estimatedMinutes: 45,
  focusSkills: ['Node.js', 'REST APIs'],
  proofUrl: '',
  carriedOver: false,
  endDate: FUTURE_ISO,
};

const TASK_DONE_GOAL = {
  _id: 'goal-task-2',
  title: 'Audit React memoization',
  description: 'Profile and optimize expensive dashboard list rows.',
  category: 'Skills',
  kind: 'task',
  metric: 'custom',
  topic: '',
  target: 1,
  currentProgress: 1,
  status: 'Completed',
  estimatedMinutes: 30,
  focusSkills: ['React'],
  proofUrl: 'https://github.com/user/repo/pull/12',
  carriedOver: true,
  endDate: FUTURE_ISO,
};

const SUGGESTED_PLAN_ITEMS = [
  {
    templateKey: 'mern-dsa-pace',
    domain: 'mern',
    title: 'Solve 8 Practice Problems',
    description: 'Stay above your 4-week average pace.',
    kind: 'auto',
    metric: 'problems_solved',
    target: 8,
    minTarget: 3,
    maxTarget: 25,
    topic: '',
    level: 'intermediate',
    focusSkills: ['JavaScript'],
    priority: 'high',
    estimatedMinutes: 0,
    carriedOver: false,
    reason: '4-week average pace + 20%',
  },
  {
    templateKey: 'mern-node-weakest',
    domain: 'mern',
    title: 'Build JWT Auth Middleware Lab',
    description: 'Practice token verification and error status codes.',
    kind: 'task',
    metric: 'custom',
    target: 1,
    minTarget: 1,
    maxTarget: 1,
    topic: '',
    level: 'beginner',
    focusSkills: ['Node.js', 'Express.js'],
    priority: 'high',
    estimatedMinutes: 45,
    carriedOver: true,
    reason: 'Weakest skill: Node.js',
  },
];

const MERN_TEMPLATES = [
  {
    key: 'mern-dsa-pace',
    domain: 'mern',
    title: 'Solve 8 Practice Problems',
    description: 'Consistent weekly problem-solving target.',
    kind: 'auto',
    metric: 'problems_solved',
    target: 8,
    topic: '',
    level: 'intermediate',
    focusSkills: ['JavaScript'],
    estimatedMinutes: 0,
  },
  {
    key: 'mern-react-hooks',
    domain: 'mern',
    title: 'Build Custom React Hooks Utility',
    description: 'Create reusable debouncing and fetch hooks.',
    kind: 'task',
    metric: 'custom',
    target: 1,
    topic: '',
    level: 'beginner',
    focusSkills: ['React'],
    estimatedMinutes: 60,
  },
];

const ANALYST_TEMPLATES = [
  {
    key: 'da-sql-window',
    domain: 'data_analyst',
    title: 'Master SQL Window Functions',
    description: 'Solve ranking and running total queries.',
    kind: 'auto',
    metric: 'sheet_topic_solved',
    target: 6,
    topic: 'Window functions',
    level: 'intermediate',
    focusSkills: ['SQL'],
    estimatedMinutes: 0,
  },
  {
    key: 'da-powerbi-kpi',
    domain: 'data_analyst',
    title: 'Design Executive KPI Dashboard',
    description: 'Build interactive slicers and revenue cards in Power BI.',
    kind: 'task',
    metric: 'custom',
    target: 1,
    topic: '',
    level: 'beginner',
    focusSkills: ['Power BI'],
    estimatedMinutes: 90,
  },
];

const stubGoalsApis = ({
  goals = { success: true, data: [TARGET_AUTO_GOAL, TASK_OPEN_GOAL] },
  summary = { success: true, data: { completed: 1, total: 2 } },
  plan = { success: true, data: { items: SUGGESTED_PLAN_ITEMS } },
  templates = { success: true, data: MERN_TEMPLATES },
} = {}) => {
  API.get.mockImplementation((url) => {
    if (url === '/goals') {
      if (typeof goals === 'function') return goals(url);
      return goals?.__reject ? Promise.reject(goals.err) : Promise.resolve({ data: goals });
    }
    if (url.startsWith('/goals/summary')) {
      if (typeof summary === 'function') return summary(url);
      return summary?.__reject ? Promise.reject(summary.err) : Promise.resolve({ data: summary });
    }
    if (url.startsWith('/goals/plan')) {
      if (typeof plan === 'function') return plan(url);
      return plan?.__reject ? Promise.reject(plan.err) : Promise.resolve({ data: plan });
    }
    if (url.startsWith('/goals/templates')) {
      if (typeof templates === 'function') return templates(url);
      return templates?.__reject
        ? Promise.reject(templates.err)
        : Promise.resolve({ data: templates });
    }
    return Promise.reject(new Error(`Unexpected GET ${url}`));
  });
};

const getGoalFormControls = () => {
  const dialog = screen.getByRole('dialog');
  const titleInput = within(dialog).getByPlaceholderText(
    'e.g. Solve 10 Dynamic Programming Problems'
  );
  const comboboxes = within(dialog).getAllByRole('combobox');
  const metricSelect = comboboxes[0];
  const categorySelect = comboboxes[comboboxes.length - 1];
  const targetInput = within(
    within(dialog).getByText('Target Count *').parentElement
  ).getByRole('spinbutton');
  const deadlineInput = within(
    within(dialog).getByText('Target Deadline').parentElement
  ).getByDisplayValue(/^\d{4}-\d{2}-\d{2}$/);

  return {
    dialog,
    titleInput,
    metricSelect,
    categorySelect,
    targetInput,
    deadlineInput,
  };
};

describe('Goals page', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useAuth.mockReturnValue({
      user: { _id: 'user-1', name: 'Test Dev', domain: 'mern', targetRole: 'MERN Developer' },
    });
  });

  // ── A. Initial loading, error and empty states ─────────────────────────────
  describe('A. Initial loading, error and empty states', () => {
    it('1. renders loading skeletons while initial requests are pending and clears on resolve', async () => {
      const goalsDeferred = createDeferred();
      const summaryDeferred = createDeferred();

      API.get.mockImplementation((url) => {
        if (url === '/goals') return goalsDeferred.promise;
        if (url.startsWith('/goals/summary')) return summaryDeferred.promise;
        return Promise.reject(new Error(`Unexpected GET ${url}`));
      });

      const { container } = renderGoalsPage();

      expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThanOrEqual(3);
      expect(screen.queryByText('Solve 10 Graph Problems')).not.toBeInTheDocument();

      goalsDeferred.resolve({ data: { success: true, data: [TARGET_AUTO_GOAL] } });
      summaryDeferred.resolve({ data: { success: true, data: { completed: 0, total: 1 } } });

      expect(await screen.findByText('Solve 10 Graph Problems')).toBeInTheDocument();
      expect(container.querySelectorAll('.animate-pulse')).toHaveLength(0);
    });

    it('2. renders goals and summary cards accurately after initial load', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_AUTO_GOAL, TASK_OPEN_GOAL, TASK_DONE_GOAL] },
        summary: { success: true, data: { completed: 1, total: 3 } },
      });

      renderGoalsPage();

      expect(await screen.findByText('Weekly Placement Goals')).toBeInTheDocument();
      expect(screen.getByText('Targets (1)')).toBeInTheDocument();
      expect(screen.getByText('Tasks (2)')).toBeInTheDocument();

      expect(screen.getByText('Solve 10 Graph Problems')).toBeInTheDocument();
      expect(screen.getByText('3 / 10')).toBeInTheDocument();
      expect(screen.getByText('7 remaining')).toBeInTheDocument();

      expect(screen.getByText('Refactor Express error middleware')).toBeInTheDocument();
      expect(screen.getByText('45 min')).toBeInTheDocument();
      expect(screen.getByText('Node.js')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Open' })).toHaveAttribute(
        'href',
        'https://github.com/user/repo/pull/12'
      );

      const sprintSection = screen.getByRole('heading', {
        name: 'Overall Weekly Completion',
      }).parentElement;
      expect(within(sprintSection).getByText('1 of 3 done')).toBeInTheDocument();

      const wrapUpSection = screen.getByText('Week Wrap-Up').parentElement;
      expect(within(wrapUpSection).getByText('1 of 3 done')).toBeInTheDocument();

      // Average progress: (30% + 0% + 100%) / 3 = 43%
      expect(screen.getByText('43%')).toBeInTheDocument();
    });

    it('3. displays NetworkErrorState and error toast when GET /goals fails', async () => {
      stubGoalsApis({
        goals: {
          __reject: true,
          err: { response: { data: { message: 'Goals service offline' } } },
        },
      });

      renderGoalsPage();

      expect(await screen.findByText('Could not load weekly goals')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();

      const alerts = await screen.findAllByRole('alert');
      expect(alerts.some((el) => el.textContent.includes('Goals service offline'))).toBe(true);
    });

    it('4. displays NetworkErrorState when GET /goals/summary fails', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_AUTO_GOAL] },
        summary: {
          __reject: true,
          err: { response: { data: { message: 'Summary unavailable' } } },
        },
      });

      renderGoalsPage();

      expect(await screen.findByText('Could not load weekly goals')).toBeInTheDocument();
      const alerts = await screen.findAllByRole('alert');
      expect(alerts.some((el) => el.textContent.includes('Summary unavailable'))).toBe(true);
    });

    it('5. clicking Retry re-fetches goals and summary and renders goals on success', async () => {
      let attempt = 0;
      stubGoalsApis({
        goals: () => {
          attempt += 1;
          if (attempt === 1) {
            return Promise.reject({ response: { data: { message: 'Temporary error' } } });
          }
          return Promise.resolve({ data: { success: true, data: [TARGET_AUTO_GOAL] } });
        },
        summary: { success: true, data: { completed: 0, total: 1 } },
      });

      renderGoalsPage();

      expect(await screen.findByText('Could not load weekly goals')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

      expect(await screen.findByText('Solve 10 Graph Problems')).toBeInTheDocument();
      expect(screen.queryByText('Could not load weekly goals')).not.toBeInTheDocument();
      expect(attempt).toBe(2);
    });

    it('6. renders empty state when there are no active goals', async () => {
      stubGoalsApis({
        goals: { success: true, data: [] },
        summary: { success: true, data: { completed: 0, total: 1 } },
      });

      renderGoalsPage();

      expect(await screen.findByText('No weekly goals active')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Set New Goal' })).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Set New Goal' }));
      expect(await screen.findByRole('heading', { name: 'Create Weekly Goal' })).toBeInTheDocument();
    });

    it('7. uses summary completed/total when summary.total > 0 and falls back to goals otherwise', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_COMPLETED_GOAL, TARGET_AUTO_GOAL] },
        summary: { success: true, data: { completed: 4, total: 6 } },
      });

      const first = renderGoalsPage();

      await screen.findByText('Submit 5 Job Applications');
      const sprintFirst = screen.getByRole('heading', {
        name: 'Overall Weekly Completion',
      }).parentElement;
      const wrapFirst = screen.getByText('Week Wrap-Up').parentElement;
      expect(within(sprintFirst).getByText('4 of 6 done')).toBeInTheDocument();
      expect(within(wrapFirst).getByText('4 of 6 done')).toBeInTheDocument();

      first.unmount();

      stubGoalsApis({
        goals: { success: true, data: [TARGET_COMPLETED_GOAL, TARGET_AUTO_GOAL] },
        summary: { success: true, data: { completed: 0, total: 0 } },
        plan: { success: true, data: { items: [] } },
      });

      renderGoalsPage();

      await screen.findByText('Submit 5 Job Applications');
      const sprintSecond = screen.getByRole('heading', {
        name: 'Overall Weekly Completion',
      }).parentElement;
      const wrapSecond = screen.getByText('Week Wrap-Up').parentElement;
      expect(within(sprintSecond).getByText('1 of 2 done')).toBeInTheDocument();
      expect(within(wrapSecond).getByText('1 of 2 done')).toBeInTheDocument();
    });
  });

  // ── B. Weekly plan ─────────────────────────────────────────────────────────
  describe('B. Weekly plan', () => {
    it('8. automatically loads the current plan when summary.total is zero', async () => {
      stubGoalsApis({
        goals: { success: true, data: [] },
        summary: { success: true, data: { completed: 0, total: 0 } },
        plan: { success: true, data: { items: SUGGESTED_PLAN_ITEMS } },
      });

      renderGoalsPage();

      expect(await screen.findByText('Suggested Weekly Plan')).toBeInTheDocument();
      expect(screen.getByText("This week's plan • MERN Developer")).toBeInTheDocument();
      expect(screen.getByText('Solve 8 Practice Problems')).toBeInTheDocument();
      expect(screen.getByText('4-week average pace + 20%')).toBeInTheDocument();
      expect(screen.getByText('Build JWT Auth Middleware Lab')).toBeInTheDocument();
      expect(screen.getByText('Weakest skill: Node.js')).toBeInTheDocument();

      expect(API.get).toHaveBeenCalledWith('/goals/plan?week=current');
    });

    it('9. pre-selects all suggested weekly plan items by default', async () => {
      stubGoalsApis({
        goals: { success: true, data: [] },
        summary: { success: true, data: { completed: 0, total: 0 } },
        plan: { success: true, data: { items: SUGGESTED_PLAN_ITEMS } },
      });

      renderGoalsPage();

      const firstCb = await screen.findByRole('checkbox', {
        name: 'Include Solve 8 Practice Problems',
      });
      const secondCb = screen.getByRole('checkbox', {
        name: 'Include Build JWT Auth Middleware Lab',
      });

      expect(firstCb).toBeChecked();
      expect(secondCb).toBeChecked();
    });

    it('10. unchecking an item and accepting sends only selected items', async () => {
      stubGoalsApis({
        goals: { success: true, data: [] },
        summary: { success: true, data: { completed: 0, total: 0 } },
        plan: { success: true, data: { items: SUGGESTED_PLAN_ITEMS } },
      });
      API.post.mockResolvedValue({
        data: { success: true, createdCount: 1, skippedCount: 0, data: [] },
      });

      renderGoalsPage();

      const firstCb = await screen.findByRole('checkbox', {
        name: 'Include Solve 8 Practice Problems',
      });
      fireEvent.click(firstCb);
      expect(firstCb).not.toBeChecked();

      fireEvent.click(screen.getByRole('button', { name: 'Add to my week' }));

      await waitFor(() => {
        expect(API.post).toHaveBeenCalledWith('/goals/plan/accept', {
          week: 'current',
          items: [SUGGESTED_PLAN_ITEMS[1]],
        });
      });
    });

    it('11. selecting no items displays validation toast and does not call POST', async () => {
      stubGoalsApis({
        goals: { success: true, data: [] },
        summary: { success: true, data: { completed: 0, total: 0 } },
        plan: { success: true, data: { items: SUGGESTED_PLAN_ITEMS } },
      });

      renderGoalsPage();

      fireEvent.click(
        await screen.findByRole('checkbox', { name: 'Include Solve 8 Practice Problems' })
      );
      fireEvent.click(
        screen.getByRole('checkbox', { name: 'Include Build JWT Auth Middleware Lab' })
      );
      fireEvent.click(screen.getByRole('button', { name: 'Add to my week' }));

      expect(
        await screen.findByText('Select at least one item to add to your week.')
      ).toBeInTheDocument();
      expect(API.post).not.toHaveBeenCalled();
    });

    it('12. clicking Plan next week loads /goals/plan?week=next', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_AUTO_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
        plan: { success: true, data: { items: SUGGESTED_PLAN_ITEMS } },
      });

      renderGoalsPage();
      await screen.findByText('Solve 10 Graph Problems');

      fireEvent.click(screen.getByRole('button', { name: 'Plan next week' }));

      expect(await screen.findByText("Next week's plan • MERN Developer")).toBeInTheDocument();
      expect(API.get).toHaveBeenCalledWith('/goals/plan?week=next');
    });

    it('13. accepting the next-week plan sends week: "next"', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_AUTO_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
        plan: { success: true, data: { items: SUGGESTED_PLAN_ITEMS } },
      });
      API.post.mockResolvedValue({
        data: { success: true, createdCount: 2, skippedCount: 0, data: [] },
      });

      renderGoalsPage();
      await screen.findByText('Solve 10 Graph Problems');

      fireEvent.click(screen.getByRole('button', { name: 'Plan next week' }));
      await screen.findByText("Next week's plan • MERN Developer");

      fireEvent.click(screen.getByRole('button', { name: 'Add to my week' }));

      await waitFor(() => {
        expect(API.post).toHaveBeenCalledWith('/goals/plan/accept', {
          week: 'next',
          items: SUGGESTED_PLAN_ITEMS,
        });
      });
      expect(await screen.findByText('Added 2 goal(s) to next week!')).toBeInTheDocument();
    });

    it('14. successful plan acceptance closes the plan card and refetches goals and summary', async () => {
      let fetchedAfterAccept = false;
      stubGoalsApis({
        goals: () =>
          Promise.resolve({
            data: {
              success: true,
              data: fetchedAfterAccept ? [TARGET_AUTO_GOAL] : [],
            },
          }),
        summary: () =>
          Promise.resolve({
            data: {
              success: true,
              data: fetchedAfterAccept ? { completed: 0, total: 1 } : { completed: 0, total: 0 },
            },
          }),
        plan: { success: true, data: { items: SUGGESTED_PLAN_ITEMS } },
      });

      API.post.mockImplementation(async () => {
        fetchedAfterAccept = true;
        return { data: { success: true, createdCount: 2, skippedCount: 0, data: [TARGET_AUTO_GOAL] } };
      });

      renderGoalsPage();
      await screen.findByText('Suggested Weekly Plan');

      fireEvent.click(screen.getByRole('button', { name: 'Add to my week' }));

      expect(await screen.findByText('Solve 10 Graph Problems')).toBeInTheDocument();
      expect(screen.queryByText('Suggested Weekly Plan')).not.toBeInTheDocument();

      const goalCalls = API.get.mock.calls.filter(([u]) => u === '/goals');
      const summaryCalls = API.get.mock.calls.filter(([u]) => u.startsWith('/goals/summary'));
      expect(goalCalls.length).toBeGreaterThanOrEqual(2);
      expect(summaryCalls.length).toBeGreaterThanOrEqual(2);
    });
  });

  // ── C. Template browser ────────────────────────────────────────────────────
  describe('C. Template browser', () => {
    it('15. opening Browse templates loads templates for the active domain', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_AUTO_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
        templates: { success: true, data: MERN_TEMPLATES },
      });

      renderGoalsPage();
      await screen.findByText('Solve 10 Graph Problems');

      fireEvent.click(screen.getAllByRole('button', { name: 'Browse templates' })[0]);

      const drawer = await screen.findByRole('dialog', { name: 'Browse goal templates' });
      expect(within(drawer).getByText('Browse Goal Templates')).toBeInTheDocument();
      expect(await within(drawer).findByText('Build Custom React Hooks Utility')).toBeInTheDocument();
      expect(API.get).toHaveBeenCalledWith('/goals/templates?domain=mern');
    });

    it('16. changing domain, level, and skill filters sends expected query parameters', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_AUTO_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
        templates: { success: true, data: MERN_TEMPLATES },
      });

      renderGoalsPage();
      await screen.findByText('Solve 10 Graph Problems');

      fireEvent.click(screen.getAllByRole('button', { name: 'Browse templates' })[0]);
      const drawer = await screen.findByRole('dialog', { name: 'Browse goal templates' });
      await within(drawer).findByText('Solve 8 Practice Problems');

      const levelSelect = within(drawer).getByRole('combobox', {
        name: 'Filter templates by level',
      });
      fireEvent.change(levelSelect, { target: { value: 'intermediate' } });

      await waitFor(() => {
        expect(API.get).toHaveBeenCalledWith('/goals/templates?domain=mern&level=intermediate');
      });

      const skillSelect = within(drawer).getByRole('combobox', {
        name: 'Filter templates by skill',
      });
      fireEvent.change(skillSelect, { target: { value: 'React' } });

      await waitFor(() => {
        expect(API.get).toHaveBeenCalledWith(
          '/goals/templates?domain=mern&level=intermediate&skill=React'
        );
      });

      const domainSelect = within(drawer).getByRole('combobox', {
        name: 'Filter templates by domain',
      });
      fireEvent.change(domainSelect, { target: { value: 'data_analyst' } });

      await waitFor(() => {
        expect(API.get).toHaveBeenCalledWith(
          '/goals/templates?domain=data_analyst&level=intermediate'
        );
      });
    });

    it('17. adding a template sends the correct POST /goals/plan/accept payload', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_AUTO_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
        templates: { success: true, data: MERN_TEMPLATES },
      });
      API.post.mockResolvedValue({ data: { success: true, createdCount: 1, skippedCount: 0 } });

      renderGoalsPage();
      await screen.findByText('Solve 10 Graph Problems');

      fireEvent.click(screen.getAllByRole('button', { name: 'Browse templates' })[0]);
      const drawer = await screen.findByRole('dialog', { name: 'Browse goal templates' });
      await within(drawer).findByText('Build Custom React Hooks Utility');

      const addButtons = within(drawer).getAllByRole('button', { name: 'Add' });
      fireEvent.click(addButtons[1]);

      await waitFor(() => {
        expect(API.post).toHaveBeenCalledWith('/goals/plan/accept', {
          week: 'current',
          items: [
            {
              templateKey: 'mern-react-hooks',
              kind: 'task',
              metric: 'custom',
              target: 1,
              topic: '',
              title: 'Build Custom React Hooks Utility',
              description: 'Create reusable debouncing and fetch hooks.',
              estimatedMinutes: 60,
              focusSkills: ['React'],
            },
          ],
        });
      });
    });

    it('18. handles createdCount > 0 with a success toast, closes drawer, and refetches', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_AUTO_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
        templates: { success: true, data: MERN_TEMPLATES },
      });
      API.post.mockResolvedValue({ data: { success: true, createdCount: 1, skippedCount: 0 } });

      renderGoalsPage();
      await screen.findByText('Solve 10 Graph Problems');

      fireEvent.click(screen.getAllByRole('button', { name: 'Browse templates' })[0]);
      const drawer = await screen.findByRole('dialog', { name: 'Browse goal templates' });
      await within(drawer).findByText('Solve 8 Practice Problems');

      fireEvent.click(within(drawer).getAllByRole('button', { name: 'Add' })[0]);

      expect(
        await screen.findByText('Added "Solve 8 Practice Problems" to your week!')
      ).toBeInTheDocument();
      expect(screen.queryByRole('dialog', { name: 'Browse goal templates' })).not.toBeInTheDocument();
      expect(API.get.mock.calls.filter(([u]) => u === '/goals').length).toBeGreaterThanOrEqual(2);
    });

    it('19. handles createdCount === 0 with an informational toast and closes drawer', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_AUTO_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
        templates: { success: true, data: MERN_TEMPLATES },
      });
      API.post.mockResolvedValue({ data: { success: true, createdCount: 0, skippedCount: 1 } });

      renderGoalsPage();
      await screen.findByText('Solve 10 Graph Problems');

      fireEvent.click(screen.getAllByRole('button', { name: 'Browse templates' })[0]);
      const drawer = await screen.findByRole('dialog', { name: 'Browse goal templates' });
      await within(drawer).findByText('Solve 8 Practice Problems');

      fireEvent.click(within(drawer).getAllByRole('button', { name: 'Add' })[0]);

      expect(
        await screen.findByText('"Solve 8 Practice Problems" is already in this week.')
      ).toBeInTheDocument();
      expect(screen.queryByRole('dialog', { name: 'Browse goal templates' })).not.toBeInTheDocument();
    });
  });

  // ── D. Task interactions ───────────────────────────────────────────────────
  describe('D. Task interactions', () => {
    it('20. completing a task sends POST /goals/:id/complete with completed: true and refetches', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TASK_OPEN_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
      });
      API.post.mockResolvedValue({ data: { success: true, data: { ...TASK_OPEN_GOAL, status: 'Completed' } } });

      renderGoalsPage();

      const checkbox = await screen.findByRole('checkbox', {
        name: 'Mark task "Refactor Express error middleware" as completed',
      });
      expect(checkbox).not.toBeChecked();

      fireEvent.click(checkbox);

      await waitFor(() => {
        expect(API.post).toHaveBeenCalledWith(`/goals/${TASK_OPEN_GOAL._id}/complete`, {
          completed: true,
          proofUrl: '',
        });
      });
      expect(
        await screen.findByText('Completed "Refactor Express error middleware"!')
      ).toBeInTheDocument();
      expect(API.get.mock.calls.filter(([u]) => u === '/goals').length).toBeGreaterThanOrEqual(2);
    });

    it('21. reopening a completed task sends completed: false', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TASK_DONE_GOAL] },
        summary: { success: true, data: { completed: 1, total: 1 } },
      });
      API.post.mockResolvedValue({ data: { success: true, data: { ...TASK_DONE_GOAL, status: 'In Progress' } } });

      renderGoalsPage();

      const checkbox = await screen.findByRole('checkbox', {
        name: 'Mark task "Audit React memoization" as completed',
      });
      expect(checkbox).toBeChecked();

      fireEvent.click(checkbox);

      await waitFor(() => {
        expect(API.post).toHaveBeenCalledWith(`/goals/${TASK_DONE_GOAL._id}/complete`, {
          completed: false,
          proofUrl: 'https://github.com/user/repo/pull/12',
        });
      });
      expect(await screen.findByText('Reopened "Audit React memoization"')).toBeInTheDocument();
    });

    it('22. saving a proof URL sends PUT /goals/:id with proofUrl and refetches', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TASK_OPEN_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
      });
      API.put.mockResolvedValue({ data: { success: true, data: TASK_OPEN_GOAL } });

      renderGoalsPage();

      const proofInput = await screen.findByRole('textbox', {
        name: 'Proof URL for Refactor Express error middleware',
      });
      fireEvent.change(proofInput, {
        target: { value: 'https://github.com/user/repo/pull/42' },
      });

      fireEvent.click(screen.getByRole('button', { name: 'Save link' }));

      await waitFor(() => {
        expect(API.put).toHaveBeenCalledWith(`/goals/${TASK_OPEN_GOAL._id}`, {
          proofUrl: 'https://github.com/user/repo/pull/42',
        });
      });
      expect(await screen.findByText('Proof link saved!')).toBeInTheDocument();
      expect(API.get.mock.calls.filter(([u]) => u === '/goals').length).toBeGreaterThanOrEqual(2);
    });

    it('23. task completion and proof link API failures display error toasts', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TASK_OPEN_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
      });
      API.post.mockRejectedValue({
        response: { data: { message: 'Could not toggle task status' } },
      });
      API.put.mockRejectedValue({
        response: { data: { message: 'Invalid proof URL format' } },
      });

      renderGoalsPage();

      fireEvent.click(
        await screen.findByRole('checkbox', {
          name: 'Mark task "Refactor Express error middleware" as completed',
        })
      );
      expect(await screen.findByText('Could not toggle task status')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Save link' }));
      expect(await screen.findByText('Invalid proof URL format')).toBeInTheDocument();
    });
  });

  // ── E. Target and manual goals ─────────────────────────────────────────────
  describe('E. Target and manual goals', () => {
    it('24. clicking +1 Done increments progress via PUT and shows toast', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_MANUAL_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
      });
      API.put.mockResolvedValue({
        data: { success: true, data: { ...TARGET_MANUAL_GOAL, currentProgress: 3 } },
      });

      renderGoalsPage();

      fireEvent.click(await screen.findByRole('button', { name: '+1 Done' }));

      await waitFor(() => {
        expect(API.put).toHaveBeenCalledWith(
          `/goals/${TARGET_MANUAL_GOAL._id}`,
          expect.objectContaining({
            _id: TARGET_MANUAL_GOAL._id,
            currentProgress: 3,
          })
        );
      });
      expect(
        await screen.findByText('Incremented "Review System Design Notes" to 3/5')
      ).toBeInTheDocument();
      expect(API.get.mock.calls.filter(([u]) => u === '/goals').length).toBeGreaterThanOrEqual(2);
    });

    it('25. manual increment caps at target and replaces +1 Done once completed', async () => {
      let capped = false;
      stubGoalsApis({
        goals: () =>
          Promise.resolve({
            data: {
              success: true,
              data: [
                capped
                  ? { ...TARGET_NEAR_CAP_GOAL, currentProgress: 5, status: 'Completed' }
                  : TARGET_NEAR_CAP_GOAL,
              ],
            },
          }),
        summary: { success: true, data: { completed: 0, total: 1 } },
      });
      API.put.mockImplementation(async () => {
        capped = true;
        return {
          data: {
            success: true,
            data: { ...TARGET_NEAR_CAP_GOAL, currentProgress: 5, status: 'Completed' },
          },
        };
      });

      renderGoalsPage();

      fireEvent.click(await screen.findByRole('button', { name: '+1 Done' }));

      await waitFor(() => {
        expect(API.put).toHaveBeenCalledWith(
          `/goals/${TARGET_NEAR_CAP_GOAL._id}`,
          expect.objectContaining({ currentProgress: 5 })
        );
      });

      expect(await screen.findByText('5 / 5')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: '+1 Done' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Repeat for next week' })).toBeInTheDocument();
    });

    it('26. completed and expired target goals display Repeat for next week while active ones do not', async () => {
      stubGoalsApis({
        goals: {
          success: true,
          data: [TARGET_COMPLETED_GOAL, TARGET_EXPIRED_GOAL, TARGET_AUTO_GOAL],
        },
        summary: { success: true, data: { completed: 1, total: 3 } },
      });

      renderGoalsPage();

      await screen.findByText('Submit 5 Job Applications');

      const completedCard = screen.getByText('Submit 5 Job Applications').closest('div').parentElement;
      const expiredCard = screen.getByText('Revise Dynamic Programming').closest('div').parentElement;
      const activeCard = screen.getByText('Solve 10 Graph Problems').closest('div').parentElement;

      expect(within(completedCard).getByText('Completed')).toBeInTheDocument();
      expect(
        within(completedCard).getByRole('button', { name: 'Repeat for next week' })
      ).toBeInTheDocument();

      expect(within(expiredCard).getByText('Expired')).toBeInTheDocument();
      expect(
        within(expiredCard).getByRole('button', { name: 'Repeat for next week' })
      ).toBeInTheDocument();

      expect(within(activeCard).getByText('Auto-tracked')).toBeInTheDocument();
      expect(
        within(activeCard).queryByRole('button', { name: 'Repeat for next week' })
      ).not.toBeInTheDocument();
    });

    it('27. clicking Repeat for next week calls POST /goals/:id/repeat and refetches', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_COMPLETED_GOAL] },
        summary: { success: true, data: { completed: 1, total: 1 } },
      });
      API.post.mockResolvedValue({ data: { success: true, data: { ...TARGET_COMPLETED_GOAL, _id: 'goal-rep' } } });

      renderGoalsPage();

      fireEvent.click(await screen.findByRole('button', { name: 'Repeat for next week' }));

      await waitFor(() => {
        expect(API.post).toHaveBeenCalledWith(`/goals/${TARGET_COMPLETED_GOAL._id}/repeat`);
      });
      expect(
        await screen.findByText('Repeated "Submit 5 Job Applications" for next week!')
      ).toBeInTheDocument();
      expect(API.get.mock.calls.filter(([u]) => u === '/goals').length).toBeGreaterThanOrEqual(2);
    });
  });

  // ── F. Create, edit and delete ─────────────────────────────────────────────
  describe('F. Create, edit and delete', () => {
    it('28. creates a goal with the expected POST payload', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_AUTO_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
      });
      API.post.mockResolvedValue({ data: { success: true, data: { _id: 'new-1' } } });

      renderGoalsPage();
      await screen.findByText('Solve 10 Graph Problems');

      fireEvent.click(screen.getByRole('button', { name: 'Set new weekly goal' }));
      const { dialog, titleInput, metricSelect, categorySelect, targetInput, deadlineInput } =
        getGoalFormControls();

      fireEvent.change(titleInput, { target: { value: 'Solve 6 Graph Problems' } });
      fireEvent.change(metricSelect, { target: { value: 'sheet_topic_solved' } });

      const topicInput = within(dialog).getByPlaceholderText('e.g. Graphs or Window functions');
      fireEvent.change(topicInput, { target: { value: 'Graphs' } });
      fireEvent.change(categorySelect, { target: { value: 'Skills' } });
      fireEvent.change(targetInput, { target: { value: '6' } });
      fireEvent.change(deadlineInput, { target: { value: '2099-05-01' } });

      fireEvent.click(within(dialog).getByRole('button', { name: 'Create Goal' }));

      await waitFor(() => {
        expect(API.post).toHaveBeenCalledWith('/goals', {
          title: 'Solve 6 Graph Problems',
          category: 'Skills',
          kind: 'auto',
          metric: 'sheet_topic_solved',
          topic: 'Graphs',
          target: 6,
          currentProgress: 0,
          weekEnd: '2099-05-01',
        });
      });
    });

    it('29. successful creation closes the modal, shows toast, and refetches', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_AUTO_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
      });
      API.post.mockResolvedValue({ data: { success: true, data: { _id: 'new-2' } } });

      renderGoalsPage();
      await screen.findByText('Solve 10 Graph Problems');

      fireEvent.click(screen.getByRole('button', { name: 'Set new weekly goal' }));
      const { dialog, titleInput } = getGoalFormControls();
      fireEvent.change(titleInput, { target: { value: 'Finish React Sprint' } });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Create Goal' }));

      expect(await screen.findByText('New weekly goal created!')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(API.get.mock.calls.filter(([u]) => u === '/goals').length).toBeGreaterThanOrEqual(2);
    });

    it('30. blank title validation displays error message and prevents POST submission', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_AUTO_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
      });

      renderGoalsPage();
      await screen.findByText('Solve 10 Graph Problems');

      fireEvent.click(screen.getByRole('button', { name: 'Set new weekly goal' }));
      const { dialog, titleInput } = getGoalFormControls();
      fireEvent.change(titleInput, { target: { value: '   ' } });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Create Goal' }));

      expect(await within(dialog).findByText('Goal title is required')).toBeInTheDocument();
      expect(API.post).not.toHaveBeenCalled();
    });

    it('31. target below 1 validation displays error message and prevents POST submission', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_AUTO_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
      });

      renderGoalsPage();
      await screen.findByText('Solve 10 Graph Problems');

      fireEvent.click(screen.getByRole('button', { name: 'Set new weekly goal' }));
      const { dialog, titleInput, targetInput } = getGoalFormControls();
      fireEvent.change(titleInput, { target: { value: 'Valid Goal Title' } });
      fireEvent.change(targetInput, { target: { value: '' } });

      fireEvent.submit(dialog.querySelector('form'));

      expect(await within(dialog).findByText('Target must be at least 1')).toBeInTheDocument();
      expect(API.post).not.toHaveBeenCalled();
    });

    it('32. edit modal pre-populates existing goal information', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_MANUAL_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
      });

      renderGoalsPage();

      fireEvent.click(
        await screen.findByRole('button', { name: 'Edit goal Review System Design Notes' })
      );

      expect(await screen.findByRole('heading', { name: 'Edit Weekly Goal' })).toBeInTheDocument();
      const { dialog, titleInput, metricSelect, categorySelect, targetInput, deadlineInput } =
        getGoalFormControls();

      expect(titleInput).toHaveValue('Review System Design Notes');
      expect(metricSelect).toHaveValue('custom');
      expect(categorySelect).toHaveValue('Learning');
      expect(targetInput).toHaveValue(5);
      expect(deadlineInput).toHaveValue('2099-12-31');

      const progressInput = within(
        within(dialog).getByText('Current Progress').parentElement
      ).getByRole('spinbutton');
      expect(progressInput).toHaveValue(2);
    });

    it('33. editing sends the correct PUT /goals/:id payload and refetches', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_MANUAL_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
      });
      API.put.mockResolvedValue({ data: { success: true, data: TARGET_MANUAL_GOAL } });

      renderGoalsPage();

      fireEvent.click(
        await screen.findByRole('button', { name: 'Edit goal Review System Design Notes' })
      );

      const { dialog, titleInput, targetInput } = getGoalFormControls();
      fireEvent.change(titleInput, { target: { value: 'Updated System Design Notes' } });
      fireEvent.change(targetInput, { target: { value: '7' } });

      fireEvent.click(within(dialog).getByRole('button', { name: 'Save Changes' }));

      await waitFor(() => {
        expect(API.put).toHaveBeenCalledWith(`/goals/${TARGET_MANUAL_GOAL._id}`, {
          title: 'Updated System Design Notes',
          category: 'Learning',
          kind: 'custom',
          metric: 'custom',
          topic: '',
          target: 7,
          currentProgress: 2,
          weekEnd: '2099-12-31',
        });
      });

      expect(await screen.findByText('Goal updated!')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(API.get.mock.calls.filter(([u]) => u === '/goals').length).toBeGreaterThanOrEqual(2);
    });

    it('34. switching a custom goal to a non-custom metric sets kind to "auto"', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_MANUAL_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
      });
      API.put.mockResolvedValue({ data: { success: true, data: TARGET_MANUAL_GOAL } });

      renderGoalsPage();

      fireEvent.click(
        await screen.findByRole('button', { name: 'Edit goal Review System Design Notes' })
      );

      const { dialog, metricSelect } = getGoalFormControls();
      fireEvent.change(metricSelect, { target: { value: 'applications_added' } });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Save Changes' }));

      await waitFor(() => {
        expect(API.put).toHaveBeenCalledWith(
          `/goals/${TARGET_MANUAL_GOAL._id}`,
          expect.objectContaining({
            metric: 'applications_added',
            kind: 'auto',
          })
        );
      });
    });

    it('35. API failure during editing keeps the modal open and displays an error toast', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_MANUAL_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
      });
      API.put.mockRejectedValue({
        response: { data: { message: 'Goal update rejected by server' } },
      });

      renderGoalsPage();

      fireEvent.click(
        await screen.findByRole('button', { name: 'Edit goal Review System Design Notes' })
      );

      const { dialog } = getGoalFormControls();
      fireEvent.click(within(dialog).getByRole('button', { name: 'Save Changes' }));

      expect(await screen.findByText('Goal update rejected by server')).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Edit Weekly Goal' })).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: 'Save Changes' })).toBeEnabled();
    });

    it('36. clicking delete opens the confirmation dialog', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_AUTO_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
      });

      renderGoalsPage();

      fireEvent.click(
        await screen.findByRole('button', { name: 'Delete goal Solve 10 Graph Problems' })
      );

      expect(await screen.findByText('Delete Weekly Goal?')).toBeInTheDocument();
      expect(screen.getByText('Delete this goal? This cannot be undone.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
    });

    it('37. confirming deletion sends DELETE /goals/:id, shows toast, and refetches', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_AUTO_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
      });
      API.delete.mockResolvedValue({ data: { success: true } });

      renderGoalsPage();

      fireEvent.click(
        await screen.findByRole('button', { name: 'Delete goal Solve 10 Graph Problems' })
      );

      fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));

      await waitFor(() => {
        expect(API.delete).toHaveBeenCalledWith(`/goals/${TARGET_AUTO_GOAL._id}`);
      });
      expect(await screen.findByText('Goal deleted!')).toBeInTheDocument();
      expect(screen.queryByText('Delete Weekly Goal?')).not.toBeInTheDocument();
      expect(API.get.mock.calls.filter(([u]) => u === '/goals').length).toBeGreaterThanOrEqual(2);
    });

    it('38. cancelling deletion closes dialog and does not call DELETE', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_AUTO_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
      });

      renderGoalsPage();

      fireEvent.click(
        await screen.findByRole('button', { name: 'Delete goal Solve 10 Graph Problems' })
      );
      await screen.findByText('Delete Weekly Goal?');

      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

      expect(screen.queryByText('Delete Weekly Goal?')).not.toBeInTheDocument();
      expect(API.delete).not.toHaveBeenCalled();
    });
  });

  // ── G. Domain behavior ─────────────────────────────────────────────────────
  describe('G. Domain behavior', () => {
    it('39. MERN domain uses MERN-specific templates and skills in Browse Templates', async () => {
      stubGoalsApis({
        goals: { success: true, data: [] },
        summary: { success: true, data: { completed: 0, total: 0 } },
        plan: { success: true, data: { items: SUGGESTED_PLAN_ITEMS } },
        templates: { success: true, data: MERN_TEMPLATES },
      });

      renderGoalsPage();

      expect(await screen.findByText("This week's plan • MERN Developer")).toBeInTheDocument();

      fireEvent.click(screen.getAllByRole('button', { name: 'Browse templates' })[0]);
      const drawer = await screen.findByRole('dialog', { name: 'Browse goal templates' });
      await within(drawer).findByText('Build Custom React Hooks Utility');

      expect(API.get).toHaveBeenCalledWith('/goals/templates?domain=mern');
      const skillSelect = within(drawer).getByRole('combobox', {
        name: 'Filter templates by skill',
      });
      expect(within(skillSelect).getByRole('option', { name: 'React' })).toBeInTheDocument();
      expect(within(skillSelect).getByRole('option', { name: 'Node.js' })).toBeInTheDocument();
      expect(within(skillSelect).queryByRole('option', { name: 'Power BI' })).not.toBeInTheDocument();
    });

    it('40. Data Analyst domain uses Analyst-specific templates and skills', async () => {
      useAuth.mockReturnValue({
        user: {
          _id: 'user-2',
          name: 'Analyst User',
          domain: 'data_analyst',
          targetRole: 'Data Analyst',
        },
      });

      stubGoalsApis({
        goals: { success: true, data: [] },
        summary: { success: true, data: { completed: 0, total: 0 } },
        plan: { success: true, data: { items: [] } },
        templates: { success: true, data: ANALYST_TEMPLATES },
      });

      renderGoalsPage();

      expect(await screen.findByText("This week's plan • Data Analyst")).toBeInTheDocument();

      fireEvent.click(screen.getAllByRole('button', { name: 'Browse templates' })[0]);
      const drawer = await screen.findByRole('dialog', { name: 'Browse goal templates' });
      await within(drawer).findByText('Master SQL Window Functions');

      expect(API.get).toHaveBeenCalledWith('/goals/templates?domain=data_analyst');
      const skillSelect = within(drawer).getByRole('combobox', {
        name: 'Filter templates by skill',
      });
      expect(within(skillSelect).getByRole('option', { name: 'Power BI' })).toBeInTheDocument();
      expect(
        within(skillSelect).getByRole('option', { name: 'Python (pandas)' })
      ).toBeInTheDocument();
      expect(within(skillSelect).queryByRole('option', { name: 'React' })).not.toBeInTheDocument();
    });

    it('41. changing user.domain triggers fresh fetches and updates the template domain filter', async () => {
      stubGoalsApis({
        goals: { success: true, data: [TARGET_AUTO_GOAL] },
        summary: { success: true, data: { completed: 0, total: 1 } },
        templates: (url) =>
          Promise.resolve({
            data: {
              success: true,
              data: url.includes('domain=data_analyst') ? ANALYST_TEMPLATES : MERN_TEMPLATES,
            },
          }),
      });

      const { rerender } = renderGoalsPage();
      await screen.findByText('Solve 10 Graph Problems');

      const initialGoalsCalls = API.get.mock.calls.filter(([u]) => u === '/goals').length;

      useAuth.mockReturnValue({
        user: {
          _id: 'user-1',
          name: 'Test Dev',
          domain: 'data_analyst',
          targetRole: 'Data Analyst',
        },
      });

      rerender(
        <ToastProvider>
          <Goals />
        </ToastProvider>
      );

      await waitFor(() => {
        expect(API.get.mock.calls.filter(([u]) => u === '/goals').length).toBeGreaterThan(
          initialGoalsCalls
        );
      });

      fireEvent.click(screen.getAllByRole('button', { name: 'Browse templates' })[0]);
      const drawer = await screen.findByRole('dialog', { name: 'Browse goal templates' });

      expect(await within(drawer).findByText('Design Executive KPI Dashboard')).toBeInTheDocument();
      expect(API.get).toHaveBeenCalledWith('/goals/templates?domain=data_analyst');
      expect(
        within(drawer).getByRole('combobox', { name: 'Filter templates by domain' })
      ).toHaveValue('data_analyst');
    });
  });
});
