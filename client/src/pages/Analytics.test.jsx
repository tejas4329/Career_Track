import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import Analytics from './Analytics';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';

const capturedCharts = [];

vi.mock('../api/axios', () => ({
  default: {
    get: vi.fn(),
  },
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal();

  const capture = (type, props) => {
    capturedCharts.push({ type, props });
  };

  return {
    ...actual,
    ResponsiveContainer: ({ children }) => (
      <div data-testid="responsive-container">
        {React.isValidElement(children)
          ? React.cloneElement(children, { width: 600, height: 300 })
          : children}
      </div>
    ),
    LineChart: (props) => {
      capture('LineChart', props);
      return <actual.LineChart {...props} />;
    },
    BarChart: (props) => {
      capture('BarChart', props);
      return <actual.BarChart {...props} />;
    },
    PieChart: (props) => {
      capture('PieChart', props);
      return <actual.PieChart {...props} />;
    },
    Pie: (props) => {
      capture('Pie', props);
      return <actual.Pie {...props} />;
    },
    CartesianGrid: (props) => {
      capture('CartesianGrid', props);
      return <actual.CartesianGrid {...props} />;
    },
    XAxis: (props) => {
      capture('XAxis', props);
      return <actual.XAxis {...props} />;
    },
    YAxis: (props) => {
      capture('YAxis', props);
      return <actual.YAxis {...props} />;
    },
    Tooltip: (props) => {
      capture('Tooltip', props);
      return <actual.Tooltip {...props} />;
    },
  };
});

const originalMatchMedia = typeof window !== 'undefined' ? window.matchMedia : undefined;
const originalResizeObserver =
  typeof globalThis !== 'undefined' ? globalThis.ResizeObserver : undefined;

const stubMatchMedia = (prefersDark = false) => {
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches: prefersDark,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
};

const RouteProbe = () => {
  const location = useLocation();
  return <div>{`Route: ${location.pathname}${location.search}`}</div>;
};

const renderAnalyticsPage = (initialEntries = ['/analytics']) =>
  render(
    <MemoryRouter initialEntries={initialEntries}>
      <ThemeProvider>
        <Routes>
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/dsa" element={<RouteProbe />} />
        </Routes>
      </ThemeProvider>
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

const FULL_ANALYTICS = {
  applicationMetrics: {
    total: 13,
    saved: 2,
    applied: 4,
    onlineAssessment: 2,
    interview: 2,
    selected: 1,
    rejected: 1,
    withdrawn: 1,
    interviewRate: 30,
    selectionRate: 10,
    conversionRate: 9,
  },
  dsaAnalytics: {
    totalSolved: 24,
    difficulty: {
      easy: 10,
      medium: 11,
      hard: 3,
    },
    topicDistribution: {
      Strings: 4,
      Arrays: 9,
      Trees: 6,
      Graphs: 5,
      DP: 3,
      Recursion: 2,
      Heaps: 7,
      Tries: 1,
      Greedy: 8,
    },
  },
  projectAnalytics: {
    totalProjects: 4,
    techDistribution: {
      Docker: 1,
      React: 5,
      Node: 4,
      MongoDB: 4,
      Express: 3,
      TypeScript: 2,
      Tailwind: 6,
      Redis: 1,
      GraphQL: 1,
    },
  },
  staleNotices: [
    { id: 'n1', category: 'DSA Practice', message: 'No problems solved in 8 days.' },
    { id: 'n2', category: 'Applications', message: 'No new applications in 15 days.' },
    { id: 'n3', area: 'Projects', message: 'Portfolio idle for 20 days.' },
    { id: 'n4', category: 'Profile', message: 'Fourth notice should be truncated.' },
  ],
};

// Intentionally unsorted to verify chronological sorting in formattedTrendData
const READINESS_SNAPSHOTS = [
  {
    date: '2026-04-05T00:00:00.000Z',
    score: 72,
    breakdown: { dsa: 70, projects: 80, applications: 60, skills: 75 },
  },
  {
    date: '2026-04-01T00:00:00.000Z',
    score: 64,
    breakdown: { dsa: 60, projects: 70, applications: 50, skills: 70 },
  },
  {
    date: '2026-04-03T00:00:00.000Z',
    score: 68,
    breakdown: { dsa: 65, projects: 75, applications: 55, skills: 72 },
  },
];

const stubAnalyticsApis = ({
  analytics = { success: true, data: FULL_ANALYTICS },
  history = { success: true, count: READINESS_SNAPSHOTS.length, data: READINESS_SNAPSHOTS },
} = {}) => {
  API.get.mockImplementation((url) => {
    if (url === '/analytics') {
      if (typeof analytics === 'function') return analytics(url);
      return analytics?.__reject
        ? Promise.reject(analytics.err)
        : Promise.resolve({ data: analytics });
    }
    if (url.startsWith('/readiness/history')) {
      if (typeof history === 'function') return history(url);
      return history?.__reject
        ? Promise.reject(history.err)
        : Promise.resolve({ data: history });
    }
    return Promise.reject(new Error(`Unexpected GET ${url}`));
  });
};

describe('Analytics page', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    capturedCharts.length = 0;
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    document.documentElement.style.colorScheme = '';
    stubMatchMedia(false);
    globalThis.ResizeObserver = class {
      observe() { }
      unobserve() { }
      disconnect() { }
    };
    useAuth.mockReturnValue({
      user: { _id: 'user-1', name: 'Test Dev', domain: 'mern', targetRole: 'MERN Developer' },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    document.documentElement.style.colorScheme = '';
    if (originalMatchMedia === undefined) {
      delete window.matchMedia;
    } else {
      window.matchMedia = originalMatchMedia;
    }
    if (originalResizeObserver === undefined) {
      delete globalThis.ResizeObserver;
    } else {
      globalThis.ResizeObserver = originalResizeObserver;
    }
  });

  // ── A. Loading, error, retry, empty & section fallbacks ────────────────────
  describe('A. Loading, error, retry, empty and fallback states', () => {
    it('1. renders loading skeletons while GET /analytics is pending and clears on resolve', async () => {
      const analyticsDeferred = createDeferred();
      API.get.mockImplementation((url) => {
        if (url === '/analytics') return analyticsDeferred.promise;
        if (url.startsWith('/readiness/history')) {
          return Promise.resolve({ data: { success: true, data: READINESS_SNAPSHOTS } });
        }
        return Promise.reject(new Error(`Unexpected GET ${url}`));
      });

      const { container } = renderAnalyticsPage();

      expect(screen.getByText('Performance Analytics')).toBeInTheDocument();
      // 4 SkeletonStatCards (3 skeletons each = 12) + 4 SkeletonCards (7 skeletons each = 28)
      expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThanOrEqual(4);
      expect(screen.queryByText('Total Applications')).not.toBeInTheDocument();

      analyticsDeferred.resolve({ data: { success: true, data: FULL_ANALYTICS } });

      expect(await screen.findByText('Total Applications')).toBeInTheDocument();
      expect(container.querySelectorAll('.animate-pulse')).toHaveLength(0);
    });

    it('2. displays error state on GET /analytics failure and fallback when success is false', async () => {
      stubAnalyticsApis({
        analytics: {
          __reject: true,
          err: { response: { data: { message: 'Analytics service down' } } },
        },
      });

      const first = renderAnalyticsPage();

      expect(await screen.findByText('Error Loading Analytics')).toBeInTheDocument();
      expect(screen.getByText('Analytics service down')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();

      first.unmount();

      stubAnalyticsApis({
        analytics: { success: false, data: null },
      });

      renderAnalyticsPage();

      expect(await screen.findByText('Error Loading Analytics')).toBeInTheDocument();
      expect(screen.getByText('Unable to retrieve metrics')).toBeInTheDocument();
    });

    it('3. clicking Retry re-fetches GET /analytics and renders metrics on recovery', async () => {
      let attempt = 0;
      stubAnalyticsApis({
        analytics: () => {
          attempt += 1;
          if (attempt === 1) {
            return Promise.reject({ response: { data: { message: 'Temporary failure' } } });
          }
          return Promise.resolve({ data: { success: true, data: FULL_ANALYTICS } });
        },
      });

      renderAnalyticsPage();

      expect(await screen.findByText('Temporary failure')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

      expect(await screen.findByText('Total Applications')).toBeInTheDocument();
      expect(screen.queryByText('Error Loading Analytics')).not.toBeInTheDocument();
      expect(attempt).toBe(2);
    });

    it('4. readiness history failure logs to console without breaking main analytics dashboard', async () => {
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => { });
      stubAnalyticsApis({
        analytics: { success: true, data: FULL_ANALYTICS },
        history: { __reject: true, err: new Error('History timeout') },
      });

      renderAnalyticsPage();

      expect(await screen.findByText('Total Applications')).toBeInTheDocument();
      expect(screen.getByText('Not enough history yet')).toBeInTheDocument();
      expect(screen.queryByText('Error Loading Analytics')).not.toBeInTheDocument();

      await waitFor(() => {
        expect(consoleErrorSpy).toHaveBeenCalledWith(
          'Failed to fetch readiness history:',
          expect.any(Error)
        );
      });
    });

    it('5. renders empty state when totalActivity is 0 and links to /dsa', async () => {
      stubAnalyticsApis({
        analytics: {
          success: true,
          data: {
            applicationMetrics: { total: 0, applied: 0 },
            dsaAnalytics: { difficulty: { easy: 0, medium: 0, hard: 0 }, topicDistribution: {} },
            projectAnalytics: { techDistribution: {} },
            staleNotices: [],
          },
        },
        history: { success: true, data: [] },
      });

      renderAnalyticsPage();

      expect(await screen.findByText('No analytics data available yet')).toBeInTheDocument();
      const link = screen.getByRole('link', { name: 'Log DSA Problem' });
      expect(link).toHaveAttribute('href', '/dsa');

      fireEvent.click(link);
      expect(await screen.findByText('Route: /dsa')).toBeInTheDocument();
    });

    it('5b. renders Data Analyst empty state copy and links to /dsa without DSA wording', async () => {
      useAuth.mockReturnValue({
        user: {
          _id: 'user-analyst',
          name: 'Analyst User',
          domain: 'data_analyst',
          targetRole: 'Data Analyst',
        },
      });
      stubAnalyticsApis({
        analytics: {
          success: true,
          data: {
            applicationMetrics: { total: 0, applied: 0 },
            dsaAnalytics: { difficulty: { easy: 0, medium: 0, hard: 0 }, topicDistribution: {} },
            projectAnalytics: { techDistribution: {} },
            staleNotices: [],
          },
        },
        history: { success: true, data: [] },
      });

      renderAnalyticsPage();

      expect(await screen.findByText('No analytics data available yet')).toBeInTheDocument();
      expect(
        screen.getByText(/Start logging your SQL & Python exercises/i)
      ).toBeInTheDocument();
      const link = screen.getByRole('link', { name: 'Log SQL / Python Exercise' });
      expect(link).toHaveAttribute('href', '/dsa');
      expect(screen.queryByRole('link', { name: 'Log DSA Problem' })).not.toBeInTheDocument();
    });

    it('6. renders section-level fallback messages when only applications exist and history has < 2 points', async () => {
      stubAnalyticsApis({
        analytics: {
          success: true,
          data: {
            applicationMetrics: {
              total: 3,
              saved: 1,
              applied: 2,
              onlineAssessment: 0,
              interview: 0,
              selected: 0,
              rejected: 0,
              interviewRate: 0,
              selectionRate: 0,
              conversionRate: 0,
            },
            dsaAnalytics: { difficulty: { easy: 0, medium: 0, hard: 0 }, topicDistribution: {} },
            projectAnalytics: { techDistribution: {} },
            staleNotices: [],
          },
        },
        history: {
          success: true,
          data: [READINESS_SNAPSHOTS[0]],
        },
      });

      renderAnalyticsPage();

      expect(await screen.findByText('Not enough history yet')).toBeInTheDocument();
      expect(screen.getByText('No solved DSA problems recorded.')).toBeInTheDocument();
      expect(screen.getByText('No DSA topic activity recorded.')).toBeInTheDocument();
      expect(screen.getByText('No project technologies logged yet.')).toBeInTheDocument();
    });
  });

  // ── B. Metric cards and heads-up notices ───────────────────────────────────
  describe('B. Metric cards and heads-up notices', () => {
    it('7. renders all four StatCards with their metrics and subvalues', async () => {
      stubAnalyticsApis({
        analytics: { success: true, data: FULL_ANALYTICS },
      });

      renderAnalyticsPage();

      const totalAppsCard = (await screen.findByText('Total Applications')).closest('div').parentElement;
      expect(within(totalAppsCard).getByText('13')).toBeInTheDocument();
      expect(within(totalAppsCard).getByText('8 active in pipeline')).toBeInTheDocument();

      const interviewCard = screen.getByText('Interview Rate').closest('div').parentElement;
      expect(within(interviewCard).getByText('30%')).toBeInTheDocument();
      expect(within(interviewCard).getByText('3 reached interview stage')).toBeInTheDocument();

      const selectionCard = screen.getByText('Selection Rate').closest('div').parentElement;
      expect(within(selectionCard).getByText('10%')).toBeInTheDocument();
      expect(within(selectionCard).getByText('1 offers or selections')).toBeInTheDocument();

      const overallCard = screen.getByText('Overall Conversion').closest('div').parentElement;
      expect(within(overallCard).getByText('9%')).toBeInTheDocument();
      expect(within(overallCard).getByText('Submitted to selected conversion')).toBeInTheDocument();
    });

    it('8. displays backend conversionRate directly and falls back to 0% when missing or null', async () => {
      const backendLikeAnalytics = {
        ...FULL_ANALYTICS,
        applicationMetrics: {
          total: 10,
          applied: 4,
          interview: 2,
          selected: 2,
          interviewRate: 40,
          selectionRate: 20,
          conversionRate: 20,
        },
      };
      stubAnalyticsApis({
        analytics: { success: true, data: backendLikeAnalytics },
      });

      const first = renderAnalyticsPage();

      const overallCard = (await screen.findByText('Overall Conversion')).closest('div').parentElement;
      expect(within(overallCard).getByText('20%')).toBeInTheDocument();
      first.unmount();

      stubAnalyticsApis({
        analytics: {
          success: true,
          data: {
            ...FULL_ANALYTICS,
            applicationMetrics: {
              total: 5,
              applied: 2,
              interview: 1,
              selected: 0,
              interviewRate: 20,
              selectionRate: 0,
            },
          },
        },
      });

      const second = renderAnalyticsPage();
      const missingCard = (await screen.findByText('Overall Conversion')).closest('div').parentElement;
      expect(within(missingCard).getByText('0%')).toBeInTheDocument();
      second.unmount();

      stubAnalyticsApis({
        analytics: {
          success: true,
          data: {
            ...FULL_ANALYTICS,
            applicationMetrics: {
              total: 5,
              applied: 2,
              interview: 1,
              selected: 0,
              interviewRate: 20,
              selectionRate: 0,
              conversionRate: null,
            },
          },
        },
      });

      renderAnalyticsPage();
      const nullCard = (await screen.findByText('Overall Conversion')).closest('div').parentElement;
      expect(within(nullCard).getByText('0%')).toBeInTheDocument();
    });

    it('9. renders at most 3 heads-up notices, hides when empty, and dismisses cleanly', async () => {
      stubAnalyticsApis({
        analytics: { success: true, data: FULL_ANALYTICS },
      });

      const first = renderAnalyticsPage();

      expect(await screen.findByText('Heads up')).toBeInTheDocument();
      expect(screen.getByText('DSA Practice:')).toBeInTheDocument();
      expect(screen.getByText('No problems solved in 8 days.')).toBeInTheDocument();
      expect(screen.getByText('Applications:')).toBeInTheDocument();
      expect(screen.getByText('Projects:')).toBeInTheDocument();
      expect(screen.getByText('Portfolio idle for 20 days.')).toBeInTheDocument();
      expect(screen.queryByText('Fourth notice should be truncated.')).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Dismiss heads up notice' }));
      expect(screen.queryByText('Heads up')).not.toBeInTheDocument();

      first.unmount();

      stubAnalyticsApis({
        analytics: {
          success: true,
          data: { ...FULL_ANALYTICS, staleNotices: [] },
        },
      });

      renderAnalyticsPage();
      await screen.findByText('Total Applications');
      expect(screen.queryByText('Heads up')).not.toBeInTheDocument();
    });
  });

  // ── C. Readiness history & charts ──────────────────────────────────────────
  describe('C. Readiness history and charts', () => {
    it('10. sorts readiness history chronologically and switches between 30 and 90 days', async () => {
      stubAnalyticsApis();

      renderAnalyticsPage();

      await screen.findByText('Readiness Trend');
      expect(API.get).toHaveBeenCalledWith('/readiness/history?days=30');

      const lineCharts = capturedCharts.filter((c) => c.type === 'LineChart');
      expect(lineCharts.length).toBeGreaterThanOrEqual(1);
      const latestLineData = lineCharts[lineCharts.length - 1].props.data;
      expect(latestLineData.map((d) => d.score)).toEqual([64, 68, 72]);
      expect(latestLineData[0].timestamp).toBeLessThan(latestLineData[1].timestamp);
      expect(latestLineData[1].timestamp).toBeLessThan(latestLineData[2].timestamp);

      const trendYAxis = capturedCharts.find(
        (c) => c.type === 'YAxis' && Array.isArray(c.props.domain)
      );
      expect(trendYAxis?.props.domain).toEqual([60, 80]);

      fireEvent.click(screen.getByRole('button', { name: 'Last 90 Days' }));

      await waitFor(() => {
        expect(API.get).toHaveBeenCalledWith('/readiness/history?days=90');
      });

      fireEvent.click(screen.getByRole('button', { name: 'Last 30 Days' }));

      await waitFor(() => {
        expect(
          API.get.mock.calls.filter(([u]) => u === '/readiness/history?days=30').length
        ).toBeGreaterThanOrEqual(2);
      });
    });

    it('11. renders all four charts with sorted top-7 DSA topics and project technologies', async () => {
      stubAnalyticsApis();

      renderAnalyticsPage();

      expect(await screen.findByText('Application Pipeline Funnel')).toBeInTheDocument();
      expect(screen.getByText('DSA Difficulty Distribution')).toBeInTheDocument();
      expect(screen.getByText('Top DSA Topics Practiced')).toBeInTheDocument();
      expect(screen.getByText('Project Technologies')).toBeInTheDocument();

      // Recharts Legend renders difficulty names cleanly
      expect(await screen.findByText('Easy')).toBeInTheDocument();
      expect(screen.getByText('Medium')).toBeInTheDocument();
      expect(screen.getByText('Hard')).toBeInTheDocument();

      const barCharts = capturedCharts.filter((c) => c.type === 'BarChart');
      // At least 3 BarCharts: Funnel, Top DSA Topics, Project Technologies
      const funnelChart = barCharts.find((c) => c.props.data?.[0]?.name === 'Saved');
      expect(funnelChart.props.data).toEqual([
        { name: 'Saved', count: 2 },
        { name: 'Applied', count: 4 },
        { name: 'OA', count: 2 },
        { name: 'Interview', count: 2 },
        { name: 'Selected', count: 1 },
        { name: 'Rejected', count: 1 },
        { name: 'Withdrawn', count: 1 },
      ]);

      const topicChart = barCharts.find((c) => 'topic' in (c.props.data?.[0] || {}));
      expect(topicChart.props.data).toHaveLength(7);
      expect(topicChart.props.data).toEqual([
        { topic: 'Arrays', count: 9 },
        { topic: 'Greedy', count: 8 },
        { topic: 'Heaps', count: 7 },
        { topic: 'Trees', count: 6 },
        { topic: 'Graphs', count: 5 },
        { topic: 'Strings', count: 4 },
        { topic: 'DP', count: 3 },
      ]);

      const techChart = barCharts.find((c) => 'tech' in (c.props.data?.[0] || {}));
      expect(techChart.props.data).toHaveLength(7);
      expect(techChart.props.data).toEqual([
        { tech: 'Tailwind', count: 6 },
        { tech: 'React', count: 5 },
        { tech: 'Node', count: 4 },
        { tech: 'MongoDB', count: 4 },
        { tech: 'Express', count: 3 },
        { tech: 'TypeScript', count: 2 },
        { tech: 'Docker', count: 1 },
      ]);

      const pieData = capturedCharts.find((c) => c.type === 'Pie')?.props.data;
      expect(pieData.map(({ name, value }) => ({ name, value }))).toEqual([
        { name: 'Easy', value: 10 },
        { name: 'Medium', value: 11 },
        { name: 'Hard', value: 3 },
      ]);
    });
  });

  // ── D. Light/dark theme & domain switching ─────────────────────────────────
  describe('D. Theme and domain behavior', () => {
    it('12. applies light and dark theme palette colors to charts and tooltips', async () => {
      stubAnalyticsApis();
      localStorage.setItem('careertrack_theme', 'light');

      const lightRender = renderAnalyticsPage();
      await screen.findByText('Application Pipeline Funnel');

      expect(document.documentElement.classList.contains('dark')).toBe(false);
      expect(capturedCharts.some((c) => c.type === 'CartesianGrid' && c.props.stroke === '#F1F5F9')).toBe(
        true
      );
      expect(
        capturedCharts.some(
          (c) => c.type === 'Tooltip' && c.props.contentStyle?.backgroundColor === '#FFFFFF'
        )
      ).toBe(true);

      lightRender.unmount();
      capturedCharts.length = 0;

      localStorage.setItem('careertrack_theme', 'dark');
      stubMatchMedia(true);

      renderAnalyticsPage();
      await screen.findByText('Application Pipeline Funnel');

      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(capturedCharts.some((c) => c.type === 'CartesianGrid' && c.props.stroke === '#1E293B')).toBe(
        true
      );
      expect(
        capturedCharts.some(
          (c) => c.type === 'Tooltip' && c.props.contentStyle?.backgroundColor === '#131B2E'
        )
      ).toBe(true);
    });

    it('13. changing authUser.domain re-fetches analytics and history while preserving trendDays', async () => {
      stubAnalyticsApis();

      const { rerender } = renderAnalyticsPage();
      await screen.findByText('Total Applications');

      fireEvent.click(screen.getByRole('button', { name: 'Last 90 Days' }));
      await waitFor(() => {
        expect(API.get).toHaveBeenCalledWith('/readiness/history?days=90');
      });

      const analyticsCallsBefore = API.get.mock.calls.filter(([u]) => u === '/analytics').length;
      const history90CallsBefore = API.get.mock.calls.filter(
        ([u]) => u === '/readiness/history?days=90'
      ).length;

      useAuth.mockReturnValue({
        user: {
          _id: 'user-1',
          name: 'Analyst User',
          domain: 'data_analyst',
          targetRole: 'Data Analyst',
        },
      });

      rerender(
        <MemoryRouter initialEntries={['/analytics']}>
          <ThemeProvider>
            <Routes>
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/dsa" element={<RouteProbe />} />
            </Routes>
          </ThemeProvider>
        </MemoryRouter>
      );

      await waitFor(() => {
        expect(API.get.mock.calls.filter(([u]) => u === '/analytics').length).toBeGreaterThan(
          analyticsCallsBefore
        );
        expect(
          API.get.mock.calls.filter(([u]) => u === '/readiness/history?days=90').length
        ).toBeGreaterThan(history90CallsBefore);
      });

      // Verify Analytics chart headings update to Data Analyst practice terminology
      expect(screen.getByText('Practice Difficulty Distribution')).toBeInTheDocument();
      expect(screen.getByText('Top Practice Topics')).toBeInTheDocument();
      expect(screen.queryByText('DSA Difficulty Distribution')).not.toBeInTheDocument();
    });
  });
});
