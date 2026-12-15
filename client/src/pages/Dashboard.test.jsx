import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import Dashboard from './Dashboard';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';

vi.mock('../api/axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

const RouteProbe = () => {
  const location = useLocation();
  return <div>{`Route: ${location.pathname}${location.search}`}</div>;
};

const renderDashboardPage = (initialEntries = ['/dashboard']) =>
  render(
    <MemoryRouter initialEntries={initialEntries}>
      <ToastProvider>
        <Routes>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/dsa" element={<RouteProbe />} />
          <Route path="/applications" element={<RouteProbe />} />
          <Route path="/goals" element={<RouteProbe />} />
          <Route path="/skills" element={<RouteProbe />} />
          <Route path="/interview" element={<RouteProbe />} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>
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

const buildMernDashboardData = (overrides = {}) => ({
  user: {
    _id: 'user-1',
    name: 'Aarav',
    email: 'aarav@example.com',
    domain: 'mern',
    targetRole: 'MERN Developer',
    targets: { dsaProblems: 150 },
    ...overrides.user,
  },
  readiness: {
    hasSufficientData: true,
    overallReadiness: 78,
    domain: 'mern',
    domainName: 'MERN Developer',
    practiceLabel: 'DSA',
    skillsScore: 72,
    breakdown: {
      practice: 70,
      skills: 72,
      projects: 85,
      applications: 80,
    },
    calculationDetails: {
      weightedSum: 77.6,
      finalTotal: 78,
      totalWeight: 1,
      areas: [
        {
          key: 'practice',
          area: 'DSA',
          score: 70,
          weight: 0.3,
          weightPercentage: '30%',
          contribution: 21,
          explanation: 'Solved 28/150 problems',
        },
        {
          key: 'skills',
          area: 'Core & Domain Skills',
          score: 72,
          weight: 0.25,
          weightPercentage: '25%',
          contribution: 18,
          explanation: 'Evaluated across MERN core skills',
        },
      ],
    },
    skillGaps: [
      {
        skillName: 'Node.js',
        currentLevel: 45,
        requiredLevel: 75,
        gap: 30,
        priority: 'High Priority',
      },
      {
        skillName: 'React',
        currentLevel: 80,
        requiredLevel: 75,
        gap: 0,
        priority: 'Strong',
      },
    ],
    ...overrides.readiness,
  },
  suggestions: [
    {
      id: 'sug-1',
      type: 'Weakest Topic',
      priority: 'High',
      message: 'Practice Dynamic Programming patterns.',
      actionUrl: '/dsa',
      actionLabel: 'Practice DSA',
    },
    {
      id: 'sug-2',
      type: 'Skill Gap',
      priority: 'Medium',
      message: 'Build a Node.js project to close gap.',
      actionUrl: '/skills',
      actionLabel: 'View Skill Evidence',
    },
  ],
  upcomingInterviews: [
    {
      roundId: 'round-1',
      company: 'Google',
      roundName: 'Technical Interview 2',
      date: '2099-05-15T00:00:00.000Z',
    },
  ],
  dsaSummary: {
    total: 40,
    solved: 28,
    target: 150,
    easy: 12,
    medium: 10,
    hard: 6,
    ...overrides.dsaSummary,
  },
  projectSummary: {
    total: 4,
    completed: 2,
    inProgress: 1,
    planning: 1,
    ...overrides.projectSummary,
  },
  applicationSummary: {
    total: 6,
    applied: 2,
    onlineAssessment: 1,
    interview: 2,
    selected: 1,
    rejected: 0,
    ...overrides.applicationSummary,
  },
  weeklyGoals: [
    {
      _id: 'g-1',
      title: 'Solve 5 DP problems',
      kind: 'auto',
      status: 'In Progress',
      currentProgress: 2,
      target: 5,
    },
    {
      _id: 'g-2',
      title: 'Build REST API',
      kind: 'task',
      status: 'In Progress',
      currentProgress: 0,
      target: 1,
    },
    {
      _id: 'g-3',
      title: 'Completed task goal',
      kind: 'task',
      status: 'Completed',
      currentProgress: 1,
      target: 1,
    },
    {
      _id: 'g-4',
      title: 'Auto goal hitting target',
      kind: 'auto',
      status: 'In Progress',
      currentProgress: 5,
      target: 5,
    },
  ],
  interviewSummary: {
    needsRevisionCount: 3,
    averageQuizScore: 62,
    weakestTopics: [{ topic: 'Python (pandas)', accuracy: 45 }],
  },
  readinessHistory: [{ score: 72 }, { score: 75 }, { score: 78 }],
  readinessWeeklyChange: 6,
  ...overrides,
});

const DEFAULT_HEATMAP = {
  activeDays: 3,
  totalSolved: 6,
  heatmapData: [
    { date: '2026-01-01', count: 1 },
    { date: '2026-01-02', count: 0 },
    { date: '2026-01-03', count: 2 },
    { date: '2026-01-04', count: 3 },
  ],
};

const DEFAULT_ACTIVITIES = [
  {
    _id: 'act-1',
    type: 'problem',
    action: 'completed',
    message: 'Solved Two Sum',
    createdAt: new Date().toISOString(),
  },
];

const stubDashboardGets = ({
  dashboard = { success: true, data: buildMernDashboardData() },
  heatmap = { success: true, data: DEFAULT_HEATMAP },
  activity = { success: true, data: DEFAULT_ACTIVITIES },
} = {}) => {
  API.get.mockImplementation((url) => {
    if (url === '/dashboard') {
      return dashboard instanceof Error || dashboard?.__reject
        ? Promise.reject(dashboard.err || dashboard)
        : Promise.resolve({ data: dashboard });
    }
    if (url === '/dashboard/heatmap') {
      return heatmap instanceof Error || heatmap?.__reject
        ? Promise.reject(heatmap.err || heatmap)
        : Promise.resolve({ data: heatmap });
    }
    if (url === '/activity?limit=6') {
      return activity instanceof Error || activity?.__reject
        ? Promise.reject(activity.err || activity)
        : Promise.resolve({ data: activity });
    }
    return Promise.reject(new Error(`Unexpected GET ${url}`));
  });
};

describe('Dashboard page', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useAuth.mockReturnValue({
      user: { _id: 'user-1', name: 'Aarav', domain: 'mern', targetRole: 'MERN Developer' },
    });
  });

  // ── Phase 1: Loading and rendering ─────────────────────────────────────────
  describe('Phase 1: Loading and rendering', () => {
    it('renders main dashboard skeletons while GET /dashboard is pending and clears them on resolve', async () => {
      const dashDeferred = createDeferred();
      API.get.mockImplementation((url) => {
        if (url === '/dashboard') return dashDeferred.promise;
        if (url === '/dashboard/heatmap') {
          return Promise.resolve({ data: { success: true, data: DEFAULT_HEATMAP } });
        }
        if (url === '/activity?limit=6') {
          return Promise.resolve({ data: { success: true, data: DEFAULT_ACTIVITIES } });
        }
        return Promise.reject(new Error(`Unexpected GET ${url}`));
      });

      const { container } = renderDashboardPage();

      expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThanOrEqual(8);
      expect(screen.queryByText('Placement Readiness Assessment')).not.toBeInTheDocument();

      dashDeferred.resolve({ data: { success: true, data: buildMernDashboardData() } });

      expect(await screen.findByText('Placement Readiness Assessment')).toBeInTheDocument();
    });

    it('renders activity skeletons independently while GET /activity?limit=6 is pending', async () => {
      const activityDeferred = createDeferred();
      API.get.mockImplementation((url) => {
        if (url === '/dashboard') {
          return Promise.resolve({ data: { success: true, data: buildMernDashboardData() } });
        }
        if (url === '/dashboard/heatmap') {
          return Promise.resolve({ data: { success: true, data: DEFAULT_HEATMAP } });
        }
        if (url === '/activity?limit=6') return activityDeferred.promise;
        return Promise.reject(new Error(`Unexpected GET ${url}`));
      });

      renderDashboardPage();

      const activityCard = (await screen.findByText('Recent Activity Feed')).closest('.bg-white');
      const feedScroll = activityCard.querySelector('.overflow-y-auto');
      expect(feedScroll.querySelectorAll('.animate-pulse')).toHaveLength(4);
      expect(screen.queryByText('Solved Two Sum')).not.toBeInTheDocument();

      activityDeferred.resolve({ data: { success: true, data: DEFAULT_ACTIVITIES } });

      expect(await screen.findByText('Solved Two Sum')).toBeInTheDocument();
      expect(feedScroll.querySelectorAll('.animate-pulse')).toHaveLength(0);
    });
  });

  // ── Phase 2: API success, errors and retry ─────────────────────────────────
  describe('Phase 2: API success, errors and retry', () => {
    it('shows Dashboard Unavailable on GET /dashboard failure and recovers on Retry Loading', async () => {
      let dashCalls = 0;
      API.get.mockImplementation((url) => {
        if (url === '/dashboard') {
          dashCalls += 1;
          if (dashCalls === 1) {
            return Promise.reject({ response: { data: { message: 'Analytics DB offline' } } });
          }
          return Promise.resolve({ data: { success: true, data: buildMernDashboardData() } });
        }
        if (url === '/dashboard/heatmap') {
          return Promise.resolve({ data: { success: true, data: DEFAULT_HEATMAP } });
        }
        if (url === '/activity?limit=6') {
          return Promise.resolve({ data: { success: true, data: DEFAULT_ACTIVITIES } });
        }
        return Promise.reject(new Error(`Unexpected GET ${url}`));
      });

      renderDashboardPage();

      expect(await screen.findByText('Dashboard Unavailable')).toBeInTheDocument();
      expect(screen.getByText('Analytics DB offline')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Retry Loading' }));

      expect(await screen.findByText('Placement Readiness Assessment')).toBeInTheDocument();
      expect(dashCalls).toBe(2);
    });

    it('renders main dashboard with fallback states when heatmap and activity requests fail', async () => {
      stubDashboardGets({
        heatmap: { __reject: true, err: new Error('Heatmap error') },
        activity: { __reject: true, err: new Error('Activity error') },
      });

      renderDashboardPage();

      expect(await screen.findByText('Placement Readiness Assessment')).toBeInTheDocument();
      expect(
        screen.getByText('No DSA problem activity recorded in the last 90 days.')
      ).toBeInTheDocument();
      expect(screen.getByText('No recent activity yet')).toBeInTheDocument();
    });

    it('launches Daily 5 via POST /mocks/daily-five and navigates on success', async () => {
      stubDashboardGets();
      API.post.mockResolvedValueOnce({ data: { success: true, data: { attemptId: 'mock-55' } } });

      renderDashboardPage();
      await screen.findByText('Placement Readiness Assessment');

      fireEvent.click(screen.getByRole('button', { name: /Daily 5/i }));

      await waitFor(() => {
        expect(API.post).toHaveBeenCalledWith('/mocks/daily-five');
      });
      expect(
        await screen.findByText('Route: /interview?tab=mocks&mockId=mock-55')
      ).toBeInTheDocument();
    });

    it('shows error toast and re-enables Daily 5 button when POST /mocks/daily-five fails', async () => {
      stubDashboardGets();
      API.post.mockRejectedValueOnce({
        response: { data: { message: 'Question bank empty' } },
      });

      renderDashboardPage();
      await screen.findByText('Placement Readiness Assessment');

      const dailyBtn = screen.getByRole('button', { name: /Daily 5/i });
      fireEvent.click(dailyBtn);

      expect(await screen.findByRole('alert')).toHaveTextContent('Question bank empty');
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Daily 5/i })).toBeEnabled();
      });
    });
  });

  // ── Phase 3: Dashboard metrics and calculations ────────────────────────────
  describe('Phase 3: Dashboard metrics and calculations', () => {
    it('renders readiness score, tier, weekly change, sparkline, and insufficient-data banner when empty', async () => {
      stubDashboardGets();
      const first = renderDashboardPage();

      expect(await screen.findByText('78')).toBeInTheDocument();
      expect(screen.getByText('Placement Ready')).toBeInTheDocument();
      expect(screen.getByText('+6 this week')).toBeInTheDocument();
      expect(screen.getByLabelText('Score sparkline')).toBeInTheDocument();
      first.unmount();

      // Insufficient data state
      stubDashboardGets({
        dashboard: {
          success: true,
          data: buildMernDashboardData({
            readiness: {
              hasSufficientData: false,
              overallReadiness: 20,
              domain: 'mern',
              domainName: 'MERN Developer',
              practiceLabel: 'DSA',
            },
            readinessHistory: [],
            readinessWeeklyChange: null,
          }),
        },
      });
      renderDashboardPage();

      expect(
        await screen.findByText(
          'Add your first DSA problem or project to compute an accurate score.'
        )
      ).toBeInTheDocument();
      expect(screen.getByText('Early Stage')).toBeInTheDocument();
      expect(screen.queryByLabelText('Score sparkline')).not.toBeInTheDocument();
    });

    it('opens calculation modal via Formula & weights, renders table values, and closes via button and Escape', async () => {
      stubDashboardGets();
      renderDashboardPage();
      await screen.findByText('Placement Readiness Assessment');

      fireEvent.click(screen.getByRole('button', { name: /Formula & weights/i }));

      expect(
        screen.getByRole('heading', { name: 'Readiness Score Calculation' })
      ).toBeInTheDocument();
      expect(screen.getByText('Solved 28/150 problems')).toBeInTheDocument();
      expect(screen.getByText('77.6 pts')).toBeInTheDocument();
      expect(screen.getByText('78/100')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Close calculation modal' }));
      expect(
        screen.queryByRole('heading', { name: 'Readiness Score Calculation' })
      ).not.toBeInTheDocument();

      // Reopen and close with Escape
      fireEvent.click(screen.getByRole('button', { name: /Formula & weights/i }));
      expect(
        screen.getByRole('heading', { name: 'Readiness Score Calculation' })
      ).toBeInTheDocument();

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(
        screen.queryByRole('heading', { name: 'Readiness Score Calculation' })
      ).not.toBeInTheDocument();
    });

    it('renders Practice, Projects, Applications, and Weekly Goals summary cards', async () => {
      stubDashboardGets();
      renderDashboardPage();

      expect(await screen.findByText('28 / 150')).toBeInTheDocument();
      expect(screen.getByText('12 Easy')).toBeInTheDocument();
      expect(screen.getByText('10 Med')).toBeInTheDocument();
      expect(screen.getByText('6 Hard')).toBeInTheDocument();

      expect(screen.getByText('total repositories')).toBeInTheDocument();
      expect(screen.getByText('2 Completed')).toBeInTheDocument();
      expect(screen.getByText('1 In Progress')).toBeInTheDocument();

      expect(screen.getByText('1 OA')).toBeInTheDocument();
      expect(screen.getByText('2 Interviews')).toBeInTheDocument();
      expect(screen.getByText('1 Selected')).toBeInTheDocument();

      // Weekly Goals: g-3 (Completed) + g-4 (5/5 target reached) = 2 / 4 done; Next prioritizes kind === 'task' (g-2)
      expect(screen.getByText('2 / 4')).toBeInTheDocument();
      expect(screen.getByText('Next: Build REST API')).toBeInTheDocument();
    });

    it('renders Weekly Goals empty and all-completed fallback messages', async () => {
      stubDashboardGets({
        dashboard: {
          success: true,
          data: buildMernDashboardData({ weeklyGoals: [] }),
        },
      });
      const first = renderDashboardPage();
      expect(await screen.findByText('No goals active')).toBeInTheDocument();
      first.unmount();

      stubDashboardGets({
        dashboard: {
          success: true,
          data: buildMernDashboardData({
            weeklyGoals: [
              { _id: 'g-done', title: 'Task 1', kind: 'task', status: 'Completed', currentProgress: 1, target: 1 },
            ],
          }),
        },
      });
      renderDashboardPage();
      expect(await screen.findByText('1 / 1')).toBeInTheDocument();
      expect(screen.getByText('All goals completed!')).toBeInTheDocument();
    });

    it('computes heatmap trailing streak, zero-day streak fallback, and empty state', async () => {
      stubDashboardGets();
      const first = renderDashboardPage();

      const heatmapCard = (await screen.findByText('DSA Activity Heatmap')).closest('.bg-white');
      expect(within(heatmapCard).getByText('3')).toBeInTheDocument(); // Active Days
      expect(within(heatmapCard).getByText('🔥 2d')).toBeInTheDocument(); // Trailing streak
      expect(within(heatmapCard).getByText('6')).toBeInTheDocument(); // Total (90d)
      first.unmount();

      // Zero trailing streak when final day has count 0
      stubDashboardGets({
        heatmap: {
          success: true,
          data: {
            activeDays: 1,
            totalSolved: 2,
            heatmapData: [
              { date: '2026-01-01', count: 2 },
              { date: '2026-01-02', count: 0 },
            ],
          },
        },
      });
      const second = renderDashboardPage();
      const heatmapCardZero = (await screen.findByText('DSA Activity Heatmap')).closest('.bg-white');
      expect(within(heatmapCardZero).getByText('0d')).toBeInTheDocument();
      second.unmount();

      // Empty heatmap
      stubDashboardGets({
        heatmap: { success: true, data: { activeDays: 0, totalSolved: 0, heatmapData: [] } },
      });
      renderDashboardPage();
      expect(
        await screen.findByText('No DSA problem activity recorded in the last 90 days.')
      ).toBeInTheDocument();
    });
  });

  // ── Phase 4: Domain-specific behavior ──────────────────────────────────────
  describe('Phase 4: Domain-specific behavior', () => {
    it('renders MERN-specific practice label, default target 150, and action link', async () => {
      stubDashboardGets({
        dashboard: {
          success: true,
          data: buildMernDashboardData({
            user: { name: 'Aarav', domain: 'mern', targets: {} },
            readiness: {
              hasSufficientData: true,
              overallReadiness: 60,
              domain: 'mern',
              domainName: 'MERN Developer',
              practiceLabel: null,
              breakdown: { practice: 50, skills: 60, projects: 70, applications: 40 },
              calculationDetails: { areas: [] },
            },
            dsaSummary: { solved: 12, target: null, easy: 8, medium: 4, hard: 0 },
          }),
        },
      });

      renderDashboardPage();

      expect(await screen.findByText('DSA Practice')).toBeInTheDocument();
      expect(screen.getByText('12 / 150')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /\+ Practice DSA/i })).toHaveAttribute('href', '/dsa');

      // Breakdown fallback when calculationDetails.areas is empty
      const breakdownCard = screen.getByText('Readiness Breakdown').closest('.bg-white');
      expect(within(breakdownCard).getByText('DSA')).toBeInTheDocument();
      expect(within(breakdownCard).getByText('50%')).toBeInTheDocument();
    });

    it('renders Data Analyst practice label, default target 100, and action link', async () => {
      useAuth.mockReturnValue({
        user: { _id: 'user-2', name: 'Meera', domain: 'data_analyst', targetRole: 'Data Analyst' },
      });
      stubDashboardGets({
        dashboard: {
          success: true,
          data: buildMernDashboardData({
            user: { name: 'Meera', domain: 'data_analyst', targetRole: 'Data Analyst', targets: {} },
            readiness: {
              hasSufficientData: true,
              overallReadiness: 65,
              domain: 'data_analyst',
              domainName: 'Data Analyst',
              practiceLabel: null,
              breakdown: { practice: 55, skills: 65, projects: 70, applications: 50 },
              calculationDetails: { areas: [] },
            },
            dsaSummary: { solved: 18, target: null, easy: 10, medium: 6, hard: 2 },
          }),
        },
      });

      renderDashboardPage();

      expect(await screen.findByText('SQL & Python Practice')).toBeInTheDocument();
      expect(screen.getByText('18 / 100')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /\+ Practice SQL\/Python/i })).toHaveAttribute(
        'href',
        '/dsa'
      );

      const breakdownCard = screen.getByText('Readiness Breakdown').closest('.bg-white');
      expect(within(breakdownCard).getByText('SQL and Python practice')).toBeInTheDocument();
      expect(within(breakdownCard).getByText('55%')).toBeInTheDocument();
    });

    it('re-fetches all three dashboard APIs when authUser.domain changes', async () => {
      stubDashboardGets();

      const { rerender } = render(
        <MemoryRouter initialEntries={['/dashboard']}>
          <ToastProvider>
            <Routes>
              <Route path="/dashboard" element={<Dashboard />} />
            </Routes>
          </ToastProvider>
        </MemoryRouter>
      );

      await screen.findByText('Placement Readiness Assessment');
      expect(API.get).toHaveBeenCalledTimes(3);

      useAuth.mockReturnValue({
        user: { _id: 'user-1', name: 'Aarav', domain: 'data_analyst', targetRole: 'Data Analyst' },
      });

      rerender(
        <MemoryRouter initialEntries={['/dashboard']}>
          <ToastProvider>
            <Routes>
              <Route path="/dashboard" element={<Dashboard />} />
            </Routes>
          </ToastProvider>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(API.get).toHaveBeenCalledTimes(6);
      });
      expect(API.get.mock.calls.filter(([u]) => u === '/dashboard')).toHaveLength(2);
      expect(API.get.mock.calls.filter(([u]) => u === '/dashboard/heatmap')).toHaveLength(2);
      expect(API.get.mock.calls.filter(([u]) => u === '/activity?limit=6')).toHaveLength(2);
    });
  });

  // ── Phase 5: Suggestions, activity and navigation ──────────────────────────
  describe('Phase 5: Suggestions, activity and navigation', () => {
    it('renders Interview Prep card with revision count, weakest topic, and encoded quiz link', async () => {
      stubDashboardGets();
      renderDashboardPage();

      expect(await screen.findByText('3 need revision')).toBeInTheDocument();
      expect(screen.getByText('Python (pandas)')).toBeInTheDocument();
      expect(screen.getByText(/45% accuracy/)).toBeInTheDocument();
      expect(screen.getByText(/Avg quiz score 62%/)).toBeInTheDocument();

      const quizLink = screen.getByRole('link', { name: /Take a quick quiz/i });
      expect(quizLink).toHaveAttribute('href', '/interview?tab=quizzes&topic=Python%20(pandas)');
    });

    it('renders Recommended Next Steps cards, priority labels, and navigates on action link click', async () => {
      stubDashboardGets();
      renderDashboardPage();

      const nextStepsCard = (await screen.findByText('Recommended Next Steps')).closest('.bg-white');
      expect(within(nextStepsCard).getByText('Practice Dynamic Programming patterns.')).toBeInTheDocument();
      expect(within(nextStepsCard).getByText('Build a Node.js project to close gap.')).toBeInTheDocument();
      expect(within(nextStepsCard).getByText('High Priority')).toBeInTheDocument();
      expect(within(nextStepsCard).getByText('Medium')).toBeInTheDocument();

      fireEvent.click(within(nextStepsCard).getByRole('link', { name: /View Skill Evidence/i }));
      expect(await screen.findByText('Route: /skills')).toBeInTheDocument();
    });

    it('renders Recent Activity Feed, Upcoming Interview Rounds, and supports link navigation', async () => {
      stubDashboardGets();
      renderDashboardPage();

      expect(await screen.findByText('Solved Two Sum')).toBeInTheDocument();
      expect(screen.getByText('Just now')).toBeInTheDocument();

      const upcomingCard = screen.getByText('Upcoming Interview Rounds').closest('.bg-white');
      expect(within(upcomingCard).getByText('Google')).toBeInTheDocument();
      expect(within(upcomingCard).getByText('Technical Interview 2')).toBeInTheDocument();

      fireEvent.click(within(upcomingCard).getByRole('link', { name: /Applications/i }));
      expect(await screen.findByText('Route: /applications')).toBeInTheDocument();
    });
  });
});
