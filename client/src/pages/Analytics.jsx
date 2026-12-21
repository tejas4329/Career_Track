import React, { useState, useEffect } from 'react';
import API from '../api/axios';
import PageHeader from '../components/common/PageHeader';
import StatCard from '../components/common/StatCard';
import EmptyState from '../components/common/EmptyState';
import { SkeletonStatCard, SkeletonCard } from '../components/common/Skeleton';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { CHART_PALETTE, DIFFICULTY_COLORS, PIPELINE_STAGE_COLORS } from '../utils/chartPalette';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  BarChart3,
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Clock,
  Percent,
  TrendingUp,
  X,
} from 'lucide-react';

const Analytics = () => {
  const { user: authUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [analytics, setAnalytics] = useState(null);
  const [trendDays, setTrendDays] = useState(30);
  const [readinessHistory, setReadinessHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [headsUpDismissed, setHeadsUpDismissed] = useState(false);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const isAnalyst =
    authUser?.domain === 'data_analyst' || authUser?.targetRole === 'Data Analyst';

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await API.get('/analytics');
      if (res.data.success) {
        setAnalytics(res.data.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch analytics data');
    } finally {
      setLoading(false);
    }
  };

  const fetchReadinessHistory = async (days) => {
    try {
      setHistoryLoading(true);
      const res = await API.get(`/readiness/history?days=${days}`);
      if (res.data.success) {
        setReadinessHistory(res.data.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch readiness history:', err);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [authUser?.domain]);

  useEffect(() => {
    fetchReadinessHistory(trendDays);
  }, [trendDays, authUser?.domain]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <PageHeader
          title="Performance Analytics"
          subtitle="Understand your placement progress and identify opportunities."
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SkeletonStatCard />
          <SkeletonStatCard />
          <SkeletonStatCard />
          <SkeletonStatCard />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <div className="p-8 bg-white border border-rose-200 rounded-2xl max-w-md mx-auto shadow-xs space-y-4">
          <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Error Loading Analytics</h3>
            <p className="text-sm text-slate-600 mt-1">{error || 'Unable to retrieve metrics'}</p>
          </div>
          <button
            onClick={fetchAnalytics}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl text-sm transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const { applicationMetrics, dsaAnalytics, projectAnalytics, staleNotices } = analytics;

  // Application Pipeline Chart Data
  const appPipelineData = [
    { name: 'Saved', count: applicationMetrics?.saved || 0 },
    { name: 'Applied', count: applicationMetrics?.applied || 0 },
    { name: 'OA', count: applicationMetrics?.onlineAssessment || 0 },
    { name: 'Interview', count: applicationMetrics?.interview || 0 },
    { name: 'Selected', count: applicationMetrics?.selected || 0 },
    { name: 'Rejected', count: applicationMetrics?.rejected || 0 },
    { name: 'Withdrawn', count: applicationMetrics?.withdrawn || 0 },
  ];

  const activePipelineCount =
    (applicationMetrics?.applied || 0) +
    (applicationMetrics?.onlineAssessment || 0) +
    (applicationMetrics?.interview || 0);

  const reachedInterviewCount =
    (applicationMetrics?.interview || 0) + (applicationMetrics?.selected || 0);

  // DSA Difficulty Data
  const dsaDifficultyData = [
    { name: 'Easy', value: dsaAnalytics?.difficulty?.easy || 0, color: DIFFICULTY_COLORS.Easy },
    { name: 'Medium', value: dsaAnalytics?.difficulty?.medium || 0, color: DIFFICULTY_COLORS.Medium },
    { name: 'Hard', value: dsaAnalytics?.difficulty?.hard || 0, color: DIFFICULTY_COLORS.Hard },
  ].filter((d) => d.value > 0);

  // DSA Topic Data
  const dsaTopicData = dsaAnalytics?.topicDistribution
    ? Object.entries(dsaAnalytics.topicDistribution)
        .map(([topic, count]) => ({ topic, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 7)
    : [];

  // Project Technology Data
  const projectTechData = projectAnalytics?.techDistribution
    ? Object.entries(projectAnalytics.techDistribution)
        .map(([tech, count]) => ({ tech, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 7)
    : [];

  const totalActivity =
    (applicationMetrics?.total || 0) +
    dsaDifficultyData.reduce((acc, d) => acc + d.value, 0) +
    projectTechData.reduce((acc, p) => acc + p.count, 0);


  const tooltipStyle = {
    backgroundColor: isDark ? '#131B2E' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
    color: isDark ? '#F8FAFC' : '#0F172A',
    borderRadius: '12px',
    boxShadow: isDark ? '0 4px 12px rgba(0, 0, 0, 0.45)' : '0 4px 6px -1px rgba(0, 0, 0, 0.08)',
    fontSize: '12px',
    padding: '8px 12px',
  };

  const formattedTrendData = readinessHistory
    .map((s) => {
      const d = new Date(s.date);
      const dateLabel = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      return {
        ...s,
        timestamp: d.getTime(),
        dateLabel,
        dsa: s.breakdown?.dsa ?? 0,
        projects: s.breakdown?.projects ?? 0,
        applications: s.breakdown?.applications ?? 0,
        skills: s.breakdown?.skills ?? 0,
      };
    })
    .sort((a, b) => a.timestamp - b.timestamp);

  const trendYDomain = (() => {
    if (formattedTrendData.length === 0) return [0, 100];
    const scores = formattedTrendData.map((d) => Number(d.score ?? 0));
    const minScore = Math.min(...scores);
    const maxScore = Math.max(...scores);
    const span = maxScore - minScore;
    const pad = Math.max(4, Math.ceil(span * 0.2));
    let yMin = Math.max(0, Math.floor((minScore - pad) / 5) * 5);
    let yMax = Math.min(100, Math.ceil((maxScore + pad) / 5) * 5);
    if (yMax - yMin < 10) {
      yMin = Math.max(0, minScore - 5);
      yMax = Math.min(100, maxScore + 5);
    }
    return [yMin, yMax];
  })();

  const headsUpReasons = (staleNotices || []).slice(0, 3);

  const CustomTrendTooltip = ({ active, payload }) => {
    if (!active || !payload || !payload.length) return null;
    const data = payload[0].payload;
    const formattedDate = new Date(data.date).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    return (
      <div
        style={{
          backgroundColor: isDark ? '#131B2E' : '#FFFFFF',
          borderColor: isDark ? '#334155' : '#E2E8F0',
          color: isDark ? '#F8FAFC' : '#0F172A',
        }}
        className="border p-3 rounded-xl shadow-lg text-xs space-y-2 min-w-[170px]"
      >
        <div className="border-b border-slate-100 dark:border-slate-800 pb-1">
          <p className="font-semibold text-slate-500 dark:text-slate-400 text-[10px] uppercase tracking-wider">
            {formattedDate}
          </p>
          <p className="font-bold text-slate-900 dark:text-slate-100 text-sm mt-0.5">
            Readiness: <span className="text-[#0284C7] dark:text-sky-400">{data.score}/100</span>
          </p>
        </div>
        <div className="space-y-1 text-slate-600 dark:text-slate-300">
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-[11px]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {isAnalyst ? 'Practice:' : 'DSA:'}
            </span>
            <span className="font-bold text-[11px] text-slate-900 dark:text-slate-100">{data.dsa}/100</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-[11px]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0EA5E9]" />
              Projects:
            </span>
            <span className="font-bold text-[11px] text-slate-900 dark:text-slate-100">{data.projects}/100</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-[11px]">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
              Applications:
            </span>
            <span className="font-bold text-[11px] text-slate-900 dark:text-slate-100">{data.applications}/100</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-[11px]">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              Skills:
            </span>
            <span className="font-bold text-[11px] text-slate-900 dark:text-slate-100">{data.skills}/100</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <PageHeader
        title="Performance Analytics"
        subtitle="Understand your placement progress and identify opportunities."
      />

      {totalActivity === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No analytics data available yet"
          hint={
            isAnalyst
              ? 'Start logging your SQL & Python exercises, project tech stacks, and job applications to populate your analytics trends.'
              : 'Start logging your DSA problem solutions, project tech stacks, and job applications to populate your analytics trends.'
          }
          actionLabel={isAnalyst ? 'Log SQL / Python Exercise' : 'Log DSA Problem'}
          actionLink="/dsa"
        />
      ) : (
        <>
          {/* Stale Activity Heads Up Card */}
          {!headsUpDismissed && headsUpReasons.length > 0 && (
            <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/70 text-amber-900 text-sm flex items-start justify-between gap-3 ct-panel-reveal">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <p className="font-bold text-amber-900">Heads up</p>
                  <ul className="list-disc pl-4 space-y-1 text-xs sm:text-sm text-amber-800">
                    {headsUpReasons.map((notice, idx) => (
                      <li key={notice.id || idx}>
                        <span className="font-semibold">{notice.category || notice.area}: </span>
                        <span>{notice.message}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHeadsUpDismissed(true)}
                aria-label="Dismiss heads up notice"
                className="p-1 text-amber-700 hover:text-amber-900 hover:bg-amber-100/80 rounded-lg transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Top Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              icon={Briefcase}
              title="Total Applications"
              value={applicationMetrics?.total || 0}
              subvalue={`${activePipelineCount} active in pipeline`}
              iconColor="text-[#0284C7]"
              iconBg="bg-sky-50 border-sky-100"
            />

            <StatCard
              icon={Clock}
              title="Interview Rate"
              value={`${applicationMetrics?.interviewRate || 0}%`}
              subvalue={`${reachedInterviewCount} reached interview stage`}
              iconColor="text-amber-600"
              iconBg="bg-amber-50 border-amber-100"
            />

            <StatCard
              icon={CheckCircle2}
              title="Selection Rate"
              value={`${applicationMetrics?.selectionRate || 0}%`}
              subvalue={`${applicationMetrics?.selected || 0} offers or selections`}
              iconColor="text-emerald-600"
              iconBg="bg-emerald-50 border-emerald-100"
            />

            <StatCard
              icon={Percent}
              title="Overall Conversion"
              value={`${applicationMetrics?.conversionRate ?? 0}%`}
              subvalue="Submitted to selected conversion"
              iconColor="text-[#0284C7]"
              iconBg="bg-sky-50 border-sky-100"
            />
          </div>

          {/* Readiness Trend Line Chart */}
          <div className="bg-white/95 dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-6 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] space-y-4 ct-card-hover">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 gap-3">
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">Readiness Trend</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Placement readiness score progression over time
                </p>
              </div>

              {/* 30 or 90 days Toggle */}
              <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-900 rounded-full self-start sm:self-auto border border-slate-200/60 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setTrendDays(30)}
                  className={`px-3.5 py-1 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                    trendDays === 30
                      ? 'bg-[#0EA5E9] text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Last 30 Days
                </button>
                <button
                  type="button"
                  onClick={() => setTrendDays(90)}
                  className={`px-3.5 py-1 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                    trendDays === 90
                      ? 'bg-[#0EA5E9] text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Last 90 Days
                </button>
              </div>
            </div>

            {formattedTrendData.length < 2 ? (
              <div className="py-14 flex flex-col items-center justify-center text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-sky-50 text-[#0284C7] flex items-center justify-center mb-1">
                  <TrendingUp className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-800">Not enough history yet</h4>
                <p className="text-xs text-slate-500 max-w-sm">
                  At least 2 daily snapshots are required to display your score trend. Check back tomorrow after your next snapshot is captured!
                </p>
              </div>
            ) : (
              <div className="h-72 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={formattedTrendData} margin={{ top: 10, right: 20, left: -10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? '#1E293B' : '#F1F5F9'} />
                    <XAxis
                      dataKey="timestamp"
                      type="number"
                      scale="time"
                      domain={['dataMin', 'dataMax']}
                      tickFormatter={(ts) =>
                        new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                      }
                      stroke={isDark ? '#94A3B8' : '#64748B'}
                      fontSize={11}
                      tickLine={false}
                      minTickGap={24}
                    />
                    <YAxis
                      domain={trendYDomain}
                      stroke={isDark ? '#94A3B8' : '#64748B'}
                      fontSize={11}
                      tickLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip content={<CustomTrendTooltip />} />
                    <Line
                      type="monotone"
                      dataKey="score"
                      name="Readiness Score"
                      stroke={CHART_PALETTE.accent}
                      strokeWidth={3}
                      dot={{ r: 3, fill: CHART_PALETTE.accent }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Application Funnel Chart */}
            <div className="bg-white/95 dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-4 ct-card-hover">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <h3 className="font-bold text-base text-slate-900 dark:text-white">Application Pipeline Funnel</h3>
                <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">Status Breakdown</span>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={appPipelineData} margin={{ top: 10, right: 10, left: -20, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? '#1E293B' : '#F1F5F9'} />
                    <XAxis dataKey="name" stroke={isDark ? '#94A3B8' : '#64748B'} fontSize={11} tickLine={false} />
                    <YAxis stroke={isDark ? '#94A3B8' : '#64748B'} fontSize={11} tickLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {appPipelineData.map((entry, index) => (
                        <Cell key={`funnel-cell-${index}`} fill={PIPELINE_STAGE_COLORS[entry.name] || CHART_PALETTE.accent} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Practice Difficulty Distribution */}
            <div className="bg-white/95 dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-4 ct-card-hover">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  {isAnalyst ? 'Practice Difficulty Distribution' : 'DSA Difficulty Distribution'}
                </h3>
                <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">
                  {isAnalyst ? 'Solved Exercises' : 'Solved Problems'}
                </span>
              </div>

              <div className="h-64 w-full flex items-center justify-center">
                {dsaDifficultyData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend
                        verticalAlign="bottom"
                        height={36}
                        formatter={(val) => <span className="text-xs text-slate-700 dark:text-slate-300 font-medium">{val}</span>}
                      />
                      <Pie
                        data={dsaDifficultyData}
                        cx="50%"
                        cy="45%"
                        innerRadius={55}
                        outerRadius={80}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {dsaDifficultyData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-xs text-slate-500 italic">
                    {isAnalyst
                      ? 'No solved SQL or Python exercises recorded.'
                      : 'No solved DSA problems recorded.'}
                  </p>
                )}
              </div>
            </div>

            {/* Top Practice Topics */}
            <div className="bg-white/95 dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-4 ct-card-hover">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  {isAnalyst ? 'Top Practice Topics' : 'Top DSA Topics Practiced'}
                </h3>
                <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">
                  {isAnalyst ? 'By Exercise Count' : 'By Problem Count'}
                </span>
              </div>

              <div className="h-64 w-full">
                {dsaTopicData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={dsaTopicData}
                      layout="vertical"
                      margin={{ top: 5, right: 12, left: 0, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={isDark ? '#1E293B' : '#F1F5F9'} />
                      <XAxis type="number" stroke={isDark ? '#94A3B8' : '#64748B'} fontSize={11} tickLine={false} allowDecimals={false} />
                      <YAxis dataKey="topic" type="category" stroke={isDark ? '#CBD5E1' : '#475569'} fontSize={11} tickLine={false} width={72} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="count" fill={CHART_PALETTE.success} radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500 italic">
                    {isAnalyst
                      ? 'No SQL or Python topic activity recorded.'
                      : 'No DSA topic activity recorded.'}
                  </div>
                )}
              </div>
            </div>

            {/* Project Technologies */}
            <div className="bg-white/95 dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-6 shadow-xs space-y-4 ct-card-hover">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <h3 className="font-bold text-base text-slate-900 dark:text-white">Project Technologies</h3>
                <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">Applied In Repositories</span>
              </div>

              <div className="h-64 w-full">
                {projectTechData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={projectTechData}
                      layout="vertical"
                      margin={{ top: 5, right: 12, left: 0, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={isDark ? '#1E293B' : '#F1F5F9'} />
                      <XAxis type="number" stroke={isDark ? '#94A3B8' : '#64748B'} fontSize={11} tickLine={false} allowDecimals={false} />
                      <YAxis dataKey="tech" type="category" stroke={isDark ? '#CBD5E1' : '#475569'} fontSize={11} tickLine={false} width={72} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Bar dataKey="count" fill={CHART_PALETTE.accent} radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500 italic">
                    No project technologies logged yet.
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Analytics;
